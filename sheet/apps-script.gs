// The Happy Rooms: the script behind the "Happy Rooms – Portfolio Drop-offs" spreadsheet.
//  · Drop-offs tab: adds a row for each portfolio dropped off at the guest book (newest at the top).
//  · Gallery tab:   hands the office its gallery override (the tick box, and what's on each wall) when it asks.
//  · Library tab:   Happy Rooms > Refresh the gallery library fills it with every big picture, GIF and video on the
//                   website's projects, with a preview and a link to copy into a Gallery slot.
// Paste this into Extensions > Apps Script (replacing what's there) and save. Then Deploy > Manage deployments >
// edit (pencil) > Version: New version > Deploy. The web app URL stays the same (it's PORTFOLIO_SHEET_URL in Cloudflare).
var SITE_API = 'https://hq-happyending.pages.dev/website';

function onOpen() {
  SpreadsheetApp.getUi().createMenu('Happy Rooms').addItem('Refresh the gallery library', 'refreshLibrary').addToUi();
}

/* ---------- a portfolio drop-off (from the site) ---------- */
function doPost(e) {
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var d = JSON.parse(e.postData.contents || '{}');
    var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Drop-offs') || SpreadsheetApp.getActiveSpreadsheet().getSheets()[0];
    if (sheet.getLastRow() === 0) sheet.appendRow(['When', 'Name', 'Email', 'Portfolio / website', 'Message', 'Country', 'Rating', 'Skills', 'Notes']);
    // (anything starting = + - @ is written as plain text, so nobody can slip a formula into the sheet)
    var cell = function (s) { s = String(s || '').slice(0, 3000); return /^[=+\-@]/.test(s) ? "'" + s : s; };
    sheet.appendRow([d.at ? new Date(d.at) : new Date(), cell(d.name), cell(d.email), cell(d.portfolio), cell(d.message), cell(d.from)]);
    // newest at the top (whole rows move, your ratings, skills and notes with them)
    var last = sheet.getLastRow(), filter = sheet.getFilter();
    if (last > 2) {
      if (filter) filter.sort(1, false);
      else sheet.getRange(2, 1, last - 1, Math.max(9, sheet.getLastColumn())).sort({ column: 1, ascending: false });
    }
    return out({ ok: true });
  } catch (err) {
    return out({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}

/* ---------- the gallery override (the office asks for it) ---------- */
function doGet(e) {
  if (e && e.parameter && e.parameter.tab === 'gallery') {
    var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Gallery');
    if (!sh) return out({ on: false });
    var rows = sh.getRange('A6:F8').getDisplayValues();
    return out({ on: sh.getRange('B1').getValue() === true,
      walls: rows.map(function (r) { return { wall: r[0], text: r[1], slots: [r[2], r[3], r[4]], page: r[5] }; }) });
  }
  return out({ ok: true });
}

function out(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

/* ---------- the library: everything that can go on a wall, from the website ---------- */
function refreshLibrary() {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), sh = ss.getSheetByName('Library') || ss.insertSheet('Library');
  var get = function (q) { return JSON.parse(UrlFetchApp.fetch(SITE_API + q, { muteHttpExceptions: true }).getContentText() || '{}'); };
  var projects = get('?list=projects&v=5').projects || [], rows = [];
  projects.forEach(function (p) {
    var page; try { page = get('?page=' + encodeURIComponent(p.slug) + '&v=5'); } catch (err) { return; }
    (page.items || []).forEach(function (it) {
      var type = '', link = '', thumb = '';
      if (it.t === 'video' && it.hls) { type = it.bg ? 'Video (background loop)' : 'Video'; link = it.hls; thumb = it.poster; }
      else if (it.t === 'embed' && it.poster) {
        var id = (it.src.match(/vimeo\.com\/video\/(\d+)/) || [])[1], h = (it.src.match(/[?&]h=([0-9a-f]+)/) || [])[1];
        type = id ? 'Vimeo' : 'YouTube'; link = id ? 'https://vimeo.com/' + id + (h ? '/' + h : '') : it.src; thumb = it.poster;
      } else if (it.t === 'img') {
        var gif = /\.gif$/i.test(it.src), big = Math.max(it.w, it.h), small = Math.min(it.w, it.h);
        if (/logo/i.test(it.src + ' ' + (it.alt || ''))) return;              // (client logos)
        if (gif ? (big < 600 || small < 300) : (big < 1500 || small < 800)) return; // (small page details)
        type = gif ? 'GIF' : 'Picture'; link = it.src; thumb = it.src + '?format=300w';
      }
      if (!link) return;
      rows.push(['=IMAGE("' + String(thumb).replace(/"/g, '') + '")', p.title, type, it.w && it.h ? it.w + ' × ' + it.h : '', link]);
    });
  });
  sh.clear();
  sh.getRange(1, 1, 1, 5).setValues([['Preview', 'Project', 'Type', 'Size', 'Link (copy this into a slot on the Gallery tab)']]).setFontWeight('bold').setBackground('#f2c21b');
  if (rows.length) sh.getRange(2, 1, rows.length, 5).setValues(rows);
  sh.setFrozenRows(1); sh.setColumnWidth(1, 170); sh.setColumnWidth(2, 220); sh.setColumnWidth(3, 170); sh.setColumnWidth(5, 520);
  if (rows.length) sh.setRowHeights(2, rows.length, 96);
  ss.toast(rows.length + ' pictures and videos from ' + projects.length + ' projects.', 'Library refreshed');
}

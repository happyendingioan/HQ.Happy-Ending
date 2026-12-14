// The Happy Rooms: portfolio drop-offs. Adds a row to this sheet for each one dropped off at the guest book.
// Paste this into the sheet's Extensions > Apps Script (replacing what's there), then Deploy > New deployment >
// Web app, "Execute as: Me", "Who has access: Anyone", and copy the web app URL into the Cloudflare dashboard as
// PORTFOLIO_SHEET_URL (Settings > Variables and Secrets, as a secret). Only the site knows that address.
function doPost(e) {
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var d = JSON.parse(e.postData.contents || '{}');
    var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheets()[0];
    if (sheet.getLastRow() === 0) sheet.appendRow(['When', 'Name', 'Email', 'Portfolio / website', 'Message', 'Country']);
    // (anything starting = + - @ is written as plain text, so nobody can slip a formula into the sheet)
    var cell = function (s) { s = String(s || '').slice(0, 3000); return /^[=+\-@]/.test(s) ? "'" + s : s; };
    sheet.appendRow([d.at ? new Date(d.at) : new Date(), cell(d.name), cell(d.email), cell(d.portfolio), cell(d.message), cell(d.from)]);
    return ContentService.createTextOutput(JSON.stringify({ ok: true })).setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ ok: false, error: String(err) })).setMimeType(ContentService.MimeType.JSON);
  } finally {
    lock.releaseLock();
  }
}

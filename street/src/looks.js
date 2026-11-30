// The meeting room's outfits (boardroom.js randomLook), used when someone comes straight to the street
export const LOOKS = {
  suits: ['#16171b', '#2b2d33', '#4a4d55', '#1b2540', '#22314f', '#3b2a1f', '#5a4330', '#3d3a2c', '#33303a'],
  ties: ['#b3122b', '#7a1230', '#e0a21b', '#1f5fa8', '#2e7d4f', '#6b2c8f', '#d4486e', '#0f8a8a', '#e3661d', '#c9b037'],
  tiePatterns: ['plain', 'stripe', 'paisley', 'dots', 'geo'],
  shirts: ['#f4f4f0', '#dbe7f3', '#f1dfe4', '#f3eedb', '#e8e8e8'],
  hair: ['#15100c', '#2e2016', '#4a3020', '#6b4a2a', '#a87c48', '#c9a36a', '#7d7d7d', '#5a1f12'],
  jacketsW: ['#c8243a', '#1f6fb2', '#e0a21b', '#2e7d4f', '#d4486e', '#0f8a8a', '#6b2c8f', '#e3661d', '#f1e6cf', '#16171b', '#22314f', '#c9b037'],
  trousersW: ['#d8c7a6', '#16171b', '#22314f', '#8a8c92', '#efe7d6', '#b89b72', '#5a4330'],
  suitsW: ['#8a8c92', '#6e7076', '#2b2d33', '#22314f', '#b89b72', '#d8c7a6', '#efe7d6', '#16171b'],
  blouses: ['#f4f4f0', '#f3eedb', '#16171b', '#f1dfe4', '#dbe7f3'],
};
function womanLook(pick){
  const style = Math.random() < .6 ? 'jacket' : 'blouse', matching = Math.random() < .55;
  const jacketW = matching ? pick(LOOKS.suitsW) : pick(LOOKS.jacketsW), check = matching && Math.random() < .4;
  return { style, jacketW, trousersW: matching ? jacketW : pick(LOOKS.trousersW), blouse: Math.random() < .7 ? '#f4f4f0' : pick(LOOKS.blouses),
    pinstripeW: !check && Math.random() < .15, pinstripeJacket: matching, check, checkTrousers: check, belt: pick(['#3a2416', '#16171b', '#6b3a1f', '#16171b']) };
}
export function randomLook(){
  const pick = a => a[Math.floor(Math.random() * a.length)];
  return {
    suit: pick(LOOKS.suits), pinstripe: Math.random() < .45, double: Math.random() < .55,
    tie: pick(LOOKS.ties), tie2: pick(LOOKS.ties), tiePattern: pick(LOOKS.tiePatterns),
    shirt: pick(LOOKS.shirts), hair: pick(LOOKS.hair), skirt: Math.random() < .5,
    jacket: Math.random() < .6, braces: pick(['#b3122b', '#1b2540', '#7a1230', '#2e7d4f', '#c9b037', '#16171b']),
    shoes: pick(['#1c1512', '#141414', '#3a2416']), body: Math.random(),
    ...womanLook(pick),
  };
}

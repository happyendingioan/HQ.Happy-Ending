/*
  The Happy Rooms: default scenes
  -----------------------
  Each line is one scene. The first one is the scene everyone starts on.
  Faces fill the spots in the order they're listed, so put the main characters first.
  - name:  what it's called in the scene picker
  - file:  the picture, in this scenes folder (jpg, png or webp)
  - spots: where faces go, in pixels of the original picture
           x, y = centre of the face; rx, ry = half width / half height; rot = tilt in radians

  Easiest way to add one: open The Happy Rooms, click "+ Add a scene" and pick your picture,
  click "Adjust spots", place the faces, click "Copy spots", then paste the copied line
  below and put the picture in this folder with the same file name.
*/
window.UPBYERE_SCENES = [
  { name: 'Dogs Playing Poker', file: 'dogs-playing-poker.webp', spots: [ { x: 82, y: 356, rx: 36, ry: 46, rot: -0.15 }, { x: 233, y: 326, rx: 38, ry: 50, rot: 0 }, { x: 493, y: 302, rx: 38, ry: 50, rot: 0 }, { x: 668, y: 302, rx: 36, ry: 48, rot: -0.35 }, { x: 692, y: 452, rx: 40, ry: 48, rot: -0.15 }, { x: 905, y: 316, rx: 38, ry: 50, rot: 0.05 } ] },
  { name: 'Poker Sympathy', file: 'poker-sympathy.jpg', spots: [ { x: 530, y: 300, rx: 48, ry: 62, rot: 0 }, { x: 375, y: 325, rx: 38, ry: 50, rot: 0 }, { x: 830, y: 320, rx: 42, ry: 54, rot: 0 }, { x: 660, y: 345, rx: 42, ry: 52, rot: 0 }, { x: 965, y: 335, rx: 45, ry: 48, rot: 0.15 }, { x: 1215, y: 355, rx: 45, ry: 52, rot: -0.3 }, { x: 1350, y: 410, rx: 45, ry: 58, rot: 0.3 }, { x: 410, y: 620, rx: 48, ry: 52, rot: -0.4 } ] },
  { name: 'A Friend in Need', file: 'a-friend-in-need.jpg', spots: [ { x: 440, y: 195, rx: 36, ry: 42, rot: 0 }, { x: 240, y: 260, rx: 34, ry: 38, rot: 0 }, { x: 545, y: 135, rx: 32, ry: 42, rot: 0 }, { x: 650, y: 240, rx: 42, ry: 52, rot: 0.4 }, { x: 110, y: 245, rx: 50, ry: 45, rot: 0.3 } ] },
  { name: 'A Bold Bluff (1894)', file: 'poker-game-1894.jpg', spots: [ { x: 705, y: 610, rx: 60, ry: 72, rot: 0 }, { x: 330, y: 600, rx: 58, ry: 75, rot: 0 }, { x: 465, y: 410, rx: 50, ry: 62, rot: -0.1 }, { x: 1080, y: 620, rx: 62, ry: 65, rot: 0.3 } ] },
  { name: 'Sitting Up with a Sick Friend', file: 'sitting-up-with-a-sick-friend.jpg', spots: [ { x: 625, y: 540, rx: 48, ry: 58, rot: 0 }, { x: 195, y: 520, rx: 48, ry: 58, rot: -0.1 }, { x: 370, y: 420, rx: 46, ry: 52, rot: -0.2 }, { x: 820, y: 505, rx: 55, ry: 45, rot: 0.3 }, { x: 1160, y: 540, rx: 60, ry: 52, rot: -0.4 } ] },
  { name: 'Teletubbies', file: 'teletubbies.jpg', spots: [ { x: 643, y: 300, rx: 62, ry: 70, rot: 0 }, { x: 783, y: 230, rx: 40, ry: 48, rot: 0 }, { x: 923, y: 205, rx: 46, ry: 54, rot: 0.05 }, { x: 1103, y: 298, rx: 60, ry: 68, rot: 0 }, { x: 703, y: 68, rx: 30, ry: 38, rot: 0 } ] },
  { name: 'Pigs banquet', file: 'pigs-banquet.jpg', spots: [ { x: 62, y: 478, rx: 62, ry: 80, rot: -0.1 }, { x: 212, y: 420, rx: 58, ry: 72, rot: -0.15 }, { x: 340, y: 368, rx: 56, ry: 70, rot: 0 }, { x: 452, y: 365, rx: 46, ry: 56, rot: 0 }, { x: 590, y: 108, rx: 40, ry: 48, rot: 0 }, { x: 603, y: 292, rx: 52, ry: 62, rot: 0 }, { x: 785, y: 363, rx: 52, ry: 62, rot: 0 }, { x: 960, y: 362, rx: 52, ry: 62, rot: 0 }, { x: 1100, y: 540, rx: 72, ry: 90, rot: 0 }, { x: 1135, y: 345, rx: 50, ry: 60, rot: 0 } ] },
  { name: 'Farm animals', file: 'farm-animals.jpg', spots: [ { x: 362, y: 158, rx: 50, ry: 58, rot: 0 }, { x: 205, y: 132, rx: 38, ry: 60, rot: -0.5 }, { x: 524, y: 258, rx: 46, ry: 42, rot: -0.15 }, { x: 532, y: 385, rx: 46, ry: 50, rot: 0 }, { x: 202, y: 362, rx: 46, ry: 50, rot: 0 }, { x: 182, y: 220, rx: 22, ry: 24, rot: 0 } ] },
];

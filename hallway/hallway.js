/*
  The Happy Rooms: hallway settings
  -------------------------
  pictures: the framed pictures on the hallway walls, in this order:
            1 left wall near the door, 2 right wall by the arcade, 3 left wall at the back,
            4 right wall behind the arcade, 5 the corridor wall behind you when you arrive.
            Use any jpg, png or webp. Put your own in this hallway folder and write 'hallway/your-file.jpg'.
            Leave a spot out (or delete the line) for an empty bit of wallpaper.
  tv:       what's on the TV. image is the picture it shows (a screenshot of the landing page).
            embed: false shows that picture with a button to open the site in a new tab.
            embed: true browses the real site on the TV, but only works if the site allows being shown
            inside other sites (see README: "Letting the website play on the TV").
*/
window.UPBYERE_HALLWAY = {
  pictures: [
    'scenes/dogs-playing-poker.webp',
    'scenes/teletubbies.jpg',
    'scenes/pigs-banquet.jpg',
    'scenes/farm-animals.jpg',
    'scenes/dogs-playing-poker.webp',
  ],
  // rooms: the preset offices, offered when you pick a room. The first is where you go by default.
  //   scene: the picture it starts on (a file from the scenes folder); plaque: the name by the door.
  //   These are the only rooms: one per person. A link to any other name opens the first one.
  rooms: [
    { name: "Ross' Office", plaque: 'Ross Popejoy', scene: 'dogs-playing-poker.webp' },
    { name: "Josh's Office", plaque: 'Josh', scene: 'poker-sympathy.jpg' },
    { name: "Ioan's Office", plaque: 'Ioan', scene: 'a-friend-in-need.jpg' },
    { name: "Charlotte's Office", plaque: 'Charlotte', scene: 'poker-game-1894.jpg' },
  ],
  // nameplate: the small line on the plaque by the door (the big line is the room's plaque name).
  nameplate: { small: 'Office of' },
  // knocks: one of these plays each time someone clicks the door (and is what the room hears).
  knocks: ['sounds/knock-1.wav', 'sounds/knock-2.wav', 'sounds/knock-3.wav', 'sounds/knock-4.wav', 'sounds/knock-5.wav'],
  // retro: the 32-bit console look (chunky pixels, wobbly polygons, dithered colours). false for smooth 3D.
  // retroLines: how many pixels tall the picture is (lower = chunkier). 270 is about PlayStation.
  retro: true,
  retroLines: 270,
  tv: {
    url: 'https://www.happyendingagency.co.uk/',
    title: 'Happy Ending Agency',
    image: 'hallway/tv-landing.jpg',
    embed: false,
  },
};

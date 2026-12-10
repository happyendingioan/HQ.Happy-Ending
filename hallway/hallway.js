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
  // rooms: there's one meeting room, the boardroom. Everyone who comes in ends up there, and a link to any other name
  //   (the old offices, like #joshs-office) opens it too. For a private chat, two people can go into a toilet cubicle.
  //   name: the room's key (kept as Ross' Office so its toilet drawings, Employee of the Month and spray tags stay);
  //   label: what everyone sees; plaque: the name by the door; scene: the picture it starts on (from the scenes folder).
  rooms: [
    { name: "Ross' Office", label: 'The Boardroom', plaque: 'The Boardroom', scene: 'dogs-playing-poker.webp' },
  ],
  // nameplate: the small line on the plaque by the door (the big line is the room's plaque name).
  nameplate: { small: 'Meeting room' },
  // gallery: the projects in the office gallery, by their web address on the website (happyendingagency.co.uk/...):
  //   the first on the back wall, the second on the left-hand wall, the third on the right-hand wall. Each wall gets the
  //   project's name, then its videos, then its big pictures. Leave it empty for the newest three on the Projects page.
  gallery: ['red-nose-day-26', 'bbc-cricket', 'red-bull-london'],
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

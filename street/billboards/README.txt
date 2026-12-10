Billboards on the street: put your own pictures here.

billboards.json says which picture goes on which board:  { "<board id>": "<file in this folder>", ... }
A board that isn't listed shows one of the made-up posters. Reload the page to see a change; nothing to rebuild.
Pictures are stretched to fit, so make them the board's shape.

Board ids (size, where):
  shs-48sheet     10 x 3 m, landscape   Shoreditch High St at Bateman's Row, on the hoarded corner, facing the High St
  batemans-row    8 x 2.4 m, landscape  the same corner, facing Bateman's Row
  shs-corner      5 x 7.2 m, portrait   up on the corner of the High St and Bateman's Row
  holywell-lane   9.4 x 3 m, landscape  up on the Bouncewear building, Holywell Lane
  jcd-1, jcd-2, jcd-3   1.15 x 1.8 m, portrait   the two-sided street screens on the High St pavement (one side each;
                  jcd-1b, jcd-2b, jcd-3b are their backs)
  bb-<building>-<face>  any other billboard the survey put up (hover-free way to find one: in the browser console,
                  __game.scene.getObjectByName('Billboard_...'), or list them with
                  __game.scene.children.filter(o => o.userData.billboard).map(o => o.userData.billboard))

/* Piece art: 43 sprite sets cut from the chosen reference sheets (sprites/pN.webp, 6x2 atlas: K Q B N R P / white, black). */
(function (g) {
  'use strict';
  const MAP = { 6: 0, 5: 1, 3: 2, 2: 3, 4: 4, 1: 5 };
  g.PIECES = {
    count: 43,
    svg(style, ty, white) {
      const x = MAP[ty] * 20, y = white ? 0 : 100;
      return '<i class="sp" style="background-image:url(sprites/p' + ((style | 0) % 43) + '.webp);background-position:' + x + '% ' + y + '%"></i>';
    }
  };
})(window);

'use strict';
/* The User Guide, English and Spanish. Shown in the app (Settings > User guide) and written out as
   USER_GUIDE.md / GUIA_DE_USUARIO.md by tools/make_guide_md.js. A section's body is a list of paragraphs (text)
   and bullet lists (arrays). **bold** and [link text](https://…) are the only markup. */
(function (root) {
  const PGN_MENTOR = 'https://www.pgnmentor.com/files.html';
  const CHESSENTIALS = 'https://chessentials.com/chess-pgn-downloads/';
  const WIKIPEDIA = 'https://en.wikipedia.org/wiki/List_of_chess_games';

  const GUIDE = {
    en: {
      title: 'User guide', back: 'Settings', contents: 'Contents',
      sections: [
        ['Getting started', ['AI Grandmaster Chess works on your phone with no account and no ads. The internet is needed only to play a friend who is far away.',
          'The bar at the bottom has five tabs: **Play**, **History**, **Analyze**, **Puzzles** and **Settings**.',
          'To start a game, tap **Play** while you are already on it. The **New game** panel opens.']],
        ['Playing the computer', ['In **New game** choose your colour, an opponent and a time control, then tap **Start**.',
          ['**Computer levels:** 1 Beginner to 5 Master.', '**Characters:** Nico Spark, Grandma Rosa, Don Ramiro and Professor Brandt each have a rating, strengths, weaknesses and favourite openings. They talk while you play.', '**Time:** bullet, blitz, rapid, classical or no clock. Clocks start after both sides have moved.'],
          'You can switch the characters off in **Settings** with **Opponent personalities**.',
          'Level and character ratings are estimates.']],
        ['Moving pieces and the buttons', ['**Tap** a piece and then tap where it goes, or **drag** it there. Dots show the legal moves.',
          ['**Undo:** take back your last move (against the computer).', '**Hint:** shows a good move.', '**Flip:** turn the board round.', '**Draw:** offer a draw.', '**Resign:** give up the game.'],
          'Tap a move in the list under the board to look back, then **Back to the game**.']],
        ['The coach', ['In **Settings** choose **Off**, **Hints only** or **Live coach**. The live coach tells you after a move when there was a clearly better one, and why.']],
        ['Two players, one phone', ['In **New game** tap **Two players, one phone**.',
          ['**Face to face:** put the phone between you. The top player’s pieces and clock face them.', '**Turns each move:** pass the phone over and the board turns to the side to move.'],
          'These games are saved in History and do not change your rating.']],
        ['Play a friend online', ['Both of you need the app and an internet connection.',
          ['In **New game** tap **Play a friend**.', 'One creates a game and sends the 6-letter code.', 'The other types the code and joins.'],
          'You can offer a draw, resign or ask for a rematch. Online games are not rated. Tap your friend’s name to block or report them.']],
        ['Daily games', ['One move every 1, 3 or 7 days, so you do not both need to be online at once. Open them with the **Daily games** button in **New game**.',
          'Alerts are off until you switch them on for a game. Android can delay them to save battery.']],
        ['History and game review', ['Every finished game against the computer is listed in **History** and counts for your rating, which starts at 1200. Very short games are not saved.',
          ['Tap a game, then **Analyse game** (or the slower deep analysis) to see accuracy, mistakes and better moves.', 'Copy or share a game as PGN.', 'Import your own games with **Import games (PGN)**.']]],
        ['Analyze any position', ['In **Analyze**, set up a position by placing pieces, or copy your current game, then tap **Analyze position**. You get the three best lines and an explanation, and can **Play from here** (not rated).']],
        ['Puzzles', ['In **Puzzles**, find the best move. Choose a theme such as fork, pin or mate in 2. A hint or the solution counts against your puzzle rating.']],
        ['Famous games', ['Open **Puzzles** and tap **Learn from famous games**. Six classic games are included.',
          ['**Just watch:** step forward and back, with notes at the key moments.', '**Guess the moves:** you play the winner’s side. First try 3 points, second try 1. A move the engine rates about as highly scores 2.']]],
        ['Your own game files', ['At the bottom of **Famous games** tap **Open a game from a file**. Choose a PGN file, or paste the moves.',
          ['You can type a **Name** first. Without one, the game is named after the players.', '**Save** keeps it under **Your games** (up to 20).', '**Play without saving** keeps it only until you close the app.', 'Swipe up or down in the box, or tap ▲ ▼, to pick a saved game.', '**Analyze** opens the game for review: accuracy, mistakes and better moves. You can use games of your own as well as other players’.'],
          'Limits: files up to 500 KB, the first 20 games in a file, and games that start from the normal position.',
          'If a file is in your phone’s Downloads folder, tap **Choose a file** and open **Downloads**.']],
        ['Where to get games', ['These sites are not part of the app. Tapping a link opens your browser.',
          ['[PGN Mentor](' + PGN_MENTOR + '): free files by player and opening (zip files, so unzip them first).', '[Chessentials](' + CHESSENTIALS + '): free collections, including champions’ best games (zip files).', '[Wikipedia’s list of famous games](' + WIKIPEDIA + '): copy a game’s moves from its article and paste them in.'],
          'For a large collection, open it on a computer and copy out the one game you want.']],
        ['Settings', ['Language (English or Spanish), 5 board themes, 43 piece styles, sounds, vibration, legal-move dots, coach and opponent personalities. You can also set your name and picture, and reset your rating and games.']],
        ['Privacy and help', ['Your games and rating stay on your phone. In online games your name, picture and moves go to your friend through the game server.',
          'Questions or problems: [aigmc@proton.me](mailto:aigmc@proton.me)',
          'The app is free software under the GNU GPL v3 and includes Stockfish. Source code: [github.com/d4sh010101/aigmc](https://github.com/d4sh010101/aigmc)']]
      ]
    },
    es: {
      title: 'Guía de usuario', back: 'Ajustes', contents: 'Índice',
      sections: [
        ['Primeros pasos', ['AI Grandmaster Chess funciona en tu teléfono, sin cuenta y sin anuncios. Solo necesitas internet para jugar con un amigo que está lejos.',
          'La barra de abajo tiene cinco pestañas: **Jugar**, **Historial**, **Analizar**, **Ejercicios** y **Ajustes**.',
          'Para empezar una partida, toca **Jugar** cuando ya estés en esa pestaña. Se abre el panel **Nueva partida**.']],
        ['Jugar contra la computadora', ['En **Nueva partida** elige color, rival y control de tiempo, y toca **Empezar**.',
          ['**Niveles de la computadora:** del 1 (principiante) al 5 (maestro).', '**Personajes:** Nico Chispa, la abuela Rosa, Don Ramiro y la profesora Brandt tienen puntuación, puntos fuertes y débiles y aperturas favoritas. Hablan mientras juegas.', '**Tiempo:** bala, relámpago, rápida, clásica o sin reloj. Los relojes arrancan cuando los dos han movido.'],
          'Puedes apagar los personajes en **Ajustes**, con **Rivales con personalidad**.',
          'Las puntuaciones de niveles y personajes son estimaciones.']],
        ['Mover las piezas y los botones', ['**Toca** una pieza y luego la casilla, o **arrástrala** hasta allí. Los puntos muestran las jugadas legales.',
          ['**Deshacer:** retira tu última jugada (contra la computadora).', '**Pista:** muestra una buena jugada.', '**Girar:** da la vuelta al tablero.', '**Tablas:** ofrece tablas.', '**Rendirse:** abandona la partida.'],
          'Toca una jugada de la lista bajo el tablero para repasarla y luego vuelve a la partida.']],
        ['El entrenador', ['En **Ajustes** elige **Apagado**, **Solo pistas** o **Entrenador en vivo**. El entrenador en vivo te avisa después de una jugada si había otra claramente mejor, y por qué.']],
        ['Dos jugadores, un teléfono', ['En **Nueva partida** toca **Dos jugadores, un teléfono**.',
          ['**Frente a frente:** pon el teléfono entre los dos. Las piezas y el reloj del jugador de arriba miran hacia él.', '**Gira en cada jugada:** pasad el teléfono y el tablero gira hacia quien mueve.'],
          'Estas partidas se guardan en el Historial y no cambian tu puntuación.']],
        ['Jugar con un amigo en línea', ['Los dos necesitáis la app y conexión a internet.',
          ['En **Nueva partida** toca **Jugar con un amigo**.', 'Uno crea la partida y envía el código de 6 letras.', 'El otro escribe el código y se une.'],
          'Se puede ofrecer tablas, rendirse o pedir revancha. Las partidas en línea no puntúan. Toca el nombre de tu amigo para bloquear o denunciar.']],
        ['Partidas diarias', ['Una jugada cada 1, 3 o 7 días, así que no hace falta estar conectados a la vez. Se abren con el botón **Partidas diarias** de **Nueva partida**.',
          'Los avisos están apagados hasta que los actives en una partida. Android puede retrasarlos para ahorrar batería.']],
        ['Historial y revisión', ['Cada partida terminada contra la computadora aparece en el **Historial** y cuenta para tu puntuación, que empieza en 1200. Las partidas muy cortas no se guardan.',
          ['Toca una partida y analízala (o haz el análisis profundo, más lento) para ver la precisión, los errores y las jugadas mejores.', 'Copia o comparte una partida en PGN.', 'Importa tus partidas con **Importar partidas (PGN)**.']]],
        ['Analizar cualquier posición', ['En **Analizar**, coloca las piezas o copia tu partida actual y toca **Analizar posición**. Verás las tres mejores líneas y una explicación, y podrás **Jugar desde aquí** (no puntúa).']],
        ['Ejercicios', ['En **Ejercicios**, encuentra la mejor jugada. Elige un tema, como tenedor, clavada o mate en 2. Pedir pista o solución baja tu puntuación de ejercicios.']],
        ['Partidas famosas', ['Abre **Ejercicios** y toca **Aprende con partidas famosas**. Vienen seis partidas clásicas.',
          ['**Solo mirar:** avanza y retrocede, con notas en los momentos clave.', '**Adivinar las jugadas:** juegas con el bando ganador. A la primera, 3 puntos; a la segunda, 1. Una jugada que el motor considera casi igual de buena vale 2.']]],
        ['Tus propios archivos de partidas', ['Al final de **Partidas famosas** toca **Abrir una partida desde un archivo**. Elige un archivo PGN o pega las jugadas.',
          ['Antes puedes escribir un **Nombre**. Sin él, la partida lleva el nombre de los jugadores.', '**Guardar** la deja en **Tus partidas** (hasta 20).', '**Jugar sin guardar** la conserva solo hasta que cierres la app.', 'Desliza arriba o abajo dentro del cuadro, o toca ▲ ▼, para elegir una partida guardada.', '**Analizar** abre la partida para repasarla: precisión, errores y jugadas mejores. Sirve para tus propias partidas y para las de otros jugadores.'],
          'Límites: archivos de hasta 500 KB, las primeras 20 partidas de un archivo y partidas que empiecen en la posición normal.',
          'Si el archivo está en la carpeta Descargas del teléfono, toca **Elegir archivo** y abre **Descargas**.']],
        ['Dónde conseguir partidas', ['Estos sitios no forman parte de la app. Al tocar un enlace se abre tu navegador.',
          ['[PGN Mentor](' + PGN_MENTOR + '): archivos gratis por jugador y apertura (vienen en zip; descomprímelos antes). En inglés.', '[Chessentials](' + CHESSENTIALS + '): colecciones gratis, con las mejores partidas de los campeones (en zip). En inglés.', '[Lista de partidas famosas en Wikipedia](' + WIKIPEDIA + '): copia las jugadas de una partida desde su artículo y pégalas. En inglés.'],
          'Si la colección es grande, ábrela en un ordenador y copia solo la partida que quieras.']],
        ['Ajustes', ['Idioma (español o inglés), 5 temas de tablero, 43 estilos de piezas, sonidos, vibración, puntos de jugadas legales, entrenador y personajes. También puedes poner tu nombre y foto, y reiniciar tu puntuación y partidas.']],
        ['Privacidad y ayuda', ['Tus partidas y tu puntuación se quedan en tu teléfono. En las partidas en línea, tu nombre, foto y jugadas llegan a tu amigo a través del servidor de juego.',
          'Dudas o problemas: [aigmc@proton.me](mailto:aigmc@proton.me)',
          'La app es software libre con licencia GNU GPL v3 e incluye Stockfish. Código fuente: [github.com/d4sh010101/aigmc](https://github.com/d4sh010101/aigmc)']]
      ]
    }
  };

  if (typeof module !== 'undefined' && module.exports) { module.exports = GUIDE; return; }
  root.GUIDE_TITLE = { en: GUIDE.en.title, es: GUIDE.es.title };

  function init(api) {
    const { $, esc, host, prefs, scroller, leave } = api;
    let visible = false;
    const rich = (s) => esc(s).replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>')
      .replace(/\[([^\]]+)\]\(((?:https:\/\/|mailto:)[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
    function draw() {
      if (!visible) return;
      const g = GUIDE[prefs.lang] || GUIDE.en;
      host.innerHTML = `<div class="row" style="align-items:center;margin-bottom:8px"><button id="ugBack" style="flex:0 0 auto">‹ ${g.back}</button><b style="text-align:right">${g.title}</b></div>
        <div class="card guide"><h3>${g.contents}</h3>${g.sections.map(([h], i) => `<button type="button" class="ugtoc" data-i="${i}">${esc(h)}</button>`).join('')}</div>`
        + g.sections.map(([h, body], i) => `<div class="card guide" id="ug${i}"><h3>${esc(h)}</h3>${body.map((x) => (Array.isArray(x) ? `<ul>${x.map((li) => `<li>${rich(li)}</li>`).join('')}</ul>` : `<p>${rich(x)}</p>`)).join('')}</div>`).join('');
      $('#ugBack', host).onclick = leave;
      host.querySelectorAll('.ugtoc').forEach((b) => b.onclick = () => $('#ug' + b.dataset.i, host).scrollIntoView({ block: 'start', behavior: 'smooth' }));
    }
    return { show() { visible = true; draw(); scroller().scrollTop = 0; }, hide() { visible = false; }, redraw: draw };
  }

  root.Guide = { init };
})(typeof self !== 'undefined' ? self : this);

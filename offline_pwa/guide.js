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
          'To start a game, tap **Play** while you are already on it. The **New game** panel opens.', 'You can turn the phone sideways, and the app also fits tablets.', 'The rules of chess are in **Settings → Chess rules**.']],
        ['Playing the computer', ['In **New game** choose your colour, an opponent and a time control, then tap **Start**.',
          ['**Computer levels:** 1 Beginner to 5 Master.', '**Characters:** Nico Spark, Grandma Rosa, Don Ramiro and Professor Brandt each have a rating, strengths, weaknesses and favourite openings. They talk while you play.', '**Time:** bullet, blitz, rapid, classical or no clock. Clocks start after both sides have moved.', '**Low time:** two short beeps and a vibration when your clock reaches 20 seconds, once a game. They follow the **Sounds** and **Vibrate** switches in **Settings**.'],
          'You can switch the characters off in **Settings** with **Opponent personalities**.',
          'Level and character ratings are estimates.']],
        ['Moving pieces and the buttons', ['**Tap** a piece and then tap where it goes, or **drag** it there. Dots show the legal moves.',
          ['**Undo:** take back your last move (against the computer).', '**Hint:** shows a good move.', '**Flip:** turn the board round.', '**Draw:** offer a draw.', '**Resign:** give up the game.'],
          'Tap a move in the list under the board to look back, then **Back to the game**.',
          '**Premoves:** while your opponent is thinking you can choose your reply. It is marked in purple and played at once when their move arrives, if it is still legal. Tap the piece twice to cancel. A pawn reaching the last row becomes a queen. To get ready to recapture, tap your piece and then the square, even if your own piece stands on it. Switch premoves off in **Settings**.']],
        ['Chess960', ['In **New game**, or in **Two players, one phone**, tick **Chess960**. The back row is shuffled: the bishops stand on different colours, the king is between the rooks, and both sides start alike.',
          '**Castling:** move your king onto your own rook. The king and rook finish on the same squares as in normal chess.',
          'Chess960 games are not rated and cannot be played online.']],
        ['The coach', ['In **Settings** choose **Off**, **Hints only** or **Live coach**. The live coach tells you after a move when there was a clearly better one, and why.']],
        ['Two players, one phone', ['In **New game** tap **Two players, one phone**.',
          ['**Face to face:** put the phone between you. The top player’s pieces and clock face them.', '**Turns each move:** pass the phone over and the board turns to the side to move.'],
          'These games are saved in History and do not change your rating.']],
        ['Play a friend online', ['Both of you need the app and an internet connection.',
          ['In **New game** tap **Play a friend**.', 'One creates a game and sends the 6-letter code.', 'The other types the code and joins.'],
          'You can offer a draw, resign or ask for a rematch. Online games are not rated. Tap your friend’s name to block or report them.', 'A draw or rematch offer makes a tone and a vibration, and so does your friend arriving, losing the connection or coming back, if those are on in **Settings**.', 'The screen stays on while the game is being played, and for up to ten minutes while you wait for your friend.']],
        ['Daily games', ['One move every 1, 3 or 7 days, so you do not both need to be online at once. Open them with the **Daily games** button in **New game**.',
          'You can run several Daily games at once, each with its own friend and code. A number on the **Play** tab shows how many are waiting for your move.',
          '**Nudge a friend:** your move reaches them by itself. If you also want to tell them, tick **Remind me to nudge** (their name) in the game. After your move a **Nudge** button opens your phone’s share menu (WhatsApp, text message, email and so on) with the move written in the message; pick your friend there and send. It is off until you tick it, applies to all your Daily games with that player, and there is none against the computer.',
          ['**Phone alerts** are set per game with **🔔 Alerts for this game**: when you create or join it, or later by opening the game. The games list shows 🔔 or 🔕.',
            'You get a notification when your friend has moved, joins and you are White, offers a draw, or the game has ended, and once when less than 6 hours remain to move. Tapping it opens that game.',
            'It needs notifications allowed for the app, an internet connection and the app not being on screen. The phone checks about every 30 minutes, and Android can delay it to save battery.',
            'In the app, time left turns red under 6 hours, and a draw offer is counted on the **Play** tab. Live **Play a friend** games have no phone notifications.']]],
        ['History and game review', ['Every finished game against the computer is listed in **History** and counts for your rating, which starts at 1200. Very short games are not saved.',
          ['Tap a game, then **Analyse game** (or the slower deep analysis) to see accuracy, mistakes and better moves.', 'After the analysis, **Retry the mistakes** puts you back in each of those positions to find a better move.', '**Statistics** shows your rating over time and your results by colour, opponent and opening.', 'Copy or share a game as PGN.', 'Import your own games with **Import games (PGN)**.']]],
        ['Analyze any position', ['In **Analyze**, set up a position by placing pieces, or copy your current game, then tap **Analyze position**. You get the three best lines and an explanation, and can **Play from here** (not rated).', 'While you are playing another person (live, Daily, or two on one phone), that game’s positions get no analysis, including the moves just ahead. Everything else can be analyzed as usual, and the game itself once it ends.']],
        ['Puzzles', ['In **Puzzles**, find the best move. Choose a theme such as fork, pin or mate in 2. A hint or the solution counts against your puzzle rating.',
          '**Daily puzzle:** one puzzle for each day. **3-minute run:** solve as many as you can; three mistakes end it. Neither changes your puzzle rating.', '**Daily puzzle reminder:** in **Settings**, turn on **Remind me** and pick a time. You get one notification on days you have not solved the puzzle; tapping it opens the puzzle. It is off until you turn it on, works without internet, and Android can delay it to save battery.']],
        ['Lessons, endgames and openings', ['The three buttons are at the top of **Puzzles**.',
          ['**Lessons:** short steps on the board, from how the pieces move to checkmate and the fork.', '**Endgames:** play a set ending against the computer at full strength, such as mate with a rook. It is marked done when you reach the goal from the start. These games are not rated or kept in History. There are 13 endings, from the queen mate to bishop and knight, grouped as Beginner, Intermediate and Advanced.', '**Show me how:** before playing an ending, watch the method move by move, with short notes. Use the arrows or ▶, and tap **Try from here** to play on from the position on screen (practice only; it does not mark the ending done).', '**Openings:** 14 well-known openings, each with three lines: the main one and two common alternatives. Pick a line at the top, step through it with **Learn** (a short reason appears for every move), then play your side from memory with **Practise**. **All lines** in Practise lets the computer choose, so you have to answer whatever it plays. An opening is marked done when you have practised all its lines; the list shows how many you have done. When the line is complete, **Keep playing** continues the game against the computer at the strength you pick; it is not rated or kept in History. The app asks first if you already have a game in progress.']]],
        ['Famous games', ['Open **Puzzles** and tap **Learn from famous games**. Six classic games are included.',
          ['**Just watch:** step forward and back, or tap **▶** to have the game play by itself, with notes at the key moments.', '**Guess the moves:** you play the winner’s side. First try 3 points, second try 1. A move the engine rates about as highly scores 2.', '**Analyze:** opens the game for review.']]],
        ['Your own game files', ['At the bottom of **Famous games** tap **Open a game from a file**. Choose a PGN file, or paste the moves.',
          ['You can type a **Name** first. Without one, the game is named after the players.', '**Save** keeps it under **Your games** (up to 20).', '**Play without saving** keeps it only until you close the app.', 'Swipe up or down in the box, or tap ▲ ▼, to pick a saved game.', '**Analyze** opens the game for review: accuracy, mistakes and better moves. You can use games of your own as well as other players’.'],
          'Limits: files up to 500 KB, the first 20 games in a file, and games that start from the normal position.',
          'If a file is in your phone’s Downloads folder, tap **Choose a file** and open **Downloads**.']],
        ['Where to get games', ['These sites are not part of the app. Tapping a link opens your browser.',
          ['[PGN Mentor](' + PGN_MENTOR + '): free files by player and opening (zip files, so unzip them first).', '[Chessentials](' + CHESSENTIALS + '): free collections, including champions’ best games (zip files).', '[Wikipedia’s list of famous games](' + WIKIPEDIA + '): copy a game’s moves from its article and paste them in.'],
          'For a large collection, open it on a computer and copy out the one game you want.']],
        ['Settings', ['Language (English or Spanish), 5 board themes, 43 piece styles, **autoplay speed** (seconds between moves), sounds, vibration, legal-move dots, coach and opponent personalities. You can also set your name and picture, and reset your rating and games.']],
        ['Sharing and reading boards', ['You can send a game or a position to someone, and bring one in.',
          ['**Share a game:** in a game review, **Share** sends the moves as text, **Share as file** sends a .pgn file, and **Share picture** sends an image of the board. In **History** you can send all your games as one file.', '**Into the app:** in another app choose Share and pick AI Grandmaster Chess. It takes a game (text or .pgn), a position (FEN) or a picture of a board.', '**Invite link:** the message for a friend or a daily game has a link. Tapping it opens the app with the code filled in; you still confirm.']]],
        ['Share the board you are playing', ['On the **Play** screen tap **Analyze**. The game opens in Analyze at the move you are looking at, with everything Analyze does: engine lines, the coach, stepping through the moves, playing on from there, editing the board, and **Share picture** or **Share position code**. **▶** plays the game by itself (speed under **Settings**). **‹ Play board** takes you back.',
          'During a game with a friend this waits until the game is over, so nobody gets engine help.']],
        ['Board from a photo or picture', ['Open **Analyze**, then tap **Take a photo** or **From a picture**.',
          ['**Screenshots** and pictures shared from this app are read directly.', '**Photos:** drag the four circles onto the corners of the squares, then tap **Read the board**. Hold the phone as straight above the board as you can, without glare.', 'It reads **flat** boards: a screen, a book or a printed diagram. It cannot read a real board with standing pieces; the photo is then shown so you can place the pieces yourself.'],
          'A photo can be misread. Compare every piece with your photo, choose who moves, then tap **Analyze position**. If Black is at the bottom of the picture and the pieces look upside down, tap **Turn the pieces round**.',
          'A picture gives one position, not the moves that led to it. To keep a whole game, share it as a .pgn file.']],
        ['Club card', ['A chess club can give you a member card inside the app. It is free, and it is optional.',
          ['**Join:** your club sends you a link. Open it, or paste it in **Settings → Club cards → Join a club**. Enter your name (and your FIDE ID if you have one) and tick the box that you are 18 or older, or that a parent or guardian allows this. This needs the internet once.',
          '**Fee:** if the club charges a fee, the join screen shows it with a **Pay the club** button and a reference code. Put the code in the payment note. The app never handles money: you pay the club through its own payment provider or in person.',
          '**Tournaments:** open your card and look under **Tournaments**. Tap **Enter**, pay the club with the reference code, and send the entry request. When the club confirms your payment, an entry pass arrives. The organizer then sees "entry paid" next to your card when they scan it.',
          '**Approval:** the club approves you, often after seeing you in person. The card then arrives in the app, and a card button appears at the top of the screen.',
          '**Use it:** open the card and show the code to the organizer. It changes every 30 seconds, so a screenshot cannot be reused. The organizer scans it with the phone camera and sees whether you are a valid member.',
          '**Cancelled or expired:** a club can cancel a card. The scanner then shows it in red. You can remove a card from your phone at any time.'],
          'Your name and FIDE ID go to the club, sealed so only the club can read them. The card and its keys stay on your phone.']],
        ['For clubs: running member cards and fees', ['A club runs its cards from a web page, the **club desk**, on a computer or phone. It costs the club nothing, and members use the cards inside this app. The club desk and scanner are web pages on the same server as online play; ask the app\'s support address for their web address.',
          ['**Create the club:** open the club desk, type the club name and tap **Create**. Then **download the backup** and keep the file and its passphrase in two places. If the device is lost without a backup, every card has to be issued again.',
          '**Invite members:** copy the **join link** and send it to your members. They open it in the app and send a request.',
          '**Approve:** open **Requests**, choose the member number and the date the card is valid until, tick that you have seen the person if you have, and tap **Approve**. The card arrives in their app.',
          '**Check cards at the door:** open the **scanner link** once on each organizer\'s phone and tap **Trust this club**. Then scan a member\'s code with the phone camera. Green means a valid member, red means cancelled, expired or not genuine. **Check in** keeps a list for the day on that phone.',
          '**Cancel a card:** in **Members** tap **Cancel card**. It stops working at the next scan.',
          '**Fees:** under **Fees** add a membership fee with a name, the amount to show and a payment link or plain instructions. The app never handles money: your members pay you through your own payment provider or in person. Each join request shows the fee and a reference code; check your own payment account, tick **Payment received** and approve.',
          '**Tournaments:** under **Tournaments** add a tournament with its days, entry fee and payment link. Members enter from their card. When you have confirmed the payment, tap **Issue entry pass**; the scanner then shows **entry paid** next to the member card.'],
          '**Which payment links work?** Any link that starts with https:// works. What matters is whether the payer can add your reference code to the payment. This was checked in December 2026 on the providers\' own pages; check yours before relying on it.',
          ['**PayPal.Me:** the payer can add an optional note. A PayPal account is needed.', '**Ko-fi:** the payer can leave a message, no account needed. It is made for tips, so it may not suit fixed dues.',
          '**Stripe Payment Link:** add a custom text field called Reference (Dashboard, Options, Add custom fields).', '**Wompi (Colombia):** add a custom field to the link (up to 2).',
          '**Mercado Pago:** a payer note is not confirmed.', '**Bizum:** there is no standalone link. Some banks and gateways make a pay link; a payer note is not confirmed.',
          '**PSE:** a button used through a gateway or your bank, not a link.', '**Bank transfer or cash:** write plain instructions, for example: Transfer to account XXXX and put the reference in the concept.'],
          'If the payer cannot add the reference, match payments by amount and name.']],
        ['Backup and restore', ['Uninstalling the app or changing phones loses your games unless you have a backup.',
          ['**Settings → Backup → Save a backup** writes your rating, games, saved game files, progress and settings to one file that you keep.', '**Restore a backup** reads that file. It **replaces** what is on the phone, after asking you.'],
          'The file is not encrypted. It includes your name, picture and the identifiers used for online games, so do not share it.']],
        ['Privacy and help', ['Your games and rating stay on your phone. In online games your name, picture and moves go to your friend through the game server.',
          'Questions or problems: [aigmc@proton.me](mailto:aigmc@proton.me)',
          'The app is free software under the GNU GPL v3 and includes Stockfish. Source code: [github.com/d4sh010101/aigmc](https://github.com/d4sh010101/aigmc). To read about it, tap the **License** card in **Settings** three times quickly.']]
      ]
    },
    es: {
      title: 'Guía de usuario', back: 'Ajustes', contents: 'Índice',
      sections: [
        ['Primeros pasos', ['AI Grandmaster Chess funciona en tu teléfono, sin cuenta y sin anuncios. Solo necesitas internet para jugar con un amigo que está lejos.',
          'La barra de abajo tiene cinco pestañas: **Jugar**, **Historial**, **Analizar**, **Ejercicios** y **Ajustes**.',
          'Para empezar una partida, toca **Jugar** cuando ya estés en esa pestaña. Se abre el panel **Nueva partida**.', 'Puedes girar el teléfono, y la app también se adapta a tabletas.', 'Las reglas del ajedrez están en **Ajustes → Reglas del ajedrez**.']],
        ['Jugar contra la computadora', ['En **Nueva partida** elige color, rival y control de tiempo, y toca **Empezar**.',
          ['**Niveles de la computadora:** del 1 (principiante) al 5 (maestro).', '**Personajes:** Nico Chispa, la abuela Rosa, Don Ramiro y la profesora Brandt tienen puntuación, puntos fuertes y débiles y aperturas favoritas. Hablan mientras juegas.', '**Tiempo:** bala, relámpago, rápida, clásica o sin reloj. Los relojes arrancan cuando los dos han movido.', '**Poco tiempo:** dos pitidos cortos y una vibración cuando tu reloj llega a 20 segundos, una vez por partida. Dependen de **Sonidos** y **Vibrar** en **Ajustes**.'],
          'Puedes apagar los personajes en **Ajustes**, con **Rivales con personalidad**.',
          'Las puntuaciones de niveles y personajes son estimaciones.']],
        ['Mover las piezas y los botones', ['**Toca** una pieza y luego la casilla, o **arrástrala** hasta allí. Los puntos muestran las jugadas legales.',
          ['**Deshacer:** retira tu última jugada (contra la computadora).', '**Pista:** muestra una buena jugada.', '**Girar:** da la vuelta al tablero.', '**Tablas:** ofrece tablas.', '**Rendirse:** abandona la partida.'],
          'Toca una jugada de la lista bajo el tablero para repasarla y luego vuelve a la partida.',
          '**Premovimientos:** mientras tu rival piensa puedes elegir tu respuesta. Queda marcada en morado y se juega en cuanto llega su jugada, si sigue siendo legal. Toca la pieza dos veces para cancelar. Un peón que llega a la última fila corona dama. Para preparar una recaptura, toca tu pieza y luego la casilla, aunque la ocupe una pieza tuya. Se desactivan en **Ajustes**.']],
        ['Ajedrez960', ['En **Nueva partida**, o en **Dos jugadores, un teléfono**, marca **Ajedrez960**. La última fila se sortea: los alfiles van en colores distintos, el rey queda entre las torres y los dos bandos empiezan igual.',
          '**Enroque:** mueve tu rey sobre tu propia torre. El rey y la torre terminan en las mismas casillas que en el ajedrez normal.',
          'Las partidas de Ajedrez960 no puntúan y no se juegan en línea.']],
        ['El entrenador', ['En **Ajustes** elige **Apagado**, **Solo pistas** o **Entrenador en vivo**. El entrenador en vivo te avisa después de una jugada si había otra claramente mejor, y por qué.']],
        ['Dos jugadores, un teléfono', ['En **Nueva partida** toca **Dos jugadores, un teléfono**.',
          ['**Frente a frente:** pon el teléfono entre los dos. Las piezas y el reloj del jugador de arriba miran hacia él.', '**Gira en cada jugada:** pasad el teléfono y el tablero gira hacia quien mueve.'],
          'Estas partidas se guardan en el Historial y no cambian tu puntuación.']],
        ['Jugar con un amigo en línea', ['Los dos necesitáis la app y conexión a internet.',
          ['En **Nueva partida** toca **Jugar con un amigo**.', 'Uno crea la partida y envía el código de 6 letras.', 'El otro escribe el código y se une.'],
          'Se puede ofrecer tablas, rendirse o pedir revancha. Las partidas en línea no puntúan. Toca el nombre de tu amigo para bloquear o denunciar.', 'Una oferta de tablas o de revancha suena y vibra, y también cuando tu amigo llega, pierde la conexión o vuelve, si eso está activado en **Ajustes**.', 'La pantalla se queda encendida mientras se juega, y hasta diez minutos mientras esperas a tu amigo.']],
        ['Partidas diarias', ['Una jugada cada 1, 3 o 7 días, así que no hace falta estar conectados a la vez. Se abren con el botón **Partidas diarias** de **Nueva partida**.',
          'Puedes llevar varias partidas diarias a la vez, cada una con su amigo y su código. Un número en la pestaña **Jugar** muestra cuántas esperan tu jugada.',
          '**Avisar a un amigo:** tu jugada le llega sola. Si además quieres decírselo, marca **Recordarme avisar a** (su nombre) en la partida. Después de tu jugada, el botón **Avisar** abre el menú de compartir del teléfono (WhatsApp, mensaje, correo, etc.) con la jugada ya escrita; elige allí a tu amigo y envía. Está apagado hasta que lo marques, vale para todas tus partidas diarias con esa persona y no existe contra la computadora.',
          ['Los **avisos del teléfono** se eligen en cada partida con **🔔 Avisos de esta partida**: al crearla o al unirte, o después abriendo la partida. La lista de partidas muestra 🔔 o 🔕.',
            'Recibes una notificación cuando tu amigo ha jugado, se une y juegas con blancas, ofrece tablas o la partida terminó, y una vez cuando quedan menos de 6 horas para mover. Al tocarla se abre esa partida.',
            'Hacen falta las notificaciones permitidas para la app, conexión a internet y que la app no esté en pantalla. El teléfono revisa aproximadamente cada 30 minutos, y Android puede retrasarlo para ahorrar batería.',
            'En la app, el tiempo restante se pone en rojo con menos de 6 horas, y una oferta de tablas se cuenta en la pestaña **Jugar**. Las partidas en vivo de **Jugar con un amigo** no tienen notificaciones del teléfono.']]],
        ['Historial y revisión', ['Cada partida terminada contra la computadora aparece en el **Historial** y cuenta para tu puntuación, que empieza en 1200. Las partidas muy cortas no se guardan.',
          ['Toca una partida y analízala (o haz el análisis profundo, más lento) para ver la precisión, los errores y las jugadas mejores.', 'Después del análisis, **Reintentar los errores** te devuelve a cada una de esas posiciones para que busques algo mejor.', '**Estadísticas** muestra tu puntuación a lo largo del tiempo y tus resultados por color, rival y apertura.', 'Copia o comparte una partida en PGN.', 'Importa tus partidas con **Importar partidas (PGN)**.']]],
        ['Analizar cualquier posición', ['En **Analizar**, coloca las piezas o copia tu partida actual y toca **Analizar posición**. Verás las tres mejores líneas y una explicación, y podrás **Jugar desde aquí** (no puntúa).', 'Mientras juegas contra otra persona (en vivo, diaria o dos en un teléfono), las posiciones de esa partida no se analizan, tampoco las jugadas siguientes inmediatas. Todo lo demás se analiza como siempre, y la partida en cuanto termine.']],
        ['Ejercicios', ['En **Ejercicios**, encuentra la mejor jugada. Elige un tema, como tenedor, clavada o mate en 2. Pedir pista o solución baja tu puntuación de ejercicios.',
          '**Ejercicio del día:** uno para cada día. **Contrarreloj (3 min):** resuelve todos los que puedas; con tres fallos termina. Ninguno cambia tu puntuación de ejercicios.', '**Recordatorio del ejercicio del día:** en **Ajustes**, activa **Recordármelo** y elige la hora. Recibes una notificación los días en que no lo hayas resuelto; al tocarla se abre el ejercicio. Está apagado hasta que lo actives, funciona sin internet y Android puede retrasarlo para ahorrar batería.']],
        ['Lecciones, finales y aperturas', ['Los tres botones están arriba en **Ejercicios**.',
          ['**Lecciones:** pasos cortos en el tablero, desde cómo se mueven las piezas hasta el jaque mate y el tenedor.', '**Finales:** juega un final preparado contra la computadora a máxima fuerza, como el mate con torre. Queda hecho cuando cumples la meta desde el principio. Estas partidas no puntúan ni quedan en el Historial. Hay 13 finales, desde el mate de dama hasta el de alfil y caballo, agrupados en Principiante, Intermedio y Avanzado.', '**Ver cómo se hace:** antes de jugar un final, mira el método jugada a jugada, con notas cortas. Usa las flechas o ▶, y toca **Probar desde aquí** para jugar desde la posición en pantalla (solo práctica; no marca el final como hecho).', '**Aperturas:** 14 aperturas conocidas, cada una con tres líneas: la principal y dos alternativas frecuentes. Elige una línea arriba, recórrela con **Aprender** (cada jugada trae una razón corta) y luego juega tu lado de memoria con **Practicar**. **Todas las líneas**, en Practicar, deja que la computadora elija, así que tienes que responder a lo que juegue. Una apertura queda hecha cuando practicas todas sus líneas; la lista muestra cuántas llevas. Cuando la línea está completa, **Seguir jugando** continúa la partida contra la computadora con la fuerza que elijas; no puntúa ni queda en el Historial. La app pregunta antes si ya tienes una partida en curso.']]],
        ['Partidas famosas', ['Abre **Ejercicios** y toca **Aprende con partidas famosas**. Vienen seis partidas clásicas.',
          ['**Solo mirar:** avanza y retrocede, o toca **▶** para que la partida avance sola, con notas en los momentos clave.', '**Adivinar las jugadas:** juegas con el bando ganador. A la primera, 3 puntos; a la segunda, 1. Una jugada que el motor considera casi igual de buena vale 2.', '**Analizar:** abre la partida para repasarla.']]],
        ['Tus propios archivos de partidas', ['Al final de **Partidas famosas** toca **Abrir una partida desde un archivo**. Elige un archivo PGN o pega las jugadas.',
          ['Antes puedes escribir un **Nombre**. Sin él, la partida lleva el nombre de los jugadores.', '**Guardar** la deja en **Tus partidas** (hasta 20).', '**Jugar sin guardar** la conserva solo hasta que cierres la app.', 'Desliza arriba o abajo dentro del cuadro, o toca ▲ ▼, para elegir una partida guardada.', '**Analizar** abre la partida para repasarla: precisión, errores y jugadas mejores. Sirve para tus propias partidas y para las de otros jugadores.'],
          'Límites: archivos de hasta 500 KB, las primeras 20 partidas de un archivo y partidas que empiecen en la posición normal.',
          'Si el archivo está en la carpeta Descargas del teléfono, toca **Elegir archivo** y abre **Descargas**.']],
        ['Dónde conseguir partidas', ['Estos sitios no forman parte de la app. Al tocar un enlace se abre tu navegador.',
          ['[PGN Mentor](' + PGN_MENTOR + '): archivos gratis por jugador y apertura (vienen en zip; descomprímelos antes). En inglés.', '[Chessentials](' + CHESSENTIALS + '): colecciones gratis, con las mejores partidas de los campeones (en zip). En inglés.', '[Lista de partidas famosas en Wikipedia](' + WIKIPEDIA + '): copia las jugadas de una partida desde su artículo y pégalas. En inglés.'],
          'Si la colección es grande, ábrela en un ordenador y copia solo la partida que quieras.']],
        ['Ajustes', ['Idioma (español o inglés), 5 temas de tablero, 43 estilos de piezas, **velocidad de reproducción** (segundos entre jugadas), sonidos, vibración, puntos de jugadas legales, entrenador y personajes. También puedes poner tu nombre y foto, y reiniciar tu puntuación y partidas.']],
        ['Compartir y leer tableros', ['Puedes enviar una partida o una posición a otra persona, y traer una.',
          ['**Compartir una partida:** en la revisión, **Compartir** envía las jugadas como texto, **Compartir archivo** envía un .pgn y **Compartir imagen** envía una imagen del tablero. En **Historial** puedes enviar todas tus partidas en un archivo.', '**Hacia la app:** en otra aplicación elige Compartir y AI Grandmaster Chess. Acepta una partida (texto o .pgn), una posición (FEN) o una imagen de un tablero.', '**Enlace de invitación:** el mensaje para un amigo o una partida diaria lleva un enlace. Al tocarlo se abre la app con el código puesto; tú confirmas.']]],
        ['Comparte el tablero en juego', ['En la pantalla **Jugar** toca **Analizar**. La partida se abre en Analizar en la jugada que estés mirando, con todo lo que hace Analizar: líneas del motor, el entrenador, avanzar y retroceder por las jugadas, seguir jugando desde ahí, editar el tablero, y **Compartir imagen** o **Compartir código**. **▶** reproduce la partida sola (la velocidad está en **Ajustes**). **‹ Tablero de juego** te regresa.',
          'En una partida con un amigo esto espera hasta que termine, para que nadie reciba ayuda del motor.']],
        ['Tablero desde una foto o imagen', ['Abre **Analizar** y toca **Hacer una foto** o **Desde una imagen**.',
          ['Las **capturas de pantalla** y las imágenes compartidas desde esta app se leen directamente.', '**Fotos:** arrastra los cuatro círculos a las esquinas de las casillas y toca **Leer el tablero**. Pon el teléfono lo más recto posible sobre el tablero, sin reflejos.', 'Lee tableros **planos**: una pantalla, un libro o un diagrama impreso. No puede leer un tablero real con piezas de pie; en ese caso se muestra la foto para que coloques las piezas.'],
          'Una foto puede leerse mal. Compara cada pieza con tu foto, elige quién juega y toca **Analizar posición**. Si las negras están abajo en la imagen y las piezas se ven al revés, toca **Girar las piezas**.',
          'Una imagen da una sola posición, no las jugadas que llevaron a ella. Para guardar la partida entera, compártela como archivo .pgn.']],
        ['Carné de club', ['Un club de ajedrez puede darte un carné de socio dentro de la app. Es gratis y es opcional.',
          ['**Unirse:** tu club te envía un enlace. Ábrelo, o pégalo en **Ajustes → Carnés de club → Unirse a un club**. Escribe tu nombre (y tu ID FIDE si lo tienes) y marca la casilla de que eres mayor de 18 años, o que un padre, madre o tutor lo permite. Esto necesita internet una vez.',
          '**Cuota:** si el club cobra una cuota, la pantalla de unión la muestra con un botón **Pagar al club** y un código de referencia. Pon el código en la nota del pago. La app nunca maneja dinero: pagas al club con su propio proveedor de pagos o en persona.',
          '**Torneos:** abre tu carné y mira **Torneos**. Toca **Inscribirme**, paga al club con el código de referencia y envía la inscripción. Cuando el club confirma tu pago, llega un pase de entrada. El organizador ve entonces "entrada pagada" junto a tu carné al escanearlo.',
          '**Aprobación:** el club te aprueba, a menudo después de verte en persona. Entonces el carné llega a la app y aparece un botón de carné arriba en la pantalla.',
          '**Usarlo:** abre el carné y muestra el código al organizador. Cambia cada 30 segundos, así que una captura de pantalla no sirve. El organizador lo escanea con la cámara del teléfono y ve si eres socio válido.',
          '**Cancelado o vencido:** un club puede cancelar un carné. El escáner lo muestra en rojo. Puedes quitar un carné de tu teléfono cuando quieras.'],
          'Tu nombre y tu ID FIDE van al club, sellados para que solo el club los lea. El carné y sus claves se quedan en tu teléfono.']],
        ['Para clubes: carnés de socio y cuotas', ['Un club gestiona sus carnés desde una página web, la **mesa del club**, en un ordenador o teléfono. No cuesta nada al club y los socios usan los carnés dentro de esta app. La mesa del club y el lector son páginas web del mismo servidor del juego en línea; pide su dirección web al correo de soporte de la app.',
          ['**Crear el club:** abre la mesa del club, escribe el nombre y toca **Crear**. Luego **descarga la copia de seguridad** y guarda el archivo y su frase en dos lugares. Si se pierde el dispositivo sin copia, hay que emitir de nuevo todos los carnés.',
          '**Invitar socios:** copia el **enlace para unirse** y envíalo a tus socios. Lo abren en la app y envían una solicitud.',
          '**Aprobar:** abre **Solicitudes**, elige el número de socio y la fecha hasta la que vale el carné, marca que has visto a la persona si es así y toca **Aprobar**. El carné llega a su app.',
          '**Comprobar carnés en la puerta:** abre el **enlace del lector** una vez en el teléfono de cada organizador y toca **Confiar en este club**. Después escanea el código de un socio con la cámara del teléfono. Verde es socio válido; rojo es anulado, vencido o no auténtico. **Registrar entrada** guarda una lista del día en ese teléfono.',
          '**Anular un carné:** en **Socios** toca **Anular carné**. Deja de valer en el siguiente escaneo.',
          '**Cuotas:** en **Cuotas** añade una cuota de socio con un nombre, el importe que se mostrará y un enlace de pago o instrucciones. La app nunca maneja dinero: tus socios te pagan con tu propio proveedor de pagos o en persona. Cada solicitud muestra la cuota y un código de referencia; comprueba tu propia cuenta de pagos, marca **Pago recibido** y aprueba.',
          '**Torneos:** en **Torneos** añade un torneo con sus días, la cuota de inscripción y el enlace de pago. Los socios se inscriben desde su carné. Cuando hayas confirmado el pago, toca **Emitir pase de entrada**; el lector mostrará entonces **entrada pagada** junto al carné.'],
          '**¿Qué enlaces de pago sirven?** Sirve cualquier enlace que empiece por https://. Lo importante es si quien paga puede añadir tu código de referencia al pago. Se comprobó en diciembre de 2026 en las páginas de cada proveedor; comprueba el tuyo antes de fiarte.',
          ['**PayPal.Me:** quien paga puede añadir una nota opcional. Hace falta una cuenta PayPal.', '**Ko-fi:** quien paga puede dejar un mensaje, sin cuenta. Está hecho para propinas, así que puede no servir para cuotas fijas.',
          '**Enlace de pago de Stripe:** añade un campo de texto llamado Referencia (Panel, Opciones, Añadir campos personalizados).', '**Wompi (Colombia):** añade un campo personalizado al enlace (hasta 2).',
          '**Mercado Pago:** no está confirmado que se pueda añadir una nota.', '**Bizum:** no hay un enlace independiente. Algunos bancos y pasarelas crean un enlace de pago; la nota de quien paga no está confirmada.',
          '**PSE:** es un botón que se usa mediante una pasarela o tu banco, no un enlace.', '**Transferencia o efectivo:** escribe instrucciones, por ejemplo: Transfiere a la cuenta XXXX y pon la referencia en el concepto.'],
          'Si quien paga no puede añadir la referencia, empareja los pagos por importe y nombre.']],
        ['Copia de seguridad', ['Si desinstalas la app o cambias de teléfono, pierdes tus partidas salvo que tengas una copia.',
          ['**Ajustes → Copia de seguridad → Guardar copia** escribe tu puntuación, partidas, archivos guardados, progreso y ajustes en un archivo que tú conservas.', '**Restaurar copia** lee ese archivo. **Sustituye** lo que hay en el teléfono, después de preguntarte.'],
          'El archivo no va cifrado. Incluye tu nombre, tu foto y los identificadores de las partidas en línea, así que no lo compartas.']],
        ['Privacidad y ayuda', ['Tus partidas y tu puntuación se quedan en tu teléfono. En las partidas en línea, tu nombre, foto y jugadas llegan a tu amigo a través del servidor de juego.',
          'Dudas o problemas: [aigmc@proton.me](mailto:aigmc@proton.me)',
          'La app es software libre con licencia GNU GPL v3 e incluye Stockfish. Código fuente: [github.com/d4sh010101/aigmc](https://github.com/d4sh010101/aigmc). Para leer sobre ella, toca tres veces seguidas la tarjeta **Licencia** en **Ajustes**.']]
      ]
    }
  };

  /* The rules in our own words, following the FIDE Laws of Chess. The official text is FIDE's, so it is linked, not copied. */
  const FIDE = 'https://handbook.fide.com/chapter/E012023';
  const FEDA = 'https://feda.org/feda2k16/wp-content/uploads/LEYES-2023-bilingues.pdf';   // Spanish Chess Federation: Spanish and English side by side
  const RULES = {
    en: {
      title: 'Chess rules',
      sections: [
        ['The official rules', ['These are the main rules in plain words. They are a summary, not the official text.', 'The official rules are the **FIDE Laws of Chess**. Tap to read them: [FIDE Laws of Chess (official, in English)](' + FIDE + '). If anything here differs, FIDE’s text is the one that counts.', 'Also in Spanish and English side by side, from the Spanish Chess Federation (FEDA): [FIDE Laws of Chess, bilingual (PDF)](' + FEDA + ')']],
        ['The board and the start', ['Two players use a board of 64 squares. Each has 16 pieces: 1 king, 1 queen, 2 rooks, 2 bishops, 2 knights and 8 pawns.', 'There is a light square in each player’s right-hand corner. Each queen starts on a square of its own colour.', '**White moves first**, then the players take turns. You cannot pass.']],
        ['How the pieces move', ['A piece cannot move onto a square held by its own side. Moving onto an opponent’s piece captures it. Only the knight can jump over pieces.',
          ['**King:** one square in any direction, never into check.', '**Queen:** any distance in a straight line or diagonal.', '**Rook:** any distance along a row or column.', '**Bishop:** any distance along a diagonal.', '**Knight:** an L shape: two squares one way and one to the side.', '**Pawn:** one square forward, or two from its starting square. It captures one square diagonally forward. It never moves backwards.']]],
        ['Special moves', ['**Castling:** the king moves two squares towards a rook, and the rook jumps to the square the king crossed. It is allowed only if neither has moved, the squares between them are empty, and the king is not in check, does not cross an attacked square and does not land in check.',
          '**En passant:** if a pawn moves two squares and lands beside an enemy pawn, that pawn may capture it as if it had moved one. Only on the very next move.',
          '**Promotion:** a pawn that reaches the last row becomes a queen, rook, bishop or knight of the same colour, your choice, even if you still have your queen. The app asks which one. (A premove always makes a queen.)']],
        ['Check and the end of the game', ['A king that is attacked is in **check**. You must get out of check at once: move the king, block the attack or capture the attacker.',
          ['**Checkmate:** the king is in check with no way out. The side giving mate wins.', '**Resignation:** a player gives up.', '**Time:** a player whose clock runs out loses, unless the opponent could not checkmate by any series of legal moves. Then it is a draw.']]],
        ['Draws', [['**Stalemate:** the player to move has no legal move and is not in check.', '**Dead position:** no series of legal moves can end in checkmate, for example king against king.', '**Agreement:** both players agree.', '**Threefold repetition:** the same position has appeared three times; a player may claim a draw. At five times it is automatic.', '**Fifty moves:** fifty moves each with no capture and no pawn move; a player may claim a draw. At seventy-five it is automatic.']]],
        ['Playing over the board', [['**Touch-move:** if you deliberately touch a piece on your turn, you must move it if it has a legal move. If you touch an opponent’s piece, you must capture it if you can.', '**Let go:** once you release a piece on a legal square, the move is made.', '**Adjusting:** say “I adjust” before straightening a piece.', '**Illegal move:** in a standard tournament game, the opponent gets two extra minutes the first time; the second time loses the game.']]],
        ['Writing the result', [['**1-0:** White won.', '**0-1:** Black won.', '**½-½:** draw.'], 'By convention White’s name is written first.']],
        ['How this app differs', ['The app only lets you make legal moves, so touch-move and illegal moves do not arise. It declares a draw by itself at threefold repetition and after fifty moves, without a claim.', 'It also offers **Chess960**, where the back row is shuffled. Castling there ends on the usual squares, and needs every square the king and rook cross to be empty apart from those two.']]
      ]
    },
    es: {
      title: 'Reglas del ajedrez',
      sections: [
        ['Las reglas oficiales', ['Estas son las reglas principales con palabras sencillas. Son un resumen, no el texto oficial.', 'Las reglas oficiales son las **Leyes del Ajedrez de la FIDE**. Toca para leerlas: [Leyes del Ajedrez de la FIDE (oficial, en inglés)](' + FIDE + '). Si algo aquí es distinto, vale el texto de la FIDE.', 'También en español e inglés lado a lado, de la Federación Española de Ajedrez (FEDA): [Leyes del Ajedrez de la FIDE, bilingüe (PDF)](' + FEDA + ')']],
        ['El tablero y el comienzo', ['Dos jugadores usan un tablero de 64 casillas. Cada uno tiene 16 piezas: 1 rey, 1 dama, 2 torres, 2 alfiles, 2 caballos y 8 peones.', 'Hay una casilla clara en la esquina derecha de cada jugador. Cada dama empieza en una casilla de su color.', '**Mueven primero las blancas** y luego se alternan. No se puede pasar el turno.']],
        ['Cómo se mueven las piezas', ['Ninguna pieza puede ir a una casilla ocupada por su propio bando. Al ir sobre una pieza rival, la captura. Solo el caballo puede saltar.',
          ['**Rey:** una casilla en cualquier dirección, nunca hacia un jaque.', '**Dama:** cualquier distancia en línea recta o diagonal.', '**Torre:** cualquier distancia por filas o columnas.', '**Alfil:** cualquier distancia en diagonal.', '**Caballo:** en forma de L: dos casillas hacia un lado y una hacia el costado.', '**Peón:** una casilla hacia delante, o dos desde su casilla inicial. Captura una casilla en diagonal hacia delante. Nunca retrocede.']]],
        ['Jugadas especiales', ['**Enroque:** el rey avanza dos casillas hacia una torre y la torre salta a la casilla que cruzó el rey. Solo se permite si ninguno se ha movido, las casillas entre ellos están vacías, y el rey no está en jaque, no cruza una casilla atacada y no queda en jaque.',
          '**Al paso:** si un peón avanza dos casillas y queda al lado de un peón rival, este puede capturarlo como si hubiera avanzado una. Solo en la jugada siguiente.',
          '**Coronación:** un peón que llega a la última fila se convierte en dama, torre, alfil o caballo de su color, a tu elección, aunque todavía tengas tu dama. La app te pregunta cuál. (Un premovimiento siempre corona dama.)']],
        ['Jaque y final de la partida', ['Un rey atacado está en **jaque**. Hay que salir del jaque de inmediato: mover el rey, interponer una pieza o capturar la atacante.',
          ['**Jaque mate:** el rey está en jaque y no tiene salida. Gana quien da el mate.', '**Abandono:** un jugador se rinde.', '**Tiempo:** pierde quien agota su reloj, salvo que el rival no pueda dar mate con ninguna serie de jugadas legales. Entonces son tablas.']]],
        ['Tablas', [['**Ahogado:** quien mueve no tiene jugadas legales y no está en jaque.', '**Posición muerta:** ninguna serie de jugadas legales puede acabar en mate, por ejemplo rey contra rey.', '**Acuerdo:** los dos jugadores aceptan.', '**Triple repetición:** la misma posición ha aparecido tres veces; un jugador puede reclamar tablas. A la quinta son automáticas.', '**Cincuenta jugadas:** cincuenta jugadas de cada uno sin capturas ni movimientos de peón; un jugador puede reclamar tablas. A las setenta y cinco son automáticas.']]],
        ['Jugar en un tablero real', [['**Pieza tocada:** si tocas a propósito una pieza en tu turno, debes moverla si tiene una jugada legal. Si tocas una pieza rival, debes capturarla si puedes.', '**Soltar:** al soltar la pieza en una casilla legal, la jugada está hecha.', '**Acomodar:** di “compongo” antes de centrar una pieza.', '**Jugada ilegal:** en una partida de torneo a ritmo normal, la primera vez el rival recibe dos minutos más; la segunda vez se pierde la partida.']]],
        ['Cómo se anota el resultado', [['**1-0:** ganan las blancas.', '**0-1:** ganan las negras.', '**½-½:** tablas.'], 'Por costumbre se escribe primero el nombre de las blancas.']],
        ['En qué se diferencia esta app', ['La app solo permite jugadas legales, así que no hay pieza tocada ni jugadas ilegales. Declara tablas por sí sola a la triple repetición y a las cincuenta jugadas, sin reclamación.', 'También ofrece **Ajedrez960**, con la última fila sorteada. El enroque termina en las casillas de siempre y exige que estén vacías todas las que cruzan el rey y la torre, salvo las suyas.']]
      ]
    }
  };

  if (typeof module !== 'undefined' && module.exports) { module.exports = GUIDE; return; }
  root.GUIDE_TITLE = { en: GUIDE.en.title, es: GUIDE.es.title };
  root.RULES_TITLE = { en: RULES.en.title, es: RULES.es.title };

  function init(api) {
    const { $, esc, host, prefs, scroller, leave } = api;
    let visible = false, doc = 'guide', find = '';
    const rich = (s) => esc(s).replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>')
      .replace(/\[([^\]]+)\]\(((?:https:\/\/|mailto:)[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
    function draw() {
      if (!visible) return;
      const ui = GUIDE[prefs.lang] || GUIDE.en, g = doc === 'rules' ? RULES[prefs.lang] || RULES.en : ui;
      host.innerHTML = `<div class="row" style="align-items:center;margin-bottom:8px"><button id="ugBack" style="flex:0 0 auto">‹ ${(api.backLabel && api.backLabel()) || ui.back}</button><b style="text-align:right">${g.title}</b></div>
        <div class="card guide"><h3>${ui.contents}</h3>${g.sections.map(([h], i) => `<button type="button" class="ugtoc" data-i="${i}">${esc(h)}</button>`).join('')}</div>`
        + g.sections.map(([h, body], i) => `<div class="card guide" id="ug${i}"><h3>${esc(h)}</h3>${body.map((x) => (Array.isArray(x) ? `<ul>${x.map((li) => `<li>${rich(li)}</li>`).join('')}</ul>` : `<p>${rich(x)}</p>`)).join('')}</div>`).join('');
      $('#ugBack', host).onclick = leave;
      host.querySelectorAll('.ugtoc').forEach((b) => b.onclick = () => $('#ug' + b.dataset.i, host).scrollIntoView({ block: 'start', behavior: 'smooth' }));
    }
    // pick(name, text): which document to show, and the section to open at (the first one containing text)
    function jump() {
      const g = GUIDE[prefs.lang] || GUIDE.en, i = find ? g.sections.findIndex(([, body]) => JSON.stringify(body).includes(find)) : -1;
      if (i >= 0) $('#ug' + i, host).scrollIntoView({ block: 'start' });
    }
    return { pick(name, text) { doc = name; find = text || ''; }, show() { visible = true; draw(); scroller().scrollTop = 0; }, jump, hide() { visible = false; }, redraw: draw };
  }

  root.Guide = { init };
})(typeof self !== 'undefined' ? self : this);

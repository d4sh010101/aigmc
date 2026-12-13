'use strict';
/* Lessons, endgame drills and openings. Written for this app; tools/check_train.js checks every position and line. */
(function (root) {
  // a lesson step is solved by one of the listed moves, or by any mating move when want is 'mate'
  const s = (fen, want, en, es) => ({ fen, want, text: { en, es } });
  const LESSONS = [
    { id: 'rook', title: { en: 'The rook', es: 'La torre' }, steps: [
      s('k7/8/8/3p4/8/8/8/K2R4 w - - 0 1', ['d1d5'], 'The rook moves in straight lines, along rows and columns. Capture the black pawn.', 'La torre se mueve en línea recta, por filas y columnas. Captura el peón negro.'),
      s('k7/8/8/8/8/8/5R1p/K7 w - - 0 1', ['f2h2'], 'Rooks move sideways too. Capture the pawn.', 'Las torres también se mueven de lado. Captura el peón.')] },
    { id: 'bishop', title: { en: 'The bishop', es: 'El alfil' }, steps: [
      s('k7/8/7p/8/8/8/8/K1B5 w - - 0 1', ['c1h6'], 'The bishop moves along diagonals, any distance. Capture the pawn.', 'El alfil se mueve en diagonal, a cualquier distancia. Captura el peón.')] },
    { id: 'queen', title: { en: 'The queen', es: 'La dama' }, steps: [
      s('k7/8/8/7p/8/8/8/K2Q4 w - - 0 1', ['d1h5'], 'The queen moves like a rook and a bishop together. Capture the pawn.', 'La dama se mueve como torre y alfil juntos. Captura el peón.')] },
    { id: 'knight', title: { en: 'The knight', es: 'El caballo' }, steps: [
      s('k7/8/8/8/8/5p2/3PPP2/K5N1 w - - 0 1', ['g1f3'], 'The knight moves in an L shape and jumps over pieces. Capture the pawn.', 'El caballo se mueve en L y salta sobre las piezas. Captura el peón.'),
      s('k7/8/8/3p4/8/2N5/8/K7 w - - 0 1', ['c3d5'], 'Two squares one way, then one to the side. Capture the pawn.', 'Dos casillas en una dirección y una hacia el lado. Captura el peón.')] },
    { id: 'king', title: { en: 'The king', es: 'El rey' }, steps: [
      s('k7/8/8/8/8/3p4/4K3/8 w - - 0 1', ['e2d3'], 'The king moves one square in any direction. It can never move where it could be captured. Take the pawn.', 'El rey se mueve una casilla en cualquier dirección. Nunca puede ir donde podrían capturarlo. Toma el peón.')] },
    { id: 'pawn', title: { en: 'The pawn', es: 'El peón' }, steps: [
      s('k7/8/8/8/8/8/4P3/K7 w - - 0 1', ['e2e4'], 'A pawn moves forward. From its starting square it may move two squares. Move it two squares.', 'El peón avanza hacia delante. Desde su casilla inicial puede avanzar dos. Avánzalo dos casillas.'),
      s('k7/8/8/3p4/4P3/8/8/K7 w - - 0 1', ['e4d5'], 'A pawn captures one square diagonally forward. Capture.', 'El peón captura una casilla en diagonal hacia delante. Captura.')] },
    { id: 'value', title: { en: 'What pieces are worth', es: 'Cuánto valen las piezas' }, steps: [
      s('k7/8/8/1q3r2/3N4/8/8/6K1 w - - 0 1', ['d4b5'], 'Pawn 1, knight 3, bishop 3, rook 5, queen 9. Your knight can take either black piece. Take the one worth more.', 'Peón 1, caballo 3, alfil 3, torre 5, dama 9. Tu caballo puede capturar cualquiera de las dos. Toma la que más vale.'),
      s('k7/8/8/1r3q2/8/8/8/1Q4K1 w - - 0 1', ['b1f5'], 'Now with your queen: take the piece worth the most.', 'Ahora con tu dama: toma la pieza que más vale.')] },
    { id: 'check', title: { en: 'Check', es: 'Jaque' }, steps: [
      s('4k3/8/8/8/8/8/8/R5K1 w - - 0 1', ['a1a8', 'a1e1'], 'A king that is attacked is in check. Give check with your rook.', 'Un rey atacado está en jaque. Da jaque con tu torre.')] },
    { id: 'escape', title: { en: 'Getting out of check', es: 'Salir del jaque' }, steps: [
      s('k3r3/8/8/8/8/8/8/4K3 w - - 0 1', ['e1d1', 'e1d2', 'e1f1', 'e1f2'], 'Your king is in check. First way out: move the king.', 'Tu rey está en jaque. Primera salida: mover el rey.'),
      s('k3r3/8/8/8/8/8/3B4/3RKR2 w - - 0 1', ['d2e3'], 'Second way: block the line of attack.', 'Segunda salida: interponer una pieza.'),
      s('4r2k/8/8/8/8/R7/3P1P2/3RKR2 w - - 0 1', ['a3e3'], 'Your king cannot move. Block the check.', 'Tu rey no puede moverse. Tapa el jaque.')] },
    { id: 'mate', title: { en: 'Checkmate', es: 'Jaque mate' }, steps: [
      s('6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1', 'mate', 'Checkmate is a check with no way out. The black king is shut in by its own pawns. Mate it.', 'El jaque mate es un jaque sin salida. Sus propios peones encierran al rey negro. Dale mate.'),
      s('7k/8/6K1/8/8/8/8/1Q6 w - - 0 1', 'mate', 'Your king helps. Find a queen move that mates.', 'Tu rey ayuda. Busca la jugada de dama que da mate.')] },
    { id: 'stale', title: { en: 'Stalemate', es: 'Ahogado' }, steps: [
      s('7k/8/5K2/6Q1/8/8/8/8 w - - 0 1', 'mate', 'If the side to move has no legal move and is not in check, it is a draw. Careful: one tempting queen move throws the win away. Give mate instead.', 'Si quien mueve no tiene jugadas y no está en jaque, son tablas. Cuidado: una jugada tentadora regala el triunfo. Da mate.')] },
    { id: 'castle', title: { en: 'Castling', es: 'El enroque' }, steps: [
      s('4k3/8/8/8/8/8/5PPP/4K2R w K - 0 1', ['e1g1'], 'Castling puts your king in safety. Move the king two squares towards the rook.', 'El enroque pone a tu rey a salvo. Mueve el rey dos casillas hacia la torre.'),
      s('4k3/8/8/8/8/8/PPP5/R3K3 w Q - 0 1', ['e1c1'], 'You can castle on the other side too.', 'También se puede enrocar por el otro lado.')] },
    { id: 'ep', title: { en: 'En passant', es: 'Al paso' }, steps: [
      s('4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1', ['e5d6'], 'The black pawn has just moved two squares, past your pawn. Capture it as if it had moved one.', 'El peón negro acaba de avanzar dos casillas junto al tuyo. Captúralo como si hubiera avanzado una.')] },
    { id: 'promo', title: { en: 'Promotion', es: 'Coronación' }, steps: [
      s('k7/4P3/8/8/8/8/8/K7 w - - 0 1', ['e7e8q'], 'A pawn that reaches the last row becomes a new piece. Make a queen.', 'Un peón que llega a la última fila se transforma. Corona una dama.'),
      s('8/5P1k/8/8/8/8/8/K7 w - - 0 1', ['f7f8n'], 'Sometimes a knight is better. Promote to a knight to give check.', 'A veces es mejor un caballo. Corona un caballo para dar jaque.')] },
    { id: 'fork', title: { en: 'The fork', es: 'El tenedor' }, steps: [
      s('r3k3/8/8/1N6/8/8/8/4K3 w - - 0 1', ['b5c7'], 'A fork attacks two pieces at once. Find the knight move that attacks the king and the rook.', 'El tenedor ataca dos piezas a la vez. Busca la jugada de caballo que ataca al rey y a la torre.')] }
  ];

  /* endgames played against the computer at full strength. goal 'win': checkmate it; 'draw': hold the draw */
  const d = (id, fen, goal, en, es, hintEn, hintEs) => ({ id, fen, goal, title: { en, es }, hint: { en: hintEn, es: hintEs } });
  const ENDGAMES = [
    d('kq', '8/8/8/4k3/8/8/8/3QK3 w - - 0 1', 'win', 'Queen mate', 'Mate de dama', 'Drive the king to the edge with the queen, then bring your king up. Watch out for stalemate.', 'Lleva al rey al borde con la dama y acerca tu rey. Cuidado con el ahogado.'),
    d('rr', '8/8/8/4k3/8/8/8/R3K2R w - - 0 1', 'win', 'Two rooks mate', 'Mate con dos torres', 'Take turns: one rook holds a row, the other checks on the next.', 'Por turnos: una torre corta una fila y la otra da jaque en la siguiente.'),
    d('kr', '8/8/8/4k3/8/8/8/R3K3 w - - 0 1', 'win', 'Rook mate', 'Mate de torre', 'Cut the king off with the rook and use your own king to push it to the edge.', 'Corta al rey con la torre y usa tu rey para empujarlo al borde.'),
    d('bb', '8/8/8/4k3/8/8/8/2B1KB2 w - - 0 1', 'win', 'Two bishops mate', 'Mate con dos alfiles', 'Keep the bishops side by side and walk the king into a corner. You have 50 moves.', 'Mantén los alfiles juntos y lleva al rey a una esquina. Tienes 50 jugadas.'),
    d('kp', '4k3/8/4K3/4P3/8/8/8/8 w - - 0 1', 'win', 'King and pawn', 'Rey y peón', 'Your king goes in front of the pawn. Promote, then mate.', 'Tu rey va delante del peón. Corona y da mate.'),
    d('pp', '4k3/8/8/8/8/8/3PP3/4K3 w - - 0 1', 'win', 'Two pawns', 'Dos peones', 'Advance them together with your king’s help.', 'Avánzalos juntos con la ayuda de tu rey.'),
    d('lucena', '1K1k4/1P6/8/8/8/8/r7/2R5 w - - 0 1', 'win', 'Rook ending: build a bridge', 'Final de torres: el puente', 'The Lucena position. Use your rook to shield your king from checks.', 'La posición de Lucena. Usa tu torre para proteger a tu rey de los jaques.'),
    d('rookpawn', '7k/8/8/7P/8/8/6K1/8 b - - 0 1', 'draw', 'Hold the draw', 'Defiende las tablas', 'You are Black. Keep your king in the corner in front of the pawn.', 'Juegas con negras. Mantén tu rey en la esquina delante del peón.')
  ];

  /* openings: side = the colour you practise */
  const o = (id, side, moves, en, es, ideaEn, ideaEs) => ({ id, side, moves, title: { en, es }, idea: { en: ideaEn, es: ideaEs } });
  const OPENINGS = [
    o('italian', 'w', 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O O-O', 'Italian Game', 'Apertura italiana', 'Develop quickly, aim the bishop at f7 and castle early.', 'Desarrolla rápido, apunta el alfil a f7 y enroca pronto.'),
    o('ruy', 'w', 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6', 'Ruy Lopez', 'Apertura española', 'Press the knight that defends e5 and build up slowly.', 'Presiona el caballo que defiende e5 y avanza con paciencia.'),
    o('scotch', 'w', 'e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Nf6 Nxc6 bxc6 e5 Qe7 Qe2 Nd5', 'Scotch Game', 'Apertura escocesa', 'Open the centre at once and get free piece play.', 'Abre el centro enseguida y juega con las piezas libres.'),
    o('kingsgambit', 'w', 'e4 e5 f4 exf4 Nf3 g5 h4 g4 Ne5 Nf6 Bc4 d5', 'King’s Gambit', 'Gambito de rey', 'Give a pawn for the centre and an attack. Sharp.', 'Entrega un peón por el centro y el ataque. Muy aguda.'),
    o('qgd', 'w', 'd4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 h6 Bh4 b6', 'Queen’s Gambit', 'Gambito de dama', 'Challenge Black’s centre pawn and squeeze.', 'Desafía el peón central negro y presiona.'),
    o('london', 'w', 'd4 d5 Bf4 Nf6 e3 c5 c3 Nc6 Nd2 e6 Ngf3 Bd6 Bg3 O-O', 'London System', 'Sistema Londres', 'The same solid set-up against almost anything.', 'El mismo esquema sólido contra casi todo.'),
    o('english', 'w', 'c4 e5 Nc3 Nf6 Nf3 Nc6 g3 d5 cxd5 Nxd5 Bg2 Nb6 O-O Be7', 'English Opening', 'Apertura inglesa', 'Control the centre from the side.', 'Controla el centro desde el flanco.'),
    o('najdorf', 'b', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be3 e5 Nb3 Be6', 'Sicilian: Najdorf', 'Siciliana Najdorf', 'Fight for the centre with a flank pawn and play on the queenside.', 'Lucha por el centro con un peón lateral y juega en el ala de dama.'),
    o('french', 'b', 'e4 e6 d4 d5 Nc3 Nf6 e5 Nfd7 f4 c5 Nf3 Nc6 Be3 a6', 'French Defence', 'Defensa francesa', 'A solid wall, then hit White’s centre with ...c5.', 'Un muro sólido y luego ataca el centro blanco con ...c5.'),
    o('carokann', 'b', 'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5 Ng3 Bg6 h4 h6 Nf3 Nd7', 'Caro-Kann Defence', 'Defensa Caro-Kann', 'Solid, with the light bishop outside the pawns.', 'Sólida, con el alfil de casillas claras fuera de los peones.'),
    o('scandi', 'b', 'e4 d5 exd5 Qxd5 Nc3 Qa5 d4 Nf6 Nf3 c6 Bc4 Bf5 Bd2 e6', 'Scandinavian Defence', 'Defensa escandinava', 'Strike at e4 on move one.', 'Golpea e4 desde la primera jugada.'),
    o('slav', 'b', 'd4 d5 c4 c6 Nf3 Nf6 Nc3 dxc4 a4 Bf5 e3 e6 Bxc4 Bb4', 'Slav Defence', 'Defensa eslava', 'Support d5 without shutting in the bishop.', 'Sostén d5 sin encerrar el alfil.'),
    o('kid', 'b', 'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Be2 e5 O-O Nc6', 'King’s Indian Defence', 'Defensa india de rey', 'Let White build a centre, then attack it.', 'Deja que las blancas formen el centro y luego atácalo.'),
    o('nimzo', 'b', 'd4 Nf6 c4 e6 Nc3 Bb4 e3 O-O Bd3 d5 Nf3 c5 O-O Nc6', 'Nimzo-Indian Defence', 'Defensa Nimzo-India', 'Pin the knight and fight for e4.', 'Clava el caballo y lucha por e4.')
  ];

  const data = { LESSONS, ENDGAMES, OPENINGS };
  if (typeof module !== 'undefined' && module.exports) module.exports = data; else root.TRAIN = data;
})(typeof self !== 'undefined' ? self : this);

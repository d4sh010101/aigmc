'use strict';
/* Famous games for the "guess the move" lessons. The moves are the historical record; the notes are our own.
   side: whose moves the player guesses (the winner). from: the first move number to guess.
   notes: keyed by move number and colour ("12w", "17b"), shown after that move is on the board.
   After changing anything here run: node tools/check_masters.js */
(function (root) {
  const GAMES = [
    { id: 'opera', white: 'Paul Morphy', black: 'Duke of Brunswick & Count Isouard', year: 1858, place: { en: 'Paris', es: 'París' }, side: 'w', from: 3,
      title: { en: 'The Opera Game', es: 'La partida de la ópera' },
      intro: { en: 'Morphy played two noblemen, working together, in a box at the Paris opera. The clearest lesson there is in quick development.', es: 'Morphy jugó contra dos nobles, que decidían juntos, en un palco de la ópera de París. La lección más clara sobre desarrollar rápido.' },
      moves: '1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7 8. Nc3 c6 9. Bg5 b5 10. Nxb5 cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8 13. Rxd7 Rxd7 14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+ Nxb8 17. Rd8# 1-0',
      notes: {
        '3w': { en: 'White fights for the centre at once.', es: 'Las blancas luchan por el centro desde ya.' },
        '6w': { en: 'A new piece, and a threat: queen takes f7 is mate.', es: 'Una pieza nueva y una amenaza: dama por f7 es mate.' },
        '7w': { en: 'One move, two targets: f7 and b7.', es: 'Una jugada, dos objetivos: f7 y b7.' },
        '8w': { en: 'Winning a pawn on b7 can wait. Another piece comes out instead.', es: 'El peón de b7 puede esperar. En su lugar sale otra pieza.' },
        '10w': { en: 'A knight for two pawns, so the attack never stops while Black’s pieces are still at home.', es: 'Un caballo por dos peones, para que el ataque no pare mientras las negras siguen en casa.' },
        '12w': { en: 'The last rook joins and hits the pinned knight on d7.', es: 'La última torre entra y apunta al caballo clavado en d7.' },
        '16w': { en: 'The queen is given up to open the d-file.', es: 'Se entrega la dama para abrir la columna d.' },
        '17w': { en: 'Mate with the only two pieces White has left to use.', es: 'Mate con las dos únicas piezas que les quedan en juego.' }
      } },
    { id: 'immortal', white: 'Adolf Anderssen', black: 'Lionel Kieseritzky', year: 1851, place: { en: 'London', es: 'Londres' }, side: 'w', from: 4,
      title: { en: 'The Immortal Game', es: 'La inmortal' },
      intro: { en: 'A friendly game from the romantic age. Anderssen gives away a bishop, both rooks and his queen.', es: 'Una partida amistosa de la época romántica. Anderssen entrega un alfil, las dos torres y la dama.' },
      moves: '1. e4 e5 2. f4 exf4 3. Bc4 Qh4+ 4. Kf1 b5 5. Bxb5 Nf6 6. Nf3 Qh6 7. d3 Nh5 8. Nh4 Qg5 9. Nf5 c6 10. g4 Nf6 11. Rg1 cxb5 12. h4 Qg6 13. h5 Qg5 14. Qf3 Ng8 15. Bxf4 Qf6 16. Nc3 Bc5 17. Nd5 Qxb2 18. Bd6 Bxg1 19. e5 Qxa1+ 20. Ke2 Na6 21. Nxg7+ Kd8 22. Qf6+ Nxf6 23. Be7# 1-0',
      notes: {
        '2w': { en: 'The King’s Gambit: a pawn for open lines.', es: 'El gambito de rey: un peón a cambio de líneas abiertas.' },
        '4w': { en: 'White loses the right to castle, but the black queen can now be chased.', es: 'Las blancas pierden el enroque, pero ahora podrán perseguir a la dama negra.' },
        '11w': { en: 'The bishop is left to be taken. White wants time, not material.', es: 'Dejan el alfil para que se lo coman. Quieren tiempo, no material.' },
        '14b': { en: 'Black’s pieces are going backwards while White’s come out.', es: 'Las piezas negras retroceden mientras las blancas salen.' },
        '18w': { en: 'Both rooks are offered. What matters is the black king.', es: 'Ofrecen las dos torres. Lo que importa es el rey negro.' },
        '19w': { en: 'This pawn cuts the black queen off from defending g7.', es: 'Este peón impide que la dama negra defienda g7.' },
        '22w': { en: 'The queen goes too.', es: 'La dama también.' },
        '23w': { en: 'Mate with a bishop and two knights.', es: 'Mate con un alfil y dos caballos.' }
      } },
    { id: 'evergreen', white: 'Adolf Anderssen', black: 'Jean Dufresne', year: 1852, place: { en: 'Berlin', es: 'Berlín' }, side: 'w', from: 5,
      title: { en: 'The Evergreen Game', es: 'La siempreviva' },
      intro: { en: 'Both sides attack. One quiet rook move decides who gets there first.', es: 'Los dos bandos atacan. Una jugada tranquila de torre decide quién llega antes.' },
      moves: '1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. b4 Bxb4 5. c3 Ba5 6. d4 exd4 7. O-O d3 8. Qb3 Qf6 9. e5 Qg6 10. Re1 Nge7 11. Ba3 b5 12. Qxb5 Rb8 13. Qa4 Bb6 14. Nbd2 Bb7 15. Ne4 Qf5 16. Bxd3 Qh5 17. Nf6+ gxf6 18. exf6 Rg8 19. Rad1 Qxf3 20. Rxe7+ Nxe7 21. Qxd7+ Kxd7 22. Bf5+ Ke8 23. Bd7+ Kf8 24. Bxe7# 1-0',
      notes: {
        '4w': { en: 'The Evans Gambit: a wing pawn to build the centre faster.', es: 'El gambito Evans: un peón del flanco para armar el centro más rápido.' },
        '11w': { en: 'The bishop looks down the diagonal at Black’s king side and makes castling hard.', es: 'El alfil mira por la diagonal hacia el flanco de rey y dificulta el enroque.' },
        '17w': { en: 'The knight sacrifice tears open the files around the king.', es: 'El sacrificio de caballo abre las columnas junto al rey.' },
        '19w': { en: 'The famous quiet move. It brings in the last rook and lets Black take on f3 and threaten mate on g2.', es: 'La famosa jugada tranquila. Entra la última torre y permite que las negras tomen en f3 y amenacen mate en g2.' },
        '21w': { en: 'The queen goes, and Black’s threat never happens.', es: 'La dama se entrega y la amenaza negra nunca llega.' },
        '22w': { en: 'Double check: the bishop checks and uncovers the rook. The king must move.', es: 'Jaque doble: el alfil da jaque y descubre la torre. El rey tiene que moverse.' }
      } },
    { id: 'century', white: 'Donald Byrne', black: 'Bobby Fischer', year: 1956, place: { en: 'New York', es: 'Nueva York' }, side: 'b', from: 9,
      title: { en: 'The Game of the Century', es: 'La partida del siglo' },
      intro: { en: 'Fischer was thirteen. He gives up his queen and wins with rook, bishops and knight working together.', es: 'Fischer tenía trece años. Entrega la dama y gana con torre, alfiles y caballo trabajando juntos.' },
      moves: '1. Nf3 Nf6 2. c4 g6 3. Nc3 Bg7 4. d4 O-O 5. Bf4 d5 6. Qb3 dxc4 7. Qxc4 c6 8. e4 Nbd7 9. Rd1 Nb6 10. Qc5 Bg4 11. Bg5 Na4 12. Qa3 Nxc3 13. bxc3 Nxe4 14. Bxe7 Qb6 15. Bc4 Nxc3 16. Bc5 Rfe8+ 17. Kf1 Be6 18. Bxb6 Bxc4+ 19. Kg1 Ne2+ 20. Kf1 Nxd4+ 21. Kg1 Ne2+ 22. Kf1 Nc3+ 23. Kg1 axb6 24. Qb4 Ra4 25. Qxb6 Nxd1 26. h3 Rxa2 27. Kh2 Nxf2 28. Re1 Rxe1 29. Qd8+ Bf8 30. Nxe1 Bd5 31. Nf3 Ne4 32. Qb8 b5 33. h4 h5 34. Ne5 Kg7 35. Kg1 Bc5+ 36. Kf1 Ng3+ 37. Ke1 Bb4+ 38. Kd1 Bb3+ 39. Kc1 Ne2+ 40. Kb1 Nc3+ 41. Kc1 Rc2# 0-1',
      notes: {
        '11w': { en: 'White moves this bishop again while the king is still in the middle.', es: 'Las blancas vuelven a mover este alfil con el rey todavía en el centro.' },
        '11b': { en: 'A knight to the edge of the board, offered for free. Taking it loses material.', es: 'Un caballo al borde del tablero, ofrecido gratis. Capturarlo pierde material.' },
        '13b': { en: 'Black opens the centre before White can castle.', es: 'Las negras abren el centro antes de que las blancas enroquen.' },
        '17b': { en: 'The queen is left to be taken. This is the move the game is famous for.', es: 'Dejan la dama para que la tomen. Es la jugada que hizo famosa la partida.' },
        '19b': { en: 'Now the checks come one after another.', es: 'Ahora los jaques llegan uno tras otro.' },
        '25b': { en: 'The dust settles: Black has a rook, two bishops and a pawn for the queen.', es: 'Se calma la tormenta: las negras tienen torre, dos alfiles y un peón por la dama.' },
        '41b': { en: 'Mate. Every black piece took part.', es: 'Mate. Participaron todas las piezas negras.' }
      } },
    { id: 'rubinstein', white: 'Gersz Rotlewi', black: 'Akiba Rubinstein', year: 1907, place: { en: 'Łódź', es: 'Łódź' }, side: 'b', from: 12,
      title: { en: 'Rubinstein’s Immortal', es: 'La inmortal de Rubinstein' },
      intro: { en: 'A calm, level opening, and then every black piece points at the king at once.', es: 'Una apertura tranquila e igualada, y de pronto todas las piezas negras apuntan al rey.' },
      moves: '1. d4 d5 2. Nf3 e6 3. e3 c5 4. c4 Nc6 5. Nc3 Nf6 6. dxc5 Bxc5 7. a3 a6 8. b4 Bd6 9. Bb2 O-O 10. Qd2 Qe7 11. Bd3 dxc4 12. Bxc4 b5 13. Bd3 Rd8 14. Qe2 Bb7 15. O-O Ne5 16. Nxe5 Bxe5 17. f4 Bc7 18. e4 Rac8 19. e5 Bb6+ 20. Kh1 Ng4 21. Be4 Qh4 22. g3 Rxc3 23. gxh4 Rd2 24. Qxd2 Bxe4+ 25. Qg2 Rh3 0-1',
      notes: {
        '16b': { en: 'A pair of knights has gone, and Black’s bishops aim at White’s king.', es: 'Se han cambiado dos caballos y los alfiles negros apuntan al rey blanco.' },
        '20b': { en: 'The knight jumps in next to the king.', es: 'El caballo salta junto al rey.' },
        '22b': { en: 'With the queen attacked, Black takes the knight that was guarding the bishop’s square.', es: 'Con la dama atacada, las negras toman el caballo que defendía la casilla del alfil.' },
        '23b': { en: 'The second rook is thrown in too, to pull the queen away.', es: 'La segunda torre también se lanza, para apartar la dama.' },
        '25b': { en: 'White resigned: mate on h2 cannot be stopped without giving up far too much.', es: 'Las blancas abandonaron: no pueden parar el mate en h2 sin entregar demasiado.' }
      } },
    { id: 'kasparov', white: 'Garry Kasparov', black: 'Veselin Topalov', year: 1999, place: { en: 'Wijk aan Zee', es: 'Wijk aan Zee' }, side: 'w', from: 17,
      title: { en: 'Kasparov’s Immortal', es: 'La inmortal de Kaspárov' },
      intro: { en: 'A world champion drags the black king across the whole board. Long and hard: the best one to try last.', es: 'Un campeón del mundo arrastra al rey negro por todo el tablero. Larga y difícil: la mejor para el final.' },
      moves: '1. e4 d6 2. d4 Nf6 3. Nc3 g6 4. Be3 Bg7 5. Qd2 c6 6. f3 b5 7. Nge2 Nbd7 8. Bh6 Bxh6 9. Qxh6 Bb7 10. a3 e5 11. O-O-O Qe7 12. Kb1 a6 13. Nc1 O-O-O 14. Nb3 exd4 15. Rxd4 c5 16. Rd1 Nb6 17. g3 Kb8 18. Na5 Ba8 19. Bh3 d5 20. Qf4+ Ka7 21. Rhe1 d4 22. Nd5 Nbxd5 23. exd5 Qd6 24. Rxd4 cxd4 25. Re7+ Kb6 26. Qxd4+ Kxa5 27. b4+ Ka4 28. Qc3 Qxd5 29. Ra7 Bb7 30. Rxb7 Qc4 31. Qxf6 Kxa3 32. Qxa6+ Kxb4 33. c3+ Kxc3 34. Qa1+ Kd2 35. Qb2+ Kd1 36. Bf1 Rd2 37. Rd7 Rxd7 38. Bxc4 bxc4 39. Qxh8 Rd3 40. Qa8 c3 41. Qa4+ Ke1 42. f4 f5 43. Kc1 Rd2 44. Qa7 1-0',
      notes: {
        '19w': { en: 'The bishop takes aim down the long side diagonal.', es: 'El alfil apunta por la diagonal larga del flanco.' },
        '24w': { en: 'The rook sacrifice that starts the king hunt.', es: 'El sacrificio de torre que inicia la cacería del rey.' },
        '25w': { en: 'The second rook comes to the seventh rank with check.', es: 'La otra torre entra en la séptima fila con jaque.' },
        '27w': { en: 'The black king is forced up the board, far from its own pieces.', es: 'El rey negro se ve forzado a avanzar, lejos de sus piezas.' },
        '33w': { en: 'The king is now deep in White’s half.', es: 'El rey ya está muy dentro del campo blanco.' },
        '36w': { en: 'A quiet bishop move in the middle of the chase.', es: 'Una jugada tranquila de alfil en plena persecución.' },
        '37w': { en: 'The rook offers itself to pull Black’s rook off the defence.', es: 'La torre se ofrece para sacar a la torre negra de la defensa.' },
        '44w': { en: 'Topalov resigned here.', es: 'Topalov abandonó aquí.' }
      } }
  ];
  if (typeof module !== 'undefined' && module.exports) module.exports = GAMES; else root.MASTERS = GAMES;
})(typeof self !== 'undefined' ? self : this);

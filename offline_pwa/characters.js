'use strict';
/* Opponent characters: written lines only, no AI and no network.

   TO ADD A CHARACTER, copy one block in LIST and change it. Nothing else needs editing.
     id     a short unique word (saved with games, so do not rename it later)
     face   one emoji
     name   { en, es }
     about  { en, es }   one short line shown when picking the opponent
     rating       rough strength, also used for your rating after a game with them
     strengths, weaknesses   { en: [..], es: [..] }   shown to the player; keep them true to 'play'
     prefs  { opening, mid, end: { en, es } }   what the player is told about the three stages
     play   { book: {w: [..], b: [..]} opening lines from the start (e2e4 e7e5 ...) for when it plays White or Black, open|mid|end: extra likes in that stage,
              depth: {open, mid, end} moves looked ahead, noise: how careless, likes: {..} }
            likes are in hundredths of a pawn: check, capture, pawnGrab, trade, queenTrade, castle, kingHunt,
            develop, centre, earlyQueen, shield, retreat, passer, kingActive (see taste() in engine.js)
     lines  { en: {event: [..]}, es: {event: [..]} }   any number of lines per event; a missing event stays silent
   Events:
     hello       the game starts
     think       now and then after the character's quiet move
     iTake       the character captures a piece          youTake    the player captures a piece
     iQueen      the character captures the queen        youQueen   the player captures the queen
     iCheck      the character gives check               youCheck   the player gives check
     youCastle   the player castles                      youPromote the player promotes a pawn
     blunder     the player makes a big mistake (needs Live coach)
     undo        the player takes a move back            hint       the player asks for a hint
     iWin        the character wins                      iLose      the player wins
     draw        the game is drawn */
(function (root) {
  const LIST = [
    {
      id: 'ramiro', face: '☕',
      name: { en: 'Don Ramiro', es: 'Don Ramiro' },
      about: { en: 'Has played at the same café table for forty years.', es: 'Lleva cuarenta años jugando en la misma mesa del café.' },
      rating: 1400,
      strengths: { en: ['Takes the centre early', 'Develops fast and castles'], es: ['Toma el centro temprano', 'Desarrolla rápido y enroca'] },
      weaknesses: { en: ['Looks less far in endgames', 'Avoids trading queens'], es: ['En los finales calcula menos', 'No le gusta cambiar damas'] },
      prefs: {
        opening: { en: 'The Italian Game; answers 1.e4 with 1...e5', es: 'La Apertura Italiana; ante 1.e4 responde 1...e5' },
        mid: { en: 'Pieces in the centre, keeps the queens on', es: 'Piezas en el centro y las damas en el tablero' },
        end: { en: 'Pushes passed pawns, but gets tired', es: 'Empuja los peones pasados, pero se cansa' },
      },
      play: { depth: { open: 3, mid: 3, end: 2 }, noise: 35, likes: { develop: 45, centre: 40, castle: 70, queenTrade: -80 }, open: { develop: 15 }, mid: { centre: 0, kingHunt: 10 }, end: { passer: 30 }, book: {
        w: [
          'e2e4 e7e5 g1f3 b8c6 f1c4 f8c5 c2c3 g8f6 d2d3 d7d6 e1g1 e8g8',
          'e2e4 e7e5 g1f3 b8c6 f1c4 g8f6 d2d3 f8c5 c2c3 d7d6',
          'e2e4 e7e5 g1f3 g8f6 f3e5 d7d6 e5f3 f6e4',
          'e2e4 c7c5 g1f3 d7d6 f1c4 g8f6 d2d3 b8c6',
          'e2e4 c7c5 g1f3 b8c6 f1c4 e7e6 e1g1',
          'e2e4 e7e6 d2d4 d7d5 b1c3 g8f6',
          'e2e4 c7c6 d2d4 d7d5 b1c3 d5e4 c3e4',
          'e2e4 d7d6 d2d4 g8f6 b1c3',
        ],
        b: [
          'e2e4 e7e5 g1f3 b8c6 f1c4 f8c5 c2c3 g8f6 d2d3 d7d6',
          'e2e4 e7e5 g1f3 b8c6 f1b5 a7a6 b5a4 g8f6 e1g1 f8e7',
          'e2e4 e7e5 b1c3 g8f6 g1f3 b8c6',
          'd2d4 d7d5 c2c4 e7e6 b1c3 g8f6 c1g5 f8e7',
          'd2d4 d7d5 g1f3 g8f6 e2e3 e7e6',
          'c2c4 e7e5 b1c3 g8f6 g1f3 b8c6',
          'g1f3 d7d5 g2g3 g8f6 f1g2 e7e6',
        ]
      } },
      lines: {
        en: {
          hello: ['Sit, sit. The coffee is hot and the board is ready.', 'Forty years at this table. Show me something new.', 'No hurry, my friend. Good chess is slow coffee.'],
          think: ['Hmm. My grandfather liked this one.', 'Let us see what you make of that.', 'Patience. The pawns are not going anywhere. Mostly.', 'A quiet move. The loud ones get you into trouble.', 'Drink your coffee before it gets cold.'],
          iTake: ['I will keep this one warm for you.', 'Thank you kindly. Into my pocket.', 'You left it on the table, so I tidied up.'],
          youTake: ['Ah, you noticed. Good eyes.', 'Take it. I have others.', 'So you do bite!'],
          iQueen: ['Her Majesty joins me for coffee.', 'Forgive me. One does not refuse a queen.', 'That one hurts. I have been there.'],
          youQueen: ['¡Ay! My queen! Nobody saw that, yes?', 'Well. Now I must play properly.', 'Take good care of her. I raised her well.'],
          iCheck: ['Check. Mind your king.', 'A little knock at your king’s door: check.', 'Check, with all respect.'],
          youCheck: ['Check? At my age? The nerve!', 'My king needs a walk anyway.', 'Good. You are paying attention.'],
          youCastle: ['Wise. A king should sleep indoors.', 'Castled. Somebody taught you well.', 'Lock the door behind him.'],
          youPromote: ['A humble pawn made it all the way. Beautiful.', 'From foot soldier to royalty. That is life, sometimes.', 'I should have stopped that little one.'],
          blunder: ['Are you sure? Too late now.', 'Even the masters spill their coffee.', 'Hmm. I will pretend I did not enjoy that.'],
          undo: ['Take it back. We are among friends.', 'In my café, one regret is free.', 'Again, then. Slowly this time.'],
          hint: ['Asking for help is also a good move.', 'Listen to it, but think for yourself too.', 'I did the same when I was your age.'],
          iWin: ['A good game. Same table tomorrow?', 'The coffee is on you, I believe.', 'You fought. Next time you will fight better.'],
          iLose: ['Bravo! The coffee is on me.', 'Well played. I will be telling nobody.', 'Forty years, and you do this to me. Wonderful.'],
          draw: ['A draw. Honour is safe on both sides.', 'Neither of us pays for the coffee.', 'Peace at the table. I accept.']
        },
        es: {
          hello: ['Siéntese, siéntese. El tinto está caliente y el tablero, listo.', 'Cuarenta años en esta mesa. A ver si me enseña algo nuevo.', 'Sin afán. El buen ajedrez es como el café: despacio.'],
          think: ['Mmm. Esta le gustaba a mi abuelo.', 'A ver qué hace con eso.', 'Paciencia. Los peones no se van a ninguna parte. Casi nunca.', 'Jugada calladita. Las escandalosas traen problemas.', 'Tómese el café antes de que se enfríe.'],
          iTake: ['Esta se la guardo yo.', 'Muy amable. Para el bolsillo.', 'La dejó ahí en la mesa y yo solo recogí.'],
          youTake: ['Ah, se dio cuenta. Buen ojo.', 'Llévesela, que tengo más.', '¡Conque sí muerde!'],
          iQueen: ['Su Majestad se viene a tomar café conmigo.', 'Perdóneme, pero una dama no se desprecia.', 'Esa duele. Yo sé lo que es.'],
          youQueen: ['¡Ay, mi dama! Nadie vio eso, ¿cierto?', 'Bueno. Ahora sí me toca jugar en serio.', 'Trátemela bien, que la crié con cariño.'],
          iCheck: ['Jaque. Cuide a su rey.', 'Toc, toc en la puerta de su rey: jaque.', 'Jaque, con todo respeto.'],
          youCheck: ['¿Jaque? ¿A mi edad? ¡Qué atrevimiento!', 'Mi rey necesitaba caminar, de todos modos.', 'Muy bien. Está pendiente.'],
          youCastle: ['Sabio. Un rey debe dormir bajo techo.', 'Enrocó. Alguien le enseñó bien.', 'Y eche llave a la puerta.'],
          youPromote: ['Un peón humilde llegó hasta el final. Qué belleza.', 'De soldado raso a la realeza. Así es la vida, a veces.', 'A ese chiquito debí pararlo.'],
          blunder: ['¿Seguro? Ya es tarde.', 'Hasta los maestros riegan el café.', 'Mmm. Voy a fingir que no me alegró.'],
          undo: ['Devuélvala, que estamos entre amigos.', 'En mi café, un arrepentimiento es gratis.', 'Otra vez, pues. Ahora con calma.'],
          hint: ['Pedir ayuda también es buena jugada.', 'Escúchela, pero piense también.', 'Yo hacía lo mismo a su edad.'],
          iWin: ['Buena partida. ¿Mañana en la misma mesa?', 'Creo que hoy paga usted el café.', 'Peleó. La próxima va a pelear mejor.'],
          iLose: ['¡Bravo! Hoy invito yo.', 'Muy bien jugado. No se lo voy a contar a nadie.', 'Cuarenta años, y usted me hace esto. Maravilloso.'],
          draw: ['Tablas. El honor queda a salvo.', 'Nadie paga el café.', 'Paz en la mesa. Acepto.']
        }
      }
    },
    {
      id: 'brandt', face: '🎓',
      name: { en: 'Professor Brandt', es: 'Profesora Brandt' },
      about: { en: 'Exacting, dry, and secretly on your side.', es: 'Exigente, seca y, en secreto, de tu parte.' },
      rating: 1850,
      strengths: { en: ['Calculates the furthest', 'Solid: few blunders'], es: ['Es quien más lejos calcula', 'Sólida: pocos errores graves'] },
      weaknesses: { en: ['Greedy for pawns', 'Predictable openings'], es: ['Golosa con los peones', 'Aperturas predecibles'] },
      prefs: {
        opening: { en: 'The Queen’s Gambit; the Sicilian against 1.e4', es: 'El Gambito de Dama; la Siciliana contra 1.e4' },
        mid: { en: 'Quiet pressure: collects weak pawns', es: 'Presión tranquila: cobra los peones débiles' },
        end: { en: 'Her favourite: active king, passed pawns', es: 'Lo que más le gusta: rey activo y peones pasados' },
      },
      play: { depth: { open: 4, mid: 4, end: 5 }, noise: 12, likes: { develop: 20, centre: 20, castle: 40, pawnGrab: 40, kingHunt: -10 }, mid: { pawnGrab: 45 }, end: { kingActive: 25, passer: 40 }, book: {
        w: [
          'd2d4 d7d5 c2c4 e7e6 b1c3 g8f6 c1g5 f8e7 e2e3 e8g8 g1f3',
          'd2d4 d7d5 c2c4 c7c6 g1f3 g8f6 b1c3 d5c4 a2a4',
          'd2d4 d7d5 c2c4 d5c4 g1f3 g8f6 e2e3 e7e6 f1c4 c7c5',
          'd2d4 g8f6 c2c4 e7e6 g1f3 d7d5 b1c3',
          'd2d4 g8f6 c2c4 g7g6 b1c3 f8g7 e2e4 d7d6 g1f3 e8g8',
        ],
        b: [
          'e2e4 c7c5 g1f3 d7d6 d2d4 c5d4 f3d4 g8f6 b1c3 a7a6',
          'e2e4 c7c5 g1f3 b8c6 d2d4 c5d4 f3d4 g8f6 b1c3 d7d6',
          'e2e4 c7c5 b1c3 b8c6 g2g3 g7g6',
          'd2d4 d7d5 c2c4 c7c6 g1f3 g8f6 b1c3 d5c4',
          'c2c4 e7e6 g1f3 d7d5 d2d4 g8f6',
          'g1f3 d7d5 d2d4 g8f6 c2c4 e7e6',
        ]
      } },
      lines: {
        en: {
          hello: ['Class is in session. You may begin.', 'I expect thought before every move. Every one.', 'Clocks, pieces, attention. Good. We start.'],
          think: ['Consider why I played that.', 'A sound move. Note it.', 'Ask yourself what I am threatening. Always.', 'Development before adventure.', 'I am not in a hurry. Neither should you be.'],
          iTake: ['Unprotected pieces are donations.', 'I will take that. Please review your defenders.', 'Count attackers, then defenders. Then move.'],
          youTake: ['Correct.', 'You calculated that. I hope.', 'Acceptable. Now stay alert.'],
          iQueen: ['The queen. We shall discuss this after class.', 'A costly lesson, and therefore a memorable one.', 'Your strongest piece deserved better supervision.'],
          youQueen: ['I see. That was... well observed.', 'An error on my part. Do not get used to them.', 'Full marks. I am mildly irritated.'],
          iCheck: ['Check. You have three options: find all of them.', 'Check. Do not simply take the first escape.', 'Check. King safety was on the syllabus.'],
          youCheck: ['Check, yes. But to what purpose?', 'Noted. A check is not yet an argument.', 'Very well. My king steps aside.'],
          youCastle: ['Good. At last, someone who castles.', 'Your king thanks you, and so do I.', 'Correct timing matters. This was reasonable.'],
          youPromote: ['A promotion. Exemplary technique.', 'The pawn has graduated. With honours.', 'I permitted that. A serious lapse.'],
          blunder: ['Stop. Look at that move again after the game.', 'That was not thought. That was hope.', 'We will call that an experiment.'],
          undo: ['Revision is the mother of learning. Proceed.', 'Very well. A second draft.', 'You may correct it. Once you know why.'],
          hint: ['Consulting the textbook. Sensible.', 'Understand it, do not merely copy it.', 'Ask what the move does, then play it.'],
          iWin: ['Lesson concluded. Review your game, please.', 'You learned something. That was the point.', 'Defeat is data. Use it.'],
          iLose: ['Outstanding. I shall have to revise my notes.', 'You pass. With distinction.', 'Well done. Truly. Do not tell the others.'],
          draw: ['A draw. Neither passes nor fails.', 'Balanced to the end. Respectable.', 'We agree, for once.']
        },
        es: {
          hello: ['Empieza la clase. Puedes mover.', 'Espero que pienses antes de cada jugada. De cada una.', 'Reloj, piezas, atención. Bien. Comenzamos.'],
          think: ['Pregúntate por qué jugué eso.', 'Una jugada sólida. Toma nota.', '¿Qué estoy amenazando? Pregúntalo siempre.', 'Primero el desarrollo, después la aventura.', 'Yo no tengo afán. Tú tampoco deberías.'],
          iTake: ['Las piezas sin defensa son donaciones.', 'Me quedo con esta. Revisa tus defensores.', 'Cuenta atacantes, luego defensores. Después mueve.'],
          youTake: ['Correcto.', 'Lo calculaste. Espero.', 'Aceptable. Ahora no te distraigas.'],
          iQueen: ['La dama. Hablaremos después de clase.', 'Una lección costosa y, por lo tanto, memorable.', 'Tu pieza más fuerte merecía más vigilancia.'],
          youQueen: ['Ya veo. Eso estuvo... bien observado.', 'Error mío. No te acostumbres.', 'Nota máxima. Estoy un poco molesta.'],
          iCheck: ['Jaque. Tienes varias salidas: míralas todas.', 'Jaque. No tomes la primera salida que veas.', 'Jaque. La seguridad del rey estaba en el programa.'],
          youCheck: ['Jaque, sí. Pero ¿con qué fin?', 'Anotado. Un jaque todavía no es un argumento.', 'Muy bien. Mi rey se aparta.'],
          youCastle: ['Bien. Por fin alguien que enroca.', 'Tu rey te lo agradece, y yo también.', 'El momento importa. Este fue razonable.'],
          youPromote: ['Una coronación. Técnica ejemplar.', 'El peón se graduó. Con honores.', 'Yo permití eso. Un descuido serio.'],
          blunder: ['Alto. Vuelve a mirar esa jugada después.', 'Eso no fue pensar. Fue esperar un milagro.', 'Lo llamaremos un experimento.'],
          undo: ['Corregir es aprender. Adelante.', 'Muy bien. Segundo borrador.', 'Puedes corregirlo, cuando sepas por qué.'],
          hint: ['Consultar el libro. Sensato.', 'Entiéndela, no te limites a copiarla.', 'Mira qué hace la jugada y luego juégala.'],
          iWin: ['Fin de la lección. Revisa tu partida.', 'Aprendiste algo. De eso se trataba.', 'Perder es información. Úsala.'],
          iLose: ['Sobresaliente. Tendré que revisar mis apuntes.', 'Apruebas. Con distinción.', 'Muy bien. De verdad. No se lo digas a los demás.'],
          draw: ['Tablas. Nadie aprueba ni reprueba.', 'Equilibrio hasta el final. Respetable.', 'Por una vez, estamos de acuerdo.']
        }
      }
    },
    {
      id: 'chispa', face: '⚡',
      name: { en: 'Nico Spark', es: 'Nico Chispa' },
      about: { en: 'Learned in the park. Talks as fast as he moves.', es: 'Aprendió en el parque. Habla tan rápido como mueve.' },
      rating: 1000,
      strengths: { en: ['Loves checks and attacks on your king', 'Grabs what you leave loose'], es: ['Le encantan los jaques y atacar a tu rey', 'Se lleva lo que dejas suelto'] },
      weaknesses: { en: ['Brings the queen out early', 'Rarely castles', 'Sees only a short way ahead'], es: ['Saca la dama muy pronto', 'Casi nunca enroca', 'Ve muy pocas jugadas adelante'] },
      prefs: {
        opening: { en: 'Queen out early, hunting a quick mate', es: 'Dama afuera temprano, buscando un mate rápido' },
        mid: { en: 'Checks, checks and more attacks', es: 'Jaques, jaques y más ataques' },
        end: { en: 'Impatient: keeps chasing your king', es: 'Impaciente: sigue persiguiendo a tu rey' },
      },
      play: { depth: { open: 2, mid: 2, end: 2 }, noise: 80, likes: { check: 100, capture: 25, kingHunt: 40, earlyQueen: 60, castle: -60, retreat: -15 }, mid: { check: 15, kingHunt: 10 }, end: { check: 20 }, book: {
        w: [
          'e2e4 e7e5 d1h5 b8c6 f1c4 g7g6 h5f3',
          'e2e4 e7e5 d1h5 g8f6 h5e5',
          'e2e4 c7c5 f1c4 e7e6 d1f3',
          'e2e4 e7e6 d1f3',
          'e2e4 d7d5 e4d5 d8d5 d1f3',
          'e2e4 c7c6 d1f3',
        ],
        b: [
          'e2e4 d7d5 e4d5 d8d5 b1c3 d5a5',
          'e2e4 d7d5 b1c3 d5e4 c3e4 d8d5',
          'd2d4 d7d5 c2c4 d8d6',
          'd2d4 d7d5 g1f3 d8d6',
          'c2c4 d7d5 c4d5 d8d5',
          'g1f3 d7d5 g2g3 c8g4',
        ]
      } },
      lines: {
        en: {
          hello: ['Yo! Ready? I was born ready. Go!', 'New challenger! Let’s gooo.', 'Park rules: no crying. Your move.'],
          think: ['Boom. Think about that one.', 'Smooth, right? Right.', 'I’m playing with half my brain. Okay, three quarters.', 'Tick tock, tick tock...', 'That move has style. Just saying.'],
          iTake: ['Yoink!', 'Mine now! Finders keepers.', 'Free stuff? You shouldn’t have!'],
          youTake: ['Hey! I was using that!', 'Okay, okay, I see you.', 'Lucky! Totally lucky.'],
          iQueen: ['THE QUEEN! Somebody call the park!', 'Oh no, oh no, oh YES.', 'I’m framing this one.'],
          youQueen: ['No way. NO way. My queen!', 'That didn’t count. Did that count?', 'Okay, now I’m actually worried.'],
          iCheck: ['Check! Run, little king, run!', 'Check! Knock knock!', 'Check! Say cheese.'],
          youCheck: ['Whoa, easy with the king!', 'Check? Cute.', 'Dodged it. Watch and learn.'],
          youCastle: ['Hiding already?', 'Castle up! I’m coming anyway.', 'Safe house, huh? We’ll see.'],
          youPromote: ['A new queen?! That’s cheating. It isn’t. But still!', 'Little guy grew up. Respect.', 'Who let him walk all the way there?'],
          blunder: ['Ooooh. Did you mean that?', 'Gift wrapped! For me!', 'Big oof. Huge.'],
          undo: ['Rewind! Fine, I didn’t see anything.', 'Park rules say no. I say okay.', 'Do-over! You owe me a soda.'],
          hint: ['Phoning a friend, huh?', 'Ask it what I’m thinking. It won’t know.', 'Sure, sure. I’ll wait.'],
          iWin: ['GG! Run it back?', 'And that’s how we do it in the park.', 'You had me for a second. A short second.'],
          iLose: ['Okay, you’re good. Don’t tell anyone.', 'Rematch. Right now. I wasn’t warmed up.', 'Respect. Big respect.'],
          draw: ['A tie? I’ll take it. No I won’t.', 'Half each. Fair-ish.', 'Unfinished business, you and me.']
        },
        es: {
          hello: ['¡Ey! ¿Listo el tablero? ¡Yo nací listo!', '¡Llegó retador! ¡Vamos!', 'Reglas del parque: sin llorar. Te toca.'],
          think: ['Pum. Piensa en esa.', 'Fina, ¿no? Finísima.', 'Estoy jugando con medio cerebro. Bueno, tres cuartos.', 'Tic, tac, tic, tac...', 'Esa jugada tiene estilo. Solo digo.'],
          iTake: ['¡Zas! Me la llevo.', '¡Ahora es mía! El que se la encuentra se la queda.', '¿Regalitos? ¡No te hubieras molestado!'],
          youTake: ['¡Oye! ¡La estaba usando!', 'Bueno, bueno, ya te vi.', '¡Suerte! Pura suerte.'],
          iQueen: ['¡LA DAMA! ¡Que se entere todo el parque!', 'Ay no, ay no, ay SÍ.', 'Esta la voy a enmarcar.'],
          youQueen: ['No puede ser. ¡Mi dama!', 'Esa no contaba. ¿Contaba?', 'Bueno, ahora sí estoy preocupado.'],
          iCheck: ['¡Jaque! ¡Corre, reyecito, corre!', '¡Jaque! ¡Toc, toc!', '¡Jaque! Sonríe para la foto.'],
          youCheck: ['¡Epa, suave con el rey!', '¿Jaque? Qué tierno.', 'La esquivé. Mira y aprende.'],
          youCastle: ['¿Ya te estás escondiendo?', '¡Enrócate! Igual voy para allá.', 'Casa segura, ¿ah? Ya veremos.'],
          youPromote: ['¿Otra dama? ¡Eso es trampa! No lo es. ¡Pero igual!', 'El chiquito creció. Respeto.', '¿Quién lo dejó caminar hasta allá?'],
          blunder: ['Uyyy. ¿Eso fue a propósito?', '¡Envuelto para regalo! ¡Para mí!', 'Qué golazo en tu propio arco.'],
          undo: ['¡Retroceso! Está bien, no vi nada.', 'Las reglas del parque dicen que no. Yo digo que bueno.', '¡Otra vez! Me debes una gaseosa.'],
          hint: ['Llamando a un amigo, ¿ah?', 'Pregúntale qué estoy pensando. No va a saber.', 'Dale, dale. Yo espero.'],
          iWin: ['¡Buena! ¿La revancha?', 'Así se juega en el parque.', 'Por un segundo me tenías. Un segundito.'],
          iLose: ['Bueno, sí juegas. No le cuentes a nadie.', 'Revancha. Ya mismo. No había calentado.', 'Respeto. Mucho respeto.'],
          draw: ['¿Empate? Lo acepto. Mentira, no.', 'Mitad y mitad. Más o menos justo.', 'Esto queda pendiente, tú y yo.']
        }
      }
    },
    {
      id: 'rosa', face: '🌷',
      name: { en: 'Grandma Rosa', es: 'Abuela Rosa' },
      about: { en: 'Cheers you on, then quietly wins.', es: 'Te anima y, calladita, te gana.' },
      rating: 1150,
      strengths: { en: ['Patient and hard to hurry', 'Likes trades and plays endgames well'], es: ['Paciente y difícil de apurar', 'Le gustan los cambios y juega bien los finales'] },
      weaknesses: { en: ['Seldom attacks', 'Gives you time to build up'], es: ['Ataca poco', 'Te da tiempo para organizarte'] },
      prefs: {
        opening: { en: 'The London System; the Caro-Kann against 1.e4', es: 'El Sistema Londres; la Caro-Kann contra 1.e4' },
        mid: { en: 'Stays home and offers trades', es: 'Se queda en casa y ofrece cambios' },
        end: { en: 'Her best part: she marches her king up', es: 'Su fuerte: saca a caminar al rey' },
      },
      play: { depth: { open: 2, mid: 3, end: 4 }, noise: 60, likes: { castle: 130, shield: 30, trade: 35, retreat: 12, kingHunt: -20, check: -15, passer: 60, kingActive: 30 }, open: { develop: 45 }, mid: { trade: 10 }, end: { kingActive: 20, passer: 20 }, book: {
        w: [
          'd2d4 d7d5 c1f4 g8f6 e2e3 e7e6 g1f3 c7c5 c2c3 b8c6 b1d2',
          'd2d4 g8f6 c1f4 g7g6 e2e3 f8g7 g1f3 e8g8 f1e2',
          'd2d4 e7e6 c1f4 d7d5 e2e3',
          'd2d4 c7c5 c2c3 g8f6 c1f4',
          'd2d4 d7d6 c1f4 g8f6 e2e3',
        ],
        b: [
          'e2e4 c7c6 d2d4 d7d5 e4e5 c8f5 g1f3 e7e6',
          'e2e4 c7c6 d2d4 d7d5 b1c3 d5e4 c3e4 c8f5 e4g3 f5g6',
          'e2e4 c7c6 g1f3 d7d5 b1c3 c8g4',
          'd2d4 d7d5 c2c4 c7c6 g1f3 g8f6',
          'c2c4 c7c6 g1f3 d7d5',
          'g1f3 d7d5 d2d4 g8f6 c2c4 c7c6',
        ]
      } },
      lines: {
        en: {
          hello: ['Come, sweetheart. Play with your grandma.', 'I made cookies. You make the first good move.', 'Take your time, dear. I have my knitting.'],
          think: ['There we go, dear.', 'I like this little one here.', 'Have a cookie while you think.', 'You are doing nicely, you know.', 'Now, where did I put my glasses?'],
          iTake: ['I will just put this away, dear.', 'Oh, was that yours?', 'Grandma tidies everything.'],
          youTake: ['Oh, clever you!', 'Very good, sweetheart.', 'I did not even see that!'],
          iQueen: ['Oh dear. Have another cookie.', 'I am sorry, love. It was just sitting there.', 'Don’t fret. Keep playing.'],
          youQueen: ['My goodness! Look at you!', 'Well! I taught you too well.', 'I am so proud. And a bit cross.'],
          iCheck: ['Check, my love.', 'Mind your king, dear. Check.', 'Check. Careful now.'],
          youCheck: ['Oh! You startled me.', 'Bothering an old woman’s king, are we?', 'Very good. I will just move him here.'],
          youCastle: ['Good. Keep your king warm.', 'That is what I always tell you.', 'Safe and snug.'],
          youPromote: ['All grown up! Wonderful.', 'The littlest one did it!', 'I could cry. A new queen.'],
          blunder: ['Are you tired, dear?', 'Oh, sweetheart. It happens.', 'Never mind. We learn.'],
          undo: ['Of course, try again.', 'I did not see a thing.', 'Grandmas always allow one more.'],
          hint: ['A little help never hurt.', 'Good. Ask when you need to.', 'Listen well, dear.'],
          iWin: ['Lovely game. Come back soon.', 'Next time it will be you. Take a cookie.', 'You played with heart. That matters.'],
          iLose: ['You won! I must tell the neighbours.', 'Wonderful! I knew you could.', 'My clever one. Well done.'],
          draw: ['A draw. Cookies for both of us.', 'Friends again, not that we stopped.', 'That is a fine place to finish.']
        },
        es: {
          hello: ['Venga, mi amor, juegue con su abuela.', 'Hice galletas. Haga usted la primera buena jugada.', 'Tómese su tiempo, que yo tengo mi tejido.'],
          think: ['Ahí vamos, mijo.', 'Me gusta esta piecita aquí.', 'Cómase una galleta mientras piensa.', 'Va muy bien, ¿sabe?', 'Ahora, ¿dónde dejé las gafas?'],
          iTake: ['Esta la guardo yo, mi amor.', 'Ay, ¿esa era suya?', 'La abuela todo lo ordena.'],
          youTake: ['¡Ay, tan inteligente!', 'Muy bien, mi amor.', '¡Ni la había visto!'],
          iQueen: ['Ay, Dios. Cómase otra galleta.', 'Qué pena, mi amor. Es que estaba ahí solita.', 'No se preocupe. Siga jugando.'],
          youQueen: ['¡Virgen santísima! ¡Mírelo!', '¡Vea! Le enseñé demasiado bien.', 'Qué orgullo. Y qué rabia, un poquito.'],
          iCheck: ['Jaque, mi amor.', 'Ojo con el rey, mijo. Jaque.', 'Jaque. Con cuidadito.'],
          youCheck: ['¡Ay! Me asustó.', '¿Molestando al rey de una pobre anciana?', 'Muy bien. Yo lo muevo para acá.'],
          youCastle: ['Eso. Abrigue bien a su rey.', 'Como yo siempre le digo.', 'Bien guardadito.'],
          youPromote: ['¡Ya creció! Qué maravilla.', '¡El más chiquito lo logró!', 'Casi lloro. Una dama nueva.'],
          blunder: ['¿Tiene sueño, mi amor?', 'Ay, mijo. Eso pasa.', 'No importa. Así se aprende.'],
          undo: ['Claro, vuelva a intentarlo.', 'Yo no vi nada.', 'Las abuelas siempre dejan una más.'],
          hint: ['Una ayudita nunca sobra.', 'Bien. Pregunte cuando lo necesite.', 'Ponga cuidado, mi amor.'],
          iWin: ['Linda partida. Vuelva pronto.', 'La próxima es suya. Lleve galletas.', 'Jugó con el corazón. Eso cuenta.'],
          iLose: ['¡Ganó! Tengo que contarles a las vecinas.', '¡Qué maravilla! Yo sabía.', 'Mi inteligencia bella. Muy bien.'],
          draw: ['Tablas. Galletas para los dos.', 'Seguimos queriéndonos igual.', 'Buen lugar para terminar.']
        }
      }
    }
  ];

  const byId = (id) => LIST.find((c) => c.id === id) || null;
  const last = new Map();                                   // never the same line twice in a row
  function line(id, lang, event) {
    const c = byId(id);
    const pool = c && ((c.lines[lang] || c.lines.en)[event]);
    if (!pool || !pool.length) return '';
    const key = id + lang + event;
    let i = Math.floor(Math.random() * pool.length);
    if (pool.length > 1 && i === last.get(key)) i = (i + 1) % pool.length;
    last.set(key, i);
    return pool[i];
  }

  const api = { list: LIST, byId, line };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Characters = api;
})(typeof self !== 'undefined' ? self : this);

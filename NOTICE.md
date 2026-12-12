# Third-party notices

## Stockfish

The file `offline_pwa/stockfish/stockfish-19-lite-single.js` and its `.wasm` are the **Stockfish 19** chess
engine compiled to WebAssembly by the **stockfish.js** project (Nathan Rugg, with Chess.com), distributed
unmodified from the npm package `stockfish@19.0.2`.

* Licence: GNU General Public License v3 (text in `offline_pwa/stockfish/Copying.txt` and `LICENSE`).
* Stockfish: Copyright (C) 2004-2026 The Stockfish developers (see the AUTHORS file of the Stockfish project).
* Corresponding source code of the engine binaries:
  * stockfish.js, tag v19.0.2: https://github.com/nmrugg/stockfish.js
  * Stockfish: https://github.com/official-stockfish/Stockfish
  * The npm package: https://www.npmjs.com/package/stockfish/v/19.0.2
* The engine files are used as published. No changes were made to them. If you want the exact source that
  produced these two files, build it from the stockfish.js tag above (`npm run build-single-lite`).

## Capacitor

Capacitor (MIT licence), https://capacitorjs.com. Used to run the web app inside an Android app.

## Piece artwork

The piece-set images in `offline_pwa/sprites/` were cut from reference sheets supplied by the project owner.
They are released together with the project under GPLv3 by the copyright holder named in README.md.

## Puzzles

The positions in `offline_pwa/puzzles-data.js` were picked from the Lichess puzzle database
(https://database.lichess.org), released under CC0.

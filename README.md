# AI Grandmaster Chess

An offline chess game for Android: play the computer at five levels or against opponent characters, take back moves, get hints and a live
coach, review finished games with engine analysis, keep an Elo rating and a game archive, export PGN. Two players on one phone, puzzles, famous games to step through and guess, and your own PGN files.
English and Spanish. No account, no ads, no analytics. The internet permission is used only by the optional "Play a friend" and Daily games modes.

The app is a single-page web app (`offline_pwa/`) wrapped for Android with Capacitor
(`google_play_capacitor_starter/`).

[Privacy policy](PRIVACY.md) · [Política de privacidad](PRIVACIDAD.md) · [User guide](USER_GUIDE.md) · [Guía de usuario](GUIA_DE_USUARIO.md)

## Licence

Copyright (C) 2026 CyberOrigen

This program is free software: you can redistribute it and/or modify it under the terms of the
**GNU General Public License, version 3** as published by the Free Software Foundation. It is distributed
WITHOUT ANY WARRANTY. The full text is in [LICENSE](LICENSE).

The app includes **Stockfish** (by the Stockfish developers, GPLv3) compiled to WebAssembly by the
stockfish.js project. See [NOTICE.md](NOTICE.md).

## Layout

| Path | What it is |
|---|---|
| `offline_pwa/` | The game: `chess.js` (rules), `engine.js` (own weak engine for levels 1-2 and fallback), `worker.js`, `app.js` (UI, Stockfish client, coach, review), `i18n.js`, `pieces.js` + `sprites/` (piece styles), `stockfish/` (engine) |
| `relay/` | The "Play a friend" relay server (Cloudflare Worker, plus a Node version for testing). See `relay/README.md`. |
| `google_play_capacitor_starter/` | Android project (Capacitor 8). `MainActivity.java` handles the back button. |

## Build

Needs Node 22, Android Studio (JBR / Java 17+) and the Android SDK.

```
cd google_play_capacitor_starter
npm install
npx cap sync android
cd android
./gradlew assembleRelease        # unsigned APK unless keystore.properties exists
./gradlew bundleRelease          # .aab for Google Play
```

To sign a release build, create `google_play_capacitor_starter/keystore.properties` (never commit it):

```
storeFile=C:/path/to/your.jks
storePassword=...
keyAlias=...
keyPassword=...
```

To try the web app in a browser: serve `offline_pwa/` with any static server
(for example `python -m http.server 8090`) and open it.

## How the engine is used

* Levels 3-5, hints, the live coach and the game review use Stockfish 19 (lite, single thread, running in a
  Web Worker on the device). Level 3 and 4 use Stockfish's strength limiter (about 1500 and 2000 Elo,
  approximate), level 5 plays at full strength.
* Levels 1-2 use the small engine in `engine.js`, which deliberately plays weakly.
* If Stockfish cannot start, the app falls back to `engine.js`.

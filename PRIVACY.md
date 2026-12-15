# Privacy Policy — AI Grandmaster Chess

*Last updated: 13 December 2026*

**Developer:** CyberOrigen  
**Contact:** aigmc@proton.me  
**App:** AI Grandmaster Chess (Android package `com.cyberorigen.grandmasterchess`)

## Summary

Playing the computer, the coach, hints and game review work entirely on your phone, with no internet. The optional **Play a friend** and **Daily games** modes use the internet to pass moves between you and one friend. Daily games are kept on the developer's server while they run (see below). The app has no account or sign-in, shows no ads, and does not sell data.

## What the app stores on your device

To work as a chess game, the app saves the following in its own private storage on your phone:

- your game in progress, so you can resume it;
- your finished games, with the moves, result, date and the analysis you ran;
- your rating and win, draw and loss counts;
- games you open from a file or paste into Famous games and choose to save (delete them with their Delete button);
- your settings (language, board theme, coach mode, and similar).

Except for what the online modes send (below), this data never leaves your device. Uninstalling the app, or using **Settings → Reset rating and delete all games**, deletes it.

**Backup.** If you use **Settings → Backup → Save a backup**, the app writes this data to a file in the place you choose. The file is not encrypted and the app does not send it anywhere; it is yours to keep, move or delete.

## Internet and permissions

- The app requests the **internet permission** only for the optional **Play a friend** and **Daily games** modes. The chess engine (Stockfish, open source under GPLv3) and the coach run on your device and never use the internet. The app makes no network connection unless you create or join one of these games.
- **What Play a friend sends.** When you create or join a game, the app connects to a small relay server run by the developer (hosted on Cloudflare). The app sends a random 6-letter game code, a random identifier made for that game, and your moves, clock times, draw offers and resignations. The relay forwards your moves, clock times, draw offers and resignations to your friend and does not store them. So that a dropped connection can get back into the game, it keeps only the random game identifiers and the time a player disconnected, under the game code, and deletes them about 10 minutes after both players have left. Like any internet server, the relay and its hosting provider can see your device's IP address while you are connected, and the hosting provider may keep standard short-term operational logs. There is no chat and no account. Online games are not added to your rating.
- **Daily games** (a move every 1, 3 or 7 days). Because you and your friend are not connected at the same time, the server **stores** the game: the game code, both random game identifiers, both display names, small pictures and random player identifiers, the moves, the time of the move deadline, draw offers and the result. It deletes a game about 30 days after it ends, or after 14 days if nobody joins. To have a game removed sooner, write to the contact address with the game code.
- **Alerts (off unless you turn them on).** For a daily game you can ask to be told when it is your turn, a friend joins, a draw is offered, under 6 hours remain to move or the game ends. The app then contacts the server about every 30 minutes, also when it is closed, and shows a notification on your phone. This needs the **notifications**, **network state** and **run at startup** permissions. No push service or third-party notification provider is used. Untick the box, or finish the game, to stop it. The optional daily puzzle reminder is set on your phone only and sends nothing anywhere.
- **Player profile.** You can choose a display name and a small picture. They are stored only on your phone. In an online game, your display name, a 64 px copy of your picture and a random player identifier (made on your phone, not linked to you) are sent to your friend through the relay (which stores them only for Daily games, as described above). Your friend's app may keep your display name and identifier on their phone (for example in their game history and, if they block you, in their block list). You can change or remove your name and picture at any time in Settings, and you can hide other players' pictures.
- **Blocking and reporting.** In an online game, tap the other player's name to block them or report them. Blocking is stored only on your phone and stops future games with that player. Reporting also opens an email draft to the developer with the player's display name, random identifier and the date; nothing is sent until you send the email, and you can add a description. The developer uses reports only to review the complaint. Please do not use offensive names or pictures.
- The app requests the **vibrate** permission only to give a short haptic tap when a move is made. You can turn this off in Settings.
- The app does not use your location, microphone or contacts. It reads a photo or a file only when you pick one, take one or share one into the app yourself (a profile picture, a game to import, or a picture of a board). **Take a photo** opens your phone’s camera app; the picture is read on your phone, is not sent anywhere, and the app deletes its copy after reading it.
- **Invite links.** A message for a friend may contain a link to the relay server with the game code. If the link is opened in a browser instead of the app, the server shows a page with that code; nothing is stored.

## Advertising, analytics and third parties

The app contains no ads, no analytics, no crash reporting and no third-party tracking code. No data is shared with any third party.

## Sharing a game (optional)

If you choose **Share**, **Share as file**, **Share picture** or **Copy PGN**, the text, file or picture of that game or position is handed to the app you pick (for example a messaging app) or copied to your clipboard. Only you decide whether to do this and where it goes. This is governed by the app you share to. Anything another app shares into this app is read on your phone only.

## Club membership cards (optional)

A chess club can give you a member card inside the app. If you choose to join a club, the app sends the club your name, your FIDE ID (optional) and a statement that you are 18 or older or have a parent's or guardian's permission. This is sealed on your phone so that only the club can read it; our relay server only passes the sealed message along and cannot read it. Your card and its keys are stored on your phone. The club can cancel a card, and you can remove it at any time. When an organizer scans your code, the scanner checks it on the organizer's own phone. The relay keeps sealed messages for at most 30 days. The app contacts the server for this only when you join a club or open the card list. If the club charges a fee, the app shows the club's payment link or instructions and a short reference code, which is sent to the club with your request. The payment link opens in your browser and the payment happens outside this app; we do not process payments and never see payment details.
To enter a tournament, the app sends the club a sealed entry request with your member number and a reference code; the club replies with a sealed entry pass that is stored on your phone.
Nothing is sold or used for advertising.

## Children

The app is a general-audience chess game. It does not ask anyone, including children, for personal information, except the optional club card described above, which asks for a statement that you are 18 or older or have a parent's or guardian's permission; online play sends only what is described above.

## Your rights

You control all data stored on your phone and can delete it at any time as described above. The only data on our side is what a Daily game needs; it is not linked to your real identity and is deleted as described. You can ask for a game to be deleted sooner by sending its code to the contact address.

## Changes to this policy

If the app ever changes in a way that affects privacy (for example, adding online features), this policy will be updated first and the change will be described in the release notes.

## Contact

Questions about this policy: aigmc@proton.me

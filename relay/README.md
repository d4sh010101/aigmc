# Grandmaster Chess relay

A tiny relay for the "Play a friend" mode. It only passes messages between the two players in a room.
It has no accounts, no database and no logging of moves. A room is two WebSocket connections that share a
6-character code.

* `worker.js` - Cloudflare Worker + Durable Object (the production relay). Deploy with `wrangler deploy`.
* `relay-node.js` - the same protocol on plain Node.js (`npm install ws && node relay-node.js`), for local testing or self-hosting.
* `protocol.md` - the messages.

## Deploy on Cloudflare (free tier is enough)

1. Create a free Cloudflare account.
2. `npm install -g wrangler` then `wrangler login`.
3. In this folder: `wrangler deploy`. It prints a URL such as `https://grandmaster-relay.<you>.workers.dev`.
4. In the app set `RELAY_URL` in `offline_pwa/app.js` to `wss://grandmaster-relay.<you>.workers.dev`, rebuild.

## Protocol

Client -> server, first message after connecting:
`{"t":"join","room":"ABC234","id":"<16 hex chars, chosen by the client>","create":true|false}`

Server -> client: `{"t":"joined","slot":0|1,"peer":true|false}`, `{"t":"peer","on":true|false}`,
`{"t":"err","e":"noroom"|"exists"|"full"|"bad"|"rate"}`, `{"t":"pong"}`.

Every other message (max 4 KB, 20 per second) is forwarded unchanged to the other player. The server does not
read or store it. `{"t":"ping"}` is answered with `{"t":"pong"}` and is used as a keep-alive.
A player who disconnects keeps their place for 10 minutes and can rejoin with the same `id`.

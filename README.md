# Rocket Launch Countdown

Live countdowns and schedules for rocket launches from Florida's Space Coast (Cape Canaveral / Kennedy Space Center).

## Development

Requires Node.js >= 18.

```bash
npm install

# Terminal 1 — start the cache server (port 3001)
npm run server

# Terminal 2 — start the frontend dev server
npm run dev
```

Open the URL printed by Vite (default `http://localhost:5173`).

In development, Vite proxies `/api` requests to the cache server so the frontend and backend can be on different ports without CORS issues.

## Production

The frontend is built to `dist/` and served by the same Node.js process that handles the API cache.

```bash
npm install
npm run build
npm start
```

The server listens on the `PORT` environment variable (defaults to 3001) and serves both the static frontend and the API cache on a single port.

### Deploy on Render

| Setting | Value |
|---|---|
| Runtime | Node |
| Build Command | `npm install && npm run build` |
| Start Command | `npm start` |

## Architecture

```
┌──────────────┐   /api/*   ┌──────────────┐   LL API   ┌──────────────────────┐
│    Browser   │ ──────────→ │  Node Server  │ ──────────→ │  ll.thespacedevs.com  │
│  (React SPA) │ ←────────── │  (cache +     │ ←────────── │  (rate-limited)       │
└──────────────┘    static   │   static)     │   cached    └──────────────────────┘
                             └──────────────┘
```

The server caches API responses for 20 minutes. If the upstream API is unreachable, stale cached data is served as a fallback.

## Data Source

Launch data from [The Space Devs Launch Library 2](https://thespacedevs.com/llapi) (v2.3.0). The app filters to Florida-area launches (Cape Canaveral SFS and Kennedy Space Center).

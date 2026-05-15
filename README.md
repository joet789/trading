# Trading Simulator

A mobile-first, **tick-level market replay simulator** for stocks & options, with
a built-in trading community. Practice on real, replayed market sessions —
including pre-market, after-hours, and overnight — placing simulated orders that
fill against historical liquidity.

See **[PLAN.md](./PLAN.md)** for the full product, engineering, and go-to-market plan.

## Monorepo layout

```
apps/
  web/        React + Vite        — desktop trading UI
  mobile/     React Native (Expo) — iOS + Android
  api/        NestJS              — REST + WebSocket gateway
services/
  replay/     Replay & matching engine — order-book reconstruction
  ingest/     Offline market-data ingestion (DBN -> Parquet)
packages/
  shared/     Domain types & zod schemas (used everywhere)
  sim-core/   Pure position / P&L / portfolio logic
  ui/         Shared design-system primitives
infra/        Local dev services (Postgres, Redis)
```

## Getting started

Prerequisites: Node 24+, pnpm 10+, Docker (for local Postgres/Redis).

```bash
pnpm install                                   # install all workspaces
cp .env.example .env                            # configure environment
docker compose -f infra/docker-compose.yml up -d  # start Postgres + Redis

pnpm typecheck     # type-check every package
pnpm test          # run unit tests
pnpm build         # build every package
pnpm dev           # run all apps in dev mode
```

Run a single workspace, e.g. the API:

```bash
pnpm --filter @trading/api dev
```

## Try the replay slice

An interactive vertical slice is working today — a replayed session you can
trade against in the browser. In two terminals:

```bash
pnpm --filter @trading/replay dev   # WebSocket replay engine on :4001
pnpm --filter @trading/web dev      # trading UI on :5173
```

Open `http://localhost:5173`. You get a live DOM ladder, a time & sales tape,
and a paper account. Use the speed controls (up to 100× turbo), click a price
in the ladder to place a limit order, or use the Buy/Sell buttons for market
orders. Orders fill against the replayed order book with live P&L.

The session runs on deterministic **synthetic** data for now — real historical
data is Phase 1, gated on the data-licensing question (PLAN.md §8).

## Status

Phase 0–1 spike. Working: order-book reconstruction, a simulated matching
engine, a WebSocket-streamed replay session, and a browser trading terminal —
all on synthetic data. `sim-core` (P&L) and `replay` (book, matching) are
unit-tested. Next: wire ingested historical data into the engine (PLAN.md §5).

> ⚠️ **Gating item:** confirm the market-data vendor's replay-redistribution
> license before ingesting any data — see PLAN.md §8.

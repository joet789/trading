# Trading Simulator Platform — Master Plan

> A modern, mobile-first **tick-level market replay simulator** for stocks & options,
> with a built-in trading community. Think *Webull UX × ThinkorSwim OnDemand depth ×
> a social network for traders.*
>
> Document owner: Founder. Acting roles: **CTO** (Part I) and **CMO** (Part II).
> Last updated: 2026-05-15.

---

## 0. Executive Summary

**What we're building.** A web + mobile app where traders practice on *real, replayed
market sessions* — every trade print and Level-2 order-book change reconstructed
tick-by-tick, including pre-market, after-hours, and overnight sessions. Users place
simulated orders that fill against historical liquidity, study charts with pro
indicators, read news/financials, and discuss with other traders.

**Why it can win.** Existing replay tools are either dated desktop software
(NinjaTrader, DAS), broker-locked (ThinkorSwim OnDemand), or thin (TradingView bar
replay). None combine *modern mobile-first UX + tick-level realism + a real community*.
That intersection is the wedge.

**Constraints shaping every decision.** Solo / bootstrapped founder. Pure simulation
(no real money, minimal regulatory burden). Licensed **historical** data only — bought
once, owned forever — so data cost is bounded, not a monthly treadmill.

**The plan in one line.** Ship a stocks-only replay-and-trade demo in ~3 months, a
community-enabled public beta in ~6 months, options + monetization by ~9 months;
grow through trading-education content and creator partnerships; convert with a
freemium → $29/mo Pro model.

---

# PART I — CTO PLAN

## 1. Product Architecture

### 1.1 Monorepo layout

```
trading/
├── apps/
│   ├── web/          React + TypeScript + Vite        (the desktop trading UI)
│   ├── mobile/       React Native (Expo)              (iOS + Android)
│   └── api/          NestJS                           (REST + WebSocket gateway)
├── services/
│   ├── replay/       Replay & matching engine         (TS first → Go hot path)
│   └── ingest/       Data ingestion / normalization   (offline batch jobs)
├── packages/
│   ├── shared/       Types, DTOs, validation (zod)    (used everywhere)
│   ├── sim-core/     Order/position/P&L logic         (pure, testable)
│   └── ui/           Shared design system components
└── infra/            IaC, Docker, CI config
```

Tooling: **pnpm workspaces + Turborepo** (caching, one install), strict TypeScript,
ESLint/Prettier, Vitest + Playwright, GitHub Actions CI.

### 1.2 System diagram

```
        Web (React)        Mobile (React Native)
             └────────┬────────┘
            WebSocket + REST (JWT auth)
                      │
              ┌───────┴────────┐
              │  NestJS API    │  auth · portfolios · community · news · watchlists
              └──┬────────┬────┘
                 │        │
        ┌────────┴──┐  ┌──┴──────────────┐
        │ Postgres  │  │  Replay Engine  │  book reconstruction · tick streaming
        │  + Redis  │  │  + Matching     │  clock control (turbo) · per-user sim
        └───────────┘  └──┬──────────────┘
                          │
                 ┌────────┴──────────┐
                 │ R2: DBN/Parquet   │  curated historical tick + L2 library
                 │ queried via DuckDB│
                 └───────────────────┘
```

### 1.3 Tech decisions & rationale

| Layer | Choice | Why this, for a solo bootstrapper |
|---|---|---|
| Web | React + TS + Vite | Largest charting ecosystem; fast iteration |
| Mobile | React Native (Expo) | ~70% logic shared with web; one language end-to-end |
| Charts | **TradingView Charting Library** (free on application) | Only realistic path to ToS-grade indicators + drawing without building it. Web embeds directly; mobile via WebView |
| API | NestJS | Structured, native WebSocket support, same language as UI |
| Replay/matching | Standalone service — TS now, **Go** for hot path later | CPU-hot; isolate so it can be optimized/ported without touching the app |
| Realtime | WebSockets + Redis pub/sub | Streams replay events, order book, chat |
| RDBMS | Postgres | Users, portfolios, orders, community |
| Tick store | **Parquet/DBN on Cloudflare R2**, queried with **DuckDB** | R2 = zero egress fees; DuckDB reads Parquet directly — no DB server to operate |
| Hosting | Fly.io (or Hetzner VPS) | Cheap, scales far enough for early stage |
| Auth | Lucia / Auth.js + JWT | Self-hosted, no per-MAU billing |

**Single language (TypeScript) everywhere** except the optional Go engine — deliberate,
to keep a one-person team productive.

## 2. The Core Engineering Problem — Market Replay

This is the product. Everything else is a CRUD app around it.

### 2.1 Data strategy

- **Vendor: Databento.** Historical **MBO (market-by-order)** data in DBN format.
  MBO lets us reconstruct the *full* L2/L3 book and every trade print — exactly what
  tick replay, time & sales, and the DOM need.
- **Pay-as-you-go, owned once downloaded.** We license a *curated library* — a few
  hundred symbol-days of liquid names (SPY, QQQ, AAPL, TSLA, NVDA, AMD, …) across a
  spread of session types (trend days, choppy days, news days, halts). Download once,
  store on R2, replay forever. **Bounded cost, not a subscription treadmill.**
- ⚠️ **GATING LEGAL ITEM:** confirm Databento's license permits *replaying their data
  to end users in a commercial app*. Internal use is fine; replay-as-redistribution is
  a gray area. **Resolve before Phase 1 — see Risks.**

### 2.2 Ingestion pipeline (`services/ingest`)

Offline batch job: pull DBN → validate → normalize → write **Parquet partitioned by
`symbol/date/session`** to R2. Build a metadata catalog (Postgres table) of available
symbol-days with tags (volatility, gap, news, halt) so users and marketing can browse
"scenarios."

### 2.3 Replay engine (`services/replay`)

The crown jewel. Responsibilities:

1. **Book reconstruction** — fold MBO events into a live L2/L3 order book state.
2. **Seekable event stream** — index events so the engine can *jump to any timestamp*
   and rebuild book state without replaying from open.
3. **Controllable clock** — pause · step · 1× · 2× · 5× · 30× · **100× (Turbo)** ·
   jump-to-time. Clock is server-authoritative; clients render what they receive.
4. **Session awareness** — pre-market (04:00), regular, after-hours (20:00), overnight.
5. **Per-user isolation** — each user runs their own session instance; deterministic
   so a session is reproducible/shareable.

Start in TypeScript (Node worker threads) to ship fast. If profiling shows the book
fold is the bottleneck, port that one function to Go — the service boundary makes this
a contained change.

### 2.4 Simulated matching engine (`packages/sim-core` + replay service)

User orders fill against *historical* liquidity at the current replay timestamp:

- Order types: market, limit, stop, stop-limit, trailing, bracket, OCO.
- Realistic fills: model **queue position** at a price level, **partial fills**,
  **slippage**, and the spread. A limit order only fills when the historical tape
  trades through (or to) its price *and* enough volume clears the queue ahead of it.
- Tracks positions, average price, realized/unrealized P&L, buying power, day-trade
  count, simulated margin.

This is what separates a *toy* ("fill at last price") from a *trainer*.

## 3. Feature Engineering Breakdown

| Domain | Scope |
|---|---|
| **Charting** | TradingView library; indicators (MA/EMA/VWAP/RSI/MACD/BB…), drawing tools, multi-timeframe, **chart trading** (drag orders on the chart) |
| **Order book / DOM** | Live L2 ladder, click-to-trade, depth visualization |
| **Time & Sales** | Real tick-by-tick print tape with size/exchange coloring |
| **Trading** | Order tickets, positions blotter, P&L, multiple paper accounts, replay-aware order management |
| **Options** *(Phase 5)* | Chains, Greeks (Black-Scholes computed), payoff diagrams, options paper trading. Snapshot pricing first — full OPRA tick replay deferred (data volume) |
| **News & financials** | Aggregated: SEC EDGAR filings + RSS + free fundamentals API (FMP free tier). Background fetch + cache |
| **Community** | Profiles, real-time chat/forums, shared watchlists, social feed, **leaderboards**, shareable replay sessions, moderation tooling |
| **Replay UX** | Scenario browser, clock controls, turbo, bookmark/share a moment |

## 4. Security, Quality, Ops

- **Security:** JWT with refresh rotation, argon2 password hashing, rate limiting,
  input validation (zod) at every boundary, OWASP review before public beta, secrets
  in env/secret manager, dependency scanning in CI.
- **Pure simulation = light regulatory load** — but the UI must *never* be mistakable
  for real trading. Persistent "SIMULATED / PAPER" labeling; clear ToS; no investment
  advice. Community content needs a moderation + reporting system from day one of
  Phase 4.
- **Testing:** unit (Vitest) on `sim-core` and the matching engine — these are
  correctness-critical and must have high coverage; E2E (Playwright) on key flows;
  golden-file tests for book reconstruction against known sessions.
- **Observability:** structured logging, Sentry (errors), basic metrics dashboard,
  uptime monitoring before beta.
- **CI/CD:** GitHub Actions — lint, typecheck, test, build on every PR; deploy on
  merge to `main` (Fly.io). Preview deploys for branches once it pays off.

## 5. Engineering Roadmap

| Phase | Weeks | Deliverable / milestone |
|---|---|---|
| **0 — Foundation** | 2–3 | Monorepo, CI, auth, Postgres schema, R2 bucket. **Resolve Databento license.** |
| **1 — Data + Replay core** | 4–6 | Ingest curated symbol-days; book reconstruction; WebSocket tick streaming with clock control. *Milestone: watch a real session replay with a working order book.* |
| **2 — Trading + Charts** | 4–6 | Matching engine; order entry; positions/P&L; TradingView charts + indicators + chart trading; time & sales; DOM; turbo. *Milestone: paper-trade a replayed session end-to-end.* |
| **3 — Mobile** | 3–4 | React Native app reusing shared packages; charts via WebView. |
| **4 — Community** | 4–6 | Profiles, chat/forums, watchlists, leaderboards, social feed, moderation. |
| **5 — Options** | 4–6 | Chains, Greeks, payoff diagrams, options paper trading. |
| **6 — News/fundamentals + polish** | 3–4 | EDGAR/RSS/fundamentals; financials viewer; hardening. |

**Total ~6–9 months** to a rich product. **Internal demo at end of Phase 2 (~3 months).**
Phases gate marketing milestones (see Part II §6).

## 6. Build vs. Buy

| Need | Decision |
|---|---|
| Charting | **Buy** (TradingView library, free) — never build |
| Replay/matching engine | **Build** — this *is* the product, no vendor does it our way |
| Auth | **Build-light** (Lucia/Auth.js) — avoid per-MAU SaaS pricing |
| News/fundamentals | **Aggregate free sources** — per user's choice |
| Chat/community | **Build on Postgres + WebSockets** — off-the-shelf chat SaaS gets expensive and won't integrate with replay sharing |
| Email/notifications | **Buy** (Resend / Postmark) — cheap, not worth building |

## 7. Team & Hiring Plan

- **Now (0–6 mo):** solo founder-engineer + Claude Code as force multiplier.
- **First hire (~beta, if funded/revenue allows):** a **full-stack engineer** to own
  community + mobile while founder stays on the replay engine.
- **Second hire:** a **community/content manager** (overlaps CMO needs) — the
  community is both product and growth engine.
- **Contract, not hire:** brand/visual design (one-off), legal review of data license
  & ToS (essential, one-off).

## 8. Engineering Risks

| Risk | Severity | Mitigation |
|---|---|---|
| Databento replay-redistribution license unclear | **High / gating** | Resolve in Phase 0 before any data spend. Fallbacks: negotiate a redistribution rider; or a vendor whose terms allow it; or synthetic-data mode for the free tier |
| Replay engine performance under load | High | Isolated service; profile early; Go port path reserved |
| Options (OPRA) data volume & cost | Medium | Snapshots + computed Greeks first; defer tick replay |
| Solo-founder scope creep | High | Strict phase gates; every phase ends in something shippable |
| Mobile chart performance in WebView | Medium | Prototype in Phase 3; native fallback (`react-native-wagmi-charts`) if needed |
| Community moderation burden | Medium | Reporting + moderation tooling shipped *with* community, not after |

---

# PART II — CMO PLAN

## 9. Market & Competitive Landscape

**Category:** trading-education / market-replay simulators.

| Competitor | What it is | Gap we exploit |
|---|---|---|
| **ThinkorSwim OnDemand** | Replay built into TD/Schwab platform | Broker-locked; dated UX; no community; desktop-first |
| **NinjaTrader Market Replay** | Replay in a desktop futures platform | Steep learning curve; desktop-only; not social |
| **TradingSim.com** | Pure web replay sim (~$48/mo) | No options; weak mobile; minimal community |
| **Webull / Moomoo paper trading** | Free paper trading, great UX | *Live* paper only — **no replay**; can't practice a specific past day |
| **TradingView bar replay** | Replay inside TradingView charts | Bar-level only — no tick/L2, no real order book, no fills realism |
| **Investopedia Simulator** | Free educational sim | Toy-grade fills; no replay; no depth |

**The white space:** *modern, mobile-first, tick-level replay + realistic fills +
options + a real trading community, in one app.* No incumbent holds all of it.

## 10. Target Audience

| Persona | Description | Why they pay |
|---|---|---|
| **The Aspiring Day Trader** *(primary)* | Learning to trade, terrified of blowing real money | Safe, realistic practice; replay specific famous market days |
| **The Practicing Trader** | Has an account; wants reps without risk | Drill setups; rehearse before the open; test new strategies |
| **The Trading Educator** *(force multiplier)* | YouTubers, course sellers, Discord/prop coaches | A sim to assign to students; their reach = our distribution |
| **The Prop-Firm Candidate** | Practicing for an evaluation challenge | Realistic conditions to pass funded-account tests |

Beachhead: **the aspiring day trader**, reached largely *through educators*.

## 11. Positioning & Brand

**Positioning statement:**
> *For aspiring and active traders who want to get good without risking real capital,
> [Product] is a market-replay simulator that lets you trade real historical sessions
> tick-by-tick — with the depth of professional tools and a community to learn with.
> Unlike live paper trading, you can rewind and re-trade any day in market history.*

**Core value props:**
1. **"Re-trade history."** — practice on real past sessions, not random sims.
2. **"Pro depth, no risk."** — real order book, time & sales, options Greeks.
3. **"Learn with others."** — community, shared sessions, leaderboards.

**Name candidates** (check trademark + .com): *ReplayTrade · TapeDeck · Rewind Markets ·
DryRun · Backtrade · MarketReplay · Practiq.* Recommend a short, brandable, non-generic
mark. Visual identity: clean, confident, "pro tool that isn't intimidating" — closer
to Webull/Linear than to a cluttered Bloomberg terminal.

## 12. Monetization

**Freemium SaaS.** Simulation is the product; the community is the retention moat.

| Tier | Price | Includes |
|---|---|---|
| **Free** | $0 | 3 replay sessions/day · ~10 symbols · basic indicators · community read + post · leaderboards |
| **Pro** | **$29/mo** ($249/yr) | Unlimited replay · full symbol library · all indicators & drawing tools · options · multi-account · shareable sessions · priority data |
| **Elite / Educator** | **$79/mo** (or per-seat team) | Everything in Pro · student/cohort dashboards · custom scenario assignment · class leaderboards · early features |

Rationale: undercut TradingSim's ~$48/mo; anchor on a clean $29 mass-market price.
Educator tier turns our highest-leverage users into paying distributors. **No ads in
paid tiers**; a free tier kept genuinely useful as the top of the funnel.

Later options: prop-firm-style paid "evaluation challenges" (gamified, viral),
affiliate revenue, white-label sim for course sellers.

## 13. Go-To-Market Strategy

The trading-education audience lives on **YouTube, Reddit, Discord, and TikTok**.
GTM is content + creators, not paid ads (bootstrapped).

**Acquisition channels, ranked:**
1. **Creator partnerships (highest leverage).** Give educators free Elite accounts +
   an affiliate cut. They demo replay practice to their audiences. The Educator tier
   *is* the GTM.
2. **SEO / content.** Own keywords: "how to practice day trading," "market replay,"
   "thinkorswim ondemand alternative," "paper trading with replay." Publish session
   breakdowns of famous market days.
3. **Community-led / Reddit & Discord.** Authentic presence in r/Daytrading, r/options,
   r/stocks; our own Discord as a pre-launch community.
4. **Short-form video (FinTok / YouTube Shorts).** Clip dramatic replayed sessions
   ("trade the 2020 crash open"). The product is inherently visual.
5. **Product Hunt + Hacker News** launch for the initial spike.
6. **Built-in viral loop:** shareable replay sessions ("here's how I traded this day")
   and public leaderboards pull non-users in.

## 14. Launch Plan (aligned to engineering phases)

| Stage | Eng gate | Marketing motion |
|---|---|---|
| **Stealth / waitlist** | Phase 0–1 | Landing page + waitlist; build Discord; tease replay clips; line up 3–5 educator partners |
| **Private beta** | end of Phase 2 | Invite waitlist + educators' students; gather testimonials & session clips; iterate on fills realism |
| **Public beta** | end of Phase 4 (community live) | Product Hunt + HN launch; creator videos go live; SEO content cadence begins; free tier open |
| **Monetization GA** | end of Phase 5 (options live) | Turn on Pro/Elite paywall; launch affiliate program; first evaluation-challenge event |

## 15. Growth Metrics & Funnel

- **Acquisition:** signups, channel attribution, CAC.
- **Activation:** % who complete their **first full replay session** (the aha moment) —
  the single most important early metric.
- **Retention:** D7 / D30; weekly active replayers; community posts per WAU.
- **Revenue:** free→Pro conversion (target 3–5%), MRR, churn, LTV:CAC (target ≥3:1).
- **Virality:** shared sessions per user, signups from share links / leaderboards.

Instrument the funnel (PostHog — generous free tier) from day one of beta.

## 16. Marketing Budget (bootstrapped, first 12 months)

| Item | Annual | Notes |
|---|---|---|
| Domain + landing + email tools | ~$300 | Resend, domain, simple site |
| Brand/logo design (contract) | ~$500–1,500 | One-off |
| Creator partnerships | ~$0 cash | Paid in free Elite accounts + affiliate % |
| Content/SEO production | Founder time | Highest-ROI channel for us |
| Paid ads | ~$0 early | Defer until conversion is proven; then small test budgets |
| Analytics (PostHog) | $0 | Free tier |
| **Total cash** | **~$1k–2k** | Growth is creators + content + community, not ad spend |

## 17. Marketing Risks

| Risk | Mitigation |
|---|---|
| Niche perceived as crowded | Lead with the unmissable wedge — *tick-level replay + community + mobile*; don't market as "another sim" |
| Educators are gatekeepers & fickle | Sign multiple; make Educator tier genuinely valuable (student dashboards); affiliate $ aligns incentives |
| Compliance optics — looks like real trading | Relentless "SIMULATED" labeling; market as *education/practice*, never as a brokerage; clear ToS |
| Free tier cannibalizes Pro | Tune limits on data/empirical conversion; keep the wedge features (options, unlimited replay) paid |
| Long build before revenue | Waitlist + Discord keep an audience warm; beta testimonials de-risk the GA launch |

---

## 18. Immediate Next Steps (first 30 days)

1. **Resolve the Databento replay-license question** — email/legal. *Nothing else
   matters until this is answered.* (CTO)
2. Apply for the **TradingView Charting Library** license. (CTO)
3. Scaffold the **monorepo** (pnpm + Turborepo) with empty `web / mobile / api /
   replay / ingest / shared` packages + CI. (CTO)
4. **Spike Phase 1**: ingest one symbol-day, reconstruct the order book, prove the
   replay concept. (CTO)
5. Lock a **product name**, secure the domain, stand up a **waitlist landing page**
   and a **Discord**. (CMO)
6. Draft outreach to **3–5 trading educators** for beta partnership. (CMO)

---

*This is a living document. Phase gates are the contract between engineering and
marketing — each phase ends in something both shippable and promotable.*

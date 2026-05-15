/**
 * Replay WebSocket server.
 *
 * Each client connection gets its own `ReplaySession`. The server advances it
 * on a fixed real-time interval and streams `ServerEvent` envelopes; inbound
 * `ClientCommand` messages adjust speed and place/cancel orders.
 *
 * Phase 1 follow-up: swap the synthetic session for ingested historical data
 * and move this gateway behind the API's auth (PLAN.md §2.3, §5).
 */
import { WebSocketServer } from 'ws';
import { ClientCommand, type ServerEvent } from '@trading/shared';
import { ReplaySession } from './session.js';

const PORT = Number(process.env.REPLAY_PORT ?? 4001);
/** Real-time cadence of the replay loop. Sim time advances by this × speed. */
const TICK_MS = 250;

const wss = new WebSocketServer({ port: PORT });

wss.on('connection', (socket) => {
  const session = new ReplaySession();

  const send = (event: ServerEvent): void => {
    if (socket.readyState === socket.OPEN) {
      socket.send(JSON.stringify(event));
    }
  };

  send({ type: 'session', session: session.describe() });

  const timer = setInterval(() => {
    const result = session.advanceByWall(TICK_MS);
    send({ type: 'book', book: result.book });
    for (const print of result.prints) send({ type: 'print', print });
    for (const fill of result.fills) send({ type: 'fill', fill });
    send({ type: 'account', account: result.account, orders: result.orders });
    if (result.ended) {
      send({ type: 'session', session: session.describe() });
      clearInterval(timer);
    }
  }, TICK_MS);

  socket.on('message', (raw) => {
    let json: unknown;
    try {
      json = JSON.parse(raw.toString());
    } catch {
      return;
    }
    const parsed = ClientCommand.safeParse(json);
    if (!parsed.success) return;

    const command = parsed.data;
    switch (command.type) {
      case 'speed':
        session.setSpeed(command.speed);
        send({ type: 'session', session: session.describe() });
        break;
      case 'order':
        session.placeOrder(
          command.side,
          command.orderType,
          command.quantity,
          command.limitPrice,
        );
        break;
      case 'cancel':
        session.cancelOrder(command.orderId);
        break;
    }
  });

  socket.on('close', () => clearInterval(timer));
});

console.log(`[replay] WebSocket server listening on ws://localhost:${PORT}`);

/**
 * useReplay — connects to the replay WebSocket and exposes live session state
 * plus the actions the trading UI needs (set speed, place / cancel orders).
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ServerEvent,
  type ClientCommand,
  type ReplaySpeed,
  type Side,
  type WireAccount,
  type WireBook,
  type WireFill,
  type WireOrder,
  type WirePrint,
  type WireSession,
} from '@trading/shared';

const WS_URL =
  (import.meta.env.VITE_REPLAY_WS as string | undefined) ?? 'ws://localhost:4001';
const TAPE_LIMIT = 50;

export type ConnectionStatus = 'connecting' | 'open' | 'closed';

export interface ReplayState {
  status: ConnectionStatus;
  session: WireSession | null;
  book: WireBook | null;
  tape: WirePrint[];
  fills: WireFill[];
  account: WireAccount | null;
  orders: WireOrder[];
}

export interface ReplayApi extends ReplayState {
  setSpeed: (speed: ReplaySpeed) => void;
  placeOrder: (
    side: Side,
    orderType: 'market' | 'limit',
    quantity: number,
    limitPrice?: number,
  ) => void;
  cancelOrder: (orderId: string) => void;
}

const INITIAL: ReplayState = {
  status: 'connecting',
  session: null,
  book: null,
  tape: [],
  fills: [],
  account: null,
  orders: [],
};

function reduce(state: ReplayState, event: ServerEvent): ReplayState {
  switch (event.type) {
    case 'book':
      return { ...state, book: event.book };
    case 'print':
      return { ...state, tape: [event.print, ...state.tape].slice(0, TAPE_LIMIT) };
    case 'fill':
      return { ...state, fills: [event.fill, ...state.fills].slice(0, TAPE_LIMIT) };
    case 'account':
      return { ...state, account: event.account, orders: event.orders };
    case 'session':
      return { ...state, session: event.session };
  }
}

export function useReplay(): ReplayApi {
  const [state, setState] = useState<ReplayState>(INITIAL);
  const socketRef = useRef<WebSocket | null>(null);

  useEffect(() => {
    const socket = new WebSocket(WS_URL);
    socketRef.current = socket;

    socket.onopen = () => setState((s) => ({ ...s, status: 'open' }));
    socket.onclose = () => setState((s) => ({ ...s, status: 'closed' }));
    socket.onmessage = (message) => {
      let json: unknown;
      try {
        json = JSON.parse(message.data as string);
      } catch {
        return;
      }
      const parsed = ServerEvent.safeParse(json);
      if (parsed.success) setState((s) => reduce(s, parsed.data));
    };

    return () => socket.close();
  }, []);

  const send = useCallback((command: ClientCommand): void => {
    const socket = socketRef.current;
    if (socket !== null && socket.readyState === WebSocket.OPEN) {
      socket.send(JSON.stringify(command));
    }
  }, []);

  const setSpeed = useCallback(
    (speed: ReplaySpeed) => send({ type: 'speed', speed }),
    [send],
  );

  const placeOrder = useCallback(
    (
      side: Side,
      orderType: 'market' | 'limit',
      quantity: number,
      limitPrice?: number,
    ) => send({ type: 'order', side, orderType, quantity, limitPrice }),
    [send],
  );

  const cancelOrder = useCallback(
    (orderId: string) => send({ type: 'cancel', orderId }),
    [send],
  );

  return { ...state, setSpeed, placeOrder, cancelOrder };
}

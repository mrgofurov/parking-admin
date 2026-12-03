import React, { createContext, useContext, useEffect, useState, useRef } from 'react';
import { ParkingSession, Barrier } from '../types';

export interface LiveNotification {
  id: string;
  type: 'ENTRY' | 'EXIT' | 'PAYMENT' | 'BARRIER';
  title: string;
  message: string;
  timestamp: Date;
}

export const TOAST_TTL_MS = 5000;

interface WebSocketContextType {
  isConnected: boolean;
  lastEvent: any;
  // history for the bell menu (kept until dismissed there)
  notifications: LiveNotification[];
  dismissNotification: (id: string) => void;
  clearNotifications: () => void;
  // pop-up toasts: auto-hide after TOAST_TTL_MS, one X closes them all
  toasts: LiveNotification[];
  dismissAllToasts: () => void;
}

const WebSocketContext = createContext<WebSocketContextType | undefined>(undefined);

export const WebSocketProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isConnected, setIsConnected] = useState(false);
  const [lastEvent, setLastEvent] = useState<any>(null);
  const [notifications, setNotifications] = useState<LiveNotification[]>([]);
  const [toasts, setToasts] = useState<LiveNotification[]>([]);
  const toastTimers = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  const showToast = (n: LiveNotification) => {
    setToasts((prev) => [n, ...prev].slice(0, 3));
    const timer = setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== n.id));
      toastTimers.current.delete(n.id);
    }, TOAST_TTL_MS);
    toastTimers.current.set(n.id, timer);
  };

  const dismissAllToasts = () => {
    toastTimers.current.forEach((t) => clearTimeout(t));
    toastTimers.current.clear();
    setToasts([]);
  };
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimeoutRef = useRef<any>(null);

  const connect = () => {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/ws`;

    try {
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        setIsConnected(true);
        console.log('[WS] Connected to live parking feed');
      };

      ws.onmessage = (evt) => {
        try {
          const msg = JSON.parse(evt.data);
          setLastEvent(msg);

          // Add visual toast notification
          let notif: LiveNotification | null = null;
          const id = Math.random().toString(36).substring(7);

          if (msg.type === 'VEHICLE_ENTRY') {
            const session = msg.payload as ParkingSession;
            notif = {
              id,
              type: 'ENTRY',
              title: 'Avtomobil kirdi',
              message: `Davlat raqami: ${session.plate_number}`,
              timestamp: new Date(),
            };
          } else if (msg.type === 'VEHICLE_EXIT') {
            const session = msg.payload as ParkingSession;
            const feeStr = session.final_fee > 0 ? `${session.final_fee.toLocaleString()} so'm` : 'Bepul';
            notif = {
              id,
              type: 'EXIT',
              title: 'Avtomobil chiqdi',
              message: `${session.plate_number} (${feeStr})`,
              timestamp: new Date(),
            };
          } else if (msg.type === 'EXIT_BARRIER_HELD') {
            // Paid, but another unpaid car stands at the exit: barrier kept closed.
            const p = msg.payload;
            notif = {
              id,
              type: 'BARRIER',
              title: "To'landi, shlagbaum ochilmadi",
              message: `${p.plate_number}: chiqishda ${p.blocked_by} to'lovni kutmoqda`,
              timestamp: new Date(),
            };
          } else if (msg.type === 'PAYMENT_SUCCESS') {
            const payment = msg.payload;
            notif = {
              id,
              type: 'PAYMENT',
              title: "To'lov qabul qilindi",
              message: `${payment.amount?.toLocaleString()} so'm (${payment.payment_method})`,
              timestamp: new Date(),
            };
          }

          if (notif) {
            setNotifications((prev) => [notif!, ...prev.slice(0, 9)]);
            showToast(notif);
          }
        } catch (err) {
          console.error('[WS] Parse error', err);
        }
      };

      ws.onclose = () => {
        setIsConnected(false);
        console.log('[WS] Disconnected. Reconnecting in 3s...');
        reconnectTimeoutRef.current = setTimeout(connect, 3000);
      };

      ws.onerror = (err) => {
        console.error('[WS] Error:', err);
        ws.close();
      };
    } catch (e) {
      reconnectTimeoutRef.current = setTimeout(connect, 3000);
    }
  };

  useEffect(() => {
    connect();
    const timers = toastTimers.current;
    return () => {
      if (wsRef.current) wsRef.current.close();
      if (reconnectTimeoutRef.current) clearTimeout(reconnectTimeoutRef.current);
      timers.forEach((t) => clearTimeout(t));
    };
  }, []);

  const dismissNotification = (id: string) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id));
  };

  const clearNotifications = () => setNotifications([]);

  return (
    <WebSocketContext.Provider
      value={{
        isConnected,
        lastEvent,
        notifications,
        dismissNotification,
        clearNotifications,
        toasts,
        dismissAllToasts,
      }}
    >
      {children}
    </WebSocketContext.Provider>
  );
};

export const useWebSocket = () => {
  const ctx = useContext(WebSocketContext);
  if (!ctx) throw new Error('useWebSocket must be used within WebSocketProvider');
  return ctx;
};

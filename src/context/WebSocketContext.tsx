import React, { createContext, useContext, useEffect, useState, useRef } from 'react';
import { ParkingSession, Barrier } from '../types';

export interface LiveNotification {
  id: string;
  type: 'ENTRY' | 'EXIT' | 'PAYMENT' | 'BARRIER';
  title: string;
  message: string;
  timestamp: Date;
}

interface WebSocketContextType {
  isConnected: boolean;
  lastEvent: any;
  notifications: LiveNotification[];
  dismissNotification: (id: string) => void;
  clearNotifications: () => void;
}

const WebSocketContext = createContext<WebSocketContextType | undefined>(undefined);

export const WebSocketProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isConnected, setIsConnected] = useState(false);
  const [lastEvent, setLastEvent] = useState<any>(null);
  const [notifications, setNotifications] = useState<LiveNotification[]>([]);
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
    return () => {
      if (wsRef.current) wsRef.current.close();
      if (reconnectTimeoutRef.current) clearTimeout(reconnectTimeoutRef.current);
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

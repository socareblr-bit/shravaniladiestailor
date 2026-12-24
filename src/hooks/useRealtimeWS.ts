import { useEffect, useRef, useState, useCallback } from 'react';

export interface OnlinePeer {
  uid: string;
  displayName: string;
}

export interface TypingEvent {
  convId: string;
  uid: string;
  displayName: string;
  isTyping: boolean;
}

export interface LivePingEvent {
  uid: string;
  displayName: string;
  lat: number;
  lng: number;
  isSharing: boolean;
}

export interface ChatPingEvent {
  convId: string;
  senderId: string;
  senderName: string;
  preview: string;
  ts: number;
}

export function useRealtimeWS(
  uid: string | undefined,
  displayName: string,
  onChatPing?: (ev: ChatPingEvent) => void,
  onLocationPing?: (ev: LivePingEvent) => void,
) {
  const wsRef = useRef<WebSocket | null>(null);
  const [onlinePeers, setOnlinePeers] = useState<OnlinePeer[]>([]);
  const [typingByConv, setTypingByConv] = useState<Record<string, TypingEvent>>({});
  const onChatPingRef = useRef(onChatPing);
  const onLocationPingRef = useRef(onLocationPing);
  onChatPingRef.current = onChatPing;
  onLocationPingRef.current = onLocationPing;

  useEffect(() => {
    if (!uid) {
      setOnlinePeers([]);
      return;
    }

    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${proto}//${window.location.host}/ws`);
    wsRef.current = ws;

    ws.onopen = () => {
      ws.send(JSON.stringify({ type: 'auth', uid, displayName }));
    };

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(String(event.data)) as Record<string, unknown>;
        if (msg.type === 'presence' && Array.isArray(msg.users)) {
          setOnlinePeers(msg.users as OnlinePeer[]);
        } else if (msg.type === 'typing') {
          const ev = msg as unknown as TypingEvent;
          setTypingByConv((prev) => {
            const next = { ...prev };
            if (ev.isTyping) {
              next[ev.convId] = ev;
            } else {
              delete next[ev.convId];
            }
            return next;
          });
        } else if (msg.type === 'chat_ping' && onChatPingRef.current) {
          onChatPingRef.current(msg as unknown as ChatPingEvent);
        } else if (msg.type === 'location_ping' && onLocationPingRef.current) {
          onLocationPingRef.current(msg as unknown as LivePingEvent);
        }
      } catch {
        // Ignore malformed messages
      }
    };

    ws.onclose = () => {
      wsRef.current = null;
    };

    return () => {
      ws.close();
      wsRef.current = null;
    };
  }, [uid, displayName]);

  const sendTyping = useCallback((convId: string, isTyping: boolean) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'typing', convId, isTyping }));
    }
  }, []);

  const sendChatPing = useCallback((convId: string, preview: string) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'chat_ping', convId, preview }));
    }
  }, []);

  const sendLocationPing = useCallback((lat: number, lng: number, isSharing: boolean) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'location_ping', lat, lng, isSharing }));
    }
  }, []);

  return { onlinePeers, typingByConv, sendTyping, sendChatPing, sendLocationPing };
}

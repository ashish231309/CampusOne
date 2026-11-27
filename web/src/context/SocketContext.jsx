import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { io } from 'socket.io-client';

import { useAuth } from './authContext.js';
import { useToast } from './toastContext.js';
import { authToken } from '../services/apiClient.js';

const SocketContext = createContext(null);

export const SocketProvider = ({ children }) => {
  const { isAuthenticated, user } = useAuth();
  const toast = useToast();
  const [connected, setConnected] = useState(false);
  const [lastEvent, setLastEvent] = useState(null);
  const socketRef = useRef(null);
  const listenersRef = useRef(new Map());

  const notifySubscribers = useCallback((eventName, payload) => {
    setLastEvent({ eventName, payload, receivedAt: Date.now() });
    const handlers = listenersRef.current.get(eventName);
    if (handlers) {
      for (const fn of handlers) {
        try {
          fn(payload);
        } catch {
          // ignore subscriber errors
        }
      }
    }
  }, []);

  useEffect(() => {
    if (!isAuthenticated || !user) {
      return undefined;
    }

    const token = authToken.get();
    if (!token) return undefined;

    const socket = io('/', {
      path: '/socket.io',
      auth: { token },
      transports: ['websocket', 'polling'],
      reconnectionAttempts: 10,
      reconnectionDelay: 1500,
    });

    socketRef.current = socket;

    socket.on('connect', () => setConnected(true));
    socket.on('disconnect', () => setConnected(false));

    socket.on('notice:new', (payload) => {
      notifySubscribers('notice:new', payload);
      toast.info(`${payload.title} (${payload.type})`, {
        title: 'Live Campus Notice',
      });
    });

    socket.on('attendance:marked', (payload) => {
      notifySubscribers('attendance:marked', payload);
      toast.success(
        `${payload.course_code || payload.mapped_room || 'Session'} marked ${payload.status} (${payload.source}).`,
        { title: 'Attendance Updated' },
      );
    });

    socket.on('attendance:biometric_punch', (payload) => {
      notifySubscribers('attendance:biometric_punch', payload);
    });

    socket.on('fine:imposed', (payload) => {
      notifySubscribers('fine:imposed', payload);
      toast.warning(`₹${payload.amount} — ${payload.reason}`, { title: 'Fine Imposed' });
    });

    socket.on('disciplinary:alert', (payload) => {
      notifySubscribers('disciplinary:alert', payload);
      toast.error(payload.reason || 'Your account status has been updated by an authority.', {
        title: 'Disciplinary Notice',
      });
    });

    socket.on('exam_form:reviewed', (payload) => {
      notifySubscribers('exam_form:reviewed', payload);
      toast.info(`Semester ${payload.semester} exam form ${payload.status}.`, {
        title: 'Exam Form Update',
      });
    });

    socket.on('proctor:flag', (payload) => {
      notifySubscribers('proctor:flag', payload);
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
      setConnected(false);
    };
  }, [isAuthenticated, user, toast, notifySubscribers]);

  const subscribe = useCallback((eventName, handler) => {
    if (!listenersRef.current.has(eventName)) {
      listenersRef.current.set(eventName, new Set());
    }
    listenersRef.current.get(eventName).add(handler);
    return () => {
      listenersRef.current.get(eventName)?.delete(handler);
    };
  }, []);

  const value = useMemo(
    () => ({ connected, lastEvent, subscribe }),
    [connected, lastEvent, subscribe],
  );

  return <SocketContext.Provider value={value}>{children}</SocketContext.Provider>;
};

export const useSocket = () => {
  const ctx = useContext(SocketContext);
  if (!ctx) {
    return { connected: false, lastEvent: null, subscribe: () => () => {} };
  }
  return ctx;
};

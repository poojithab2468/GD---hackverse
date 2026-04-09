import React, { createContext, useContext, useEffect, useState, useCallback, useMemo } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { PracticeSession, PracticeEntry } from '@/types/session';
import { useAuth } from './AuthContext';

const BASE_STORAGE_KEY = 'gd_practice_sessions';

interface SessionContextType {
  sessions: PracticeSession[];
  isLoading: boolean;
  addSession: (session: PracticeSession) => void;
  deleteSession: (id: string) => void;
  addEntry: (sessionId: string, entry: PracticeEntry) => void;
  updateEntryAnalysis: (sessionId: string, entryId: string, analysis: string) => void;
  deleteEntry: (sessionId: string, entryId: string) => void;
  getSession: (id: string) => PracticeSession | null;
  clearAllSessions: () => void;
}

const SessionContext = createContext<SessionContextType | undefined>(undefined);

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const { user, isLoggedIn } = useAuth();
  const [sessions, setSessions] = useState<PracticeSession[]>([]);
  const queryClient = useQueryClient();

  // Dynamic storage key based on user email
  const storageKey = useMemo(() => {
    return user?.email ? `${BASE_STORAGE_KEY}_${user.email.toLowerCase()}` : BASE_STORAGE_KEY;
  }, [user?.email]);

  const sessionsQuery = useQuery({
    queryKey: ['sessions', user?.email ?? 'anonymous'],
    enabled: isLoggedIn === true,
    queryFn: async () => {
      console.log(`[SessionContext] Loading sessions for ${user?.email} using key ${storageKey}`);
      const stored = await AsyncStorage.getItem(storageKey);
      return stored ? (JSON.parse(stored) as PracticeSession[]) : [];
    },
  });

  const syncMutation = useMutation({
    mutationFn: async (updated: PracticeSession[]) => {
      await AsyncStorage.setItem(storageKey, JSON.stringify(updated));
      return updated;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sessions', user?.email ?? 'anonymous'] });
    },
  });

  // Reset or load sessions when the user or query data changes
  useEffect(() => {
    if (!isLoggedIn) {
      console.log('[SessionContext] User logged out, clearing local sessions');
      setSessions([]);
    } else if (sessionsQuery.data) {
      console.log(`[SessionContext] Updating local sessions for ${user?.email}`);
      setSessions(sessionsQuery.data);
    }
  }, [sessionsQuery.data, isLoggedIn, user?.email]);

  const addSession = useCallback((session: PracticeSession) => {
    setSessions((prev) => {
      const updated = [session, ...prev];
      syncMutation.mutate(updated);
      return updated;
    });
  }, [syncMutation]);

  const deleteSession = useCallback((id: string) => {
    setSessions((prev) => {
      const updated = prev.filter((s) => s.id !== id);
      syncMutation.mutate(updated);
      return updated;
    });
  }, [syncMutation]);

  const addEntry = useCallback((sessionId: string, entry: PracticeEntry) => {
    setSessions((prev) => {
      const updated = prev.map((s) =>
        s.id === sessionId
          ? {
              ...s,
              entries: [entry, ...s.entries],
              lastPracticedAt: new Date().toISOString(),
            }
          : s
      );
      syncMutation.mutate(updated);
      return updated;
    });
  }, [syncMutation]);

  const updateEntryAnalysis = useCallback((sessionId: string, entryId: string, analysis: string) => {
    setSessions((prev) => {
      const updated = prev.map((s) =>
        s.id === sessionId
          ? {
              ...s,
              entries: s.entries.map((e) =>
                e.id === entryId ? { ...e, analysis } : e
              ),
            }
          : s
      );
      syncMutation.mutate(updated);
      return updated;
    });
  }, [syncMutation]);

  const deleteEntry = useCallback((sessionId: string, entryId: string) => {
    setSessions((prev) => {
      const updated = prev.map((s) =>
        s.id === sessionId
          ? { ...s, entries: s.entries.filter((e) => e.id !== entryId) }
          : s
      );
      syncMutation.mutate(updated);
      return updated;
    });
  }, [syncMutation]);

  const getSession = useCallback(
    (id: string) => sessions.find((s) => s.id === id) ?? null,
    [sessions]
  );

  const clearAllSessions = useCallback(() => {
    setSessions([]);
    syncMutation.mutate([]);
  }, [syncMutation]);

  return (
    <SessionContext.Provider
      value={{
        sessions,
        isLoading: sessionsQuery.isLoading,
        addSession,
        deleteSession,
        addEntry,
        updateEntryAnalysis,
        deleteEntry,
        getSession,
        clearAllSessions,
      }}
    >
      {children}
    </SessionContext.Provider>
  );
}

export function useSessions() {
  const context = useContext(SessionContext);
  if (context === undefined) {
    throw new Error('useSessions must be used within a SessionProvider');
  }
  return context;
}

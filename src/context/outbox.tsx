import NetInfo from '@react-native-community/netinfo';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import { discardFiles, loadOutbox, saveOutbox, sendItem } from '@/lib/outbox';
import type { OutboxItem } from '@/lib/types';

type OutboxValue = {
  items: OutboxItem[];
  syncing: boolean;
  lastSent: { kind: OutboxItem['kind']; name: string } | null;
  enqueue: (item: OutboxItem) => Promise<void>;
  syncNow: () => Promise<void>;
  retry: (id: string) => Promise<void>;
  discard: (id: string) => Promise<void>;
};

const OutboxContext = createContext<OutboxValue | null>(null);

export function OutboxProvider({ enabled, children }: { enabled: boolean; children: ReactNode }) {
  const [items, setItems] = useState<OutboxItem[]>([]);
  const [syncing, setSyncing] = useState(false);
  const [lastSent, setLastSent] = useState<OutboxValue['lastSent']>(null);
  const itemsRef = useRef<OutboxItem[]>([]);
  const busy = useRef(false);

  const commit = useCallback(async (next: OutboxItem[]) => {
    itemsRef.current = next;
    setItems(next);
    await saveOutbox(next);
  }, []);

  const update = useCallback(
    (id: string, patch: Partial<OutboxItem>) =>
      commit(itemsRef.current.map((i) => (i.id === id ? ({ ...i, ...patch } as OutboxItem) : i))),
    [commit],
  );

  const syncNow = useCallback(async () => {
    if (busy.current || !enabled) return;
    busy.current = true;
    setSyncing(true);
    try {
      for (const item of [...itemsRef.current]) {
        if (item.state === 'failed') continue;
        await update(item.id, { state: 'sending' });
        const res = await sendItem(item);
        if (res.ok) {
          discardFiles(item);
          await commit(itemsRef.current.filter((i) => i.id !== item.id));
          setLastSent({ kind: item.kind, name: res.name });
        } else if (res.offline) {
          await update(item.id, { state: 'pending', error: res.error, attempts: item.attempts + 1 });
          break; // no point trying the rest without a connection
        } else {
          await update(item.id, { state: 'failed', error: res.error, attempts: item.attempts + 1 });
        }
      }
    } finally {
      busy.current = false;
      setSyncing(false);
    }
  }, [enabled, update, commit]);

  useEffect(() => {
    loadOutbox().then((loaded) => {
      itemsRef.current = loaded;
      setItems(loaded);
    });
  }, []);

  // Send automatically when the network comes back or the app returns to the foreground.
  useEffect(() => {
    if (!enabled) return;
    const unsubNet = NetInfo.addEventListener((s) => {
      if (s.isConnected && s.isInternetReachable !== false) syncNow();
    });
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'active') syncNow();
    });
    return () => {
      unsubNet();
      sub.remove();
    };
  }, [enabled, syncNow]);

  const enqueue = useCallback(
    async (item: OutboxItem) => {
      await commit([...itemsRef.current, item]);
      syncNow();
    },
    [commit, syncNow],
  );

  const retry = useCallback(
    async (id: string) => {
      await update(id, { state: 'pending', error: undefined });
      await syncNow();
    },
    [update, syncNow],
  );

  const discard = useCallback(
    async (id: string) => {
      const item = itemsRef.current.find((i) => i.id === id);
      if (item) discardFiles(item);
      await commit(itemsRef.current.filter((i) => i.id !== id));
    },
    [commit],
  );

  const value = useMemo(
    () => ({ items, syncing, lastSent, enqueue, syncNow, retry, discard }),
    [items, syncing, lastSent, enqueue, syncNow, retry, discard],
  );
  return <OutboxContext.Provider value={value}>{children}</OutboxContext.Provider>;
}

export function useOutbox() {
  const ctx = useContext(OutboxContext);
  if (!ctx) throw new Error('useOutbox must be used inside OutboxProvider');
  return ctx;
}

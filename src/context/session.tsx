import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { api } from '@/lib/api';
import type { Boot } from '@/lib/types';
import { isNetworkError } from '@/lib/util';

const BOOT_KEY = 'boot.v1';
export const DEFAULT_SERVER: string =
  (Constants.expoConfig?.extra as { defaultServerUrl?: string } | undefined)?.defaultServerUrl ??
  'https://crystal.sanvidhierp.in';

type Status = 'loading' | 'signedOut' | 'signedIn';

type SessionValue = {
  status: Status;
  boot: Boot | null;
  serverUrl: string;
  savedUser: string | null;
  offline: boolean;
  login: (server: string, usr: string, pwd: string) => Promise<void>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
};

const SessionContext = createContext<SessionValue | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>('loading');
  const [boot, setBoot] = useState<Boot | null>(null);
  const [savedUser, setSavedUser] = useState<string | null>(null);
  const [offline, setOffline] = useState(false);
  const [serverUrl, setServerUrl] = useState(DEFAULT_SERVER);

  const applyBoot = useCallback(async (b: Boot) => {
    api.setCsrfToken(b.csrf_token);
    setBoot(b);
    setOffline(false);
    await AsyncStorage.setItem(BOOT_KEY, JSON.stringify(b));
  }, []);

  const refresh = useCallback(async () => {
    try {
      const b = await api.get<Boot>('infracore_mobile.api.session.bootstrap');
      await applyBoot(b);
    } catch (e) {
      if (isNetworkError(e)) setOffline(true);
      else throw e;
    }
  }, [applyBoot]);

  useEffect(() => {
    (async () => {
      const { user } = await api.init(DEFAULT_SERVER);
      setServerUrl(api.baseUrl);
      setSavedUser(user);
      if (!user) {
        setStatus('signedOut');
        return;
      }
      // Show cached data immediately so the app works with no network on site.
      const cached = await AsyncStorage.getItem(BOOT_KEY);
      if (cached) {
        setBoot(JSON.parse(cached) as Boot);
        setStatus('signedIn');
      }
      try {
        await refresh();
        setStatus('signedIn');
      } catch {
        if (!cached) setStatus('signedOut');
      }
    })();
  }, [refresh]);

  const login = useCallback(
    async (server: string, usr: string, pwd: string) => {
      await api.login(server, usr, pwd);
      setServerUrl(api.baseUrl);
      setSavedUser(usr);
      const b = await api.get<Boot>('infracore_mobile.api.session.bootstrap');
      await applyBoot(b);
      setStatus('signedIn');
    },
    [applyBoot],
  );

  const logout = useCallback(async () => {
    await api.logout();
    await AsyncStorage.removeItem(BOOT_KEY);
    setBoot(null);
    setStatus('signedOut');
  }, []);

  const value = useMemo(
    () => ({ status, boot, serverUrl, savedUser, offline, login, logout, refresh }),
    [status, boot, serverUrl, savedUser, offline, login, logout, refresh],
  );
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession() {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error('useSession must be used inside SessionProvider');
  return ctx;
}

/** Boot data for screens that only render when signed in. */
export function useBoot(): Boot {
  const { boot } = useSession();
  if (!boot) throw new Error('Not signed in');
  return boot;
}

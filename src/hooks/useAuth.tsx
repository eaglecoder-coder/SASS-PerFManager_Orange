import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Profile } from '../types';
import { api, ApiError } from '../lib/api';
import { buildProfile, findUser, getDB } from '../lib/db';

const SESSION_KEY = 'perfmanager.session.v1';

interface AuthContextValue {
  profile: Profile | null;
  booting: boolean;
  login: (email: string, password: string) => void;
  logout: () => void;
  refreshProfile: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [booting, setBooting] = useState(true);

  useEffect(() => {
    const storedId = localStorage.getItem(SESSION_KEY);
    if (storedId) {
      const user = getDB().users.find((u) => u.id === storedId);
      if (user && user.is_active) {
        const p = buildProfile(user, getDB());
        setProfile(p);
        try {
          api.generateAlerts(p);
        } catch {
          /* alertes non bloquantes */
        }
      } else {
        localStorage.removeItem(SESSION_KEY);
      }
    }
    setBooting(false);
  }, []);

  const login = useCallback((email: string, password: string) => {
    const p = api.authenticate(email, password);
    localStorage.setItem(SESSION_KEY, p.id);
    setProfile(p);
    try {
      api.generateAlerts(p);
    } catch {
      /* alertes non bloquantes */
    }
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem(SESSION_KEY);
    setProfile(null);
  }, []);

  const refreshProfile = useCallback(() => {
    setProfile((current) => {
      if (!current) return current;
      const user = findUser(current.email);
      return user ? buildProfile(user, getDB()) : current;
    });
  }, []);

  const value = useMemo(
    () => ({ profile, booting, login, logout, refreshProfile }),
    [profile, booting, login, logout, refreshProfile],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth doit être utilisé dans un AuthProvider');
  return ctx;
}

export function useIsRole(...roles: Profile['role'][]): boolean {
  const { profile } = useAuth();
  return profile !== null && roles.includes(profile.role);
}

export type { AuthContextValue };
export { ApiError };

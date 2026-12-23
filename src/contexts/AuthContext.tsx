import { createContext, useContext, useState, useEffect, useCallback, useRef, type ReactNode } from 'react';
import { login as apiLogin, getProfile, type LoginPayload, type UserProfile } from '@/api/auth';

const TOKEN_KEY = 'auth_token';

interface AuthContextType {
  user: UserProfile | null;
  token: string | null;
  loading: boolean;
  isAuthenticated: boolean;
  authError: string | null;
  login: (payload: LoginPayload) => Promise<void>;
  logout: () => void;
  retryAuth: () => void;
  updateUser: (patch: Partial<UserProfile>) => void;
}

const AuthContext = createContext<AuthContextType | null>(null);

function getStatus(err: unknown): number {
  if (!err || typeof err !== 'object') return 0;
  const e = err as { status?: unknown; response?: { status?: unknown } };
  if (typeof e.status === 'number') return e.status;
  if (e.response && typeof e.response.status === 'number') return e.response.status;
  return 0;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [token, setToken] = useState<string | null>(() => {
    try { return localStorage.getItem(TOKEN_KEY); } catch { return null; }
  });
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [retryTick, setRetryTick] = useState(0);
  const skipProfileRef = useRef(false);

  useEffect(() => {
    const onUnauthorized = () => {
      setToken(null);
      setUser(null);
      setAuthError(null);
      setLoading(false);
    };
    window.addEventListener('auth:unauthorized', onUnauthorized);
    return () => window.removeEventListener('auth:unauthorized', onUnauthorized);
  }, []);

  useEffect(() => {
    if (!token) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- 无 token 直接结束加载态
      setUser(null);
      setAuthError(null);
      setLoading(false);
      return;
    }

    let cancelled = false;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;
    if (skipProfileRef.current) {
      skipProfileRef.current = false;
      setLoading(false);
      return;
    }
    setLoading(true);
    setAuthError(null);

    const fetchProfile = () => getProfile()
      .then((profile) => {
        if (!cancelled) {
          setUser(profile);
          setAuthError(null);
          setLoading(false);
        }
      });

    fetchProfile().catch((err: unknown) => {
      if (cancelled) return;
      if (getStatus(err) === 401) {
        try { localStorage.removeItem(TOKEN_KEY); } catch { /* localStorage 不可用时忽略 */ }
        setToken(null);
        setUser(null);
        setAuthError(null);
        setLoading(false);
        return;
      }
      retryTimer = setTimeout(() => {
        if (cancelled) return;
        fetchProfile().catch((retryErr: unknown) => {
          if (cancelled) return;
          if (getStatus(retryErr) === 401) {
            try { localStorage.removeItem(TOKEN_KEY); } catch { /* localStorage 不可用时忽略 */ }
            setToken(null);
            setUser(null);
            setAuthError(null);
          } else {
            setAuthError('网络异常，暂时无法验证登录状态');
          }
          setLoading(false);
        });
      }, 1500);
    });

    return () => {
      cancelled = true;
      if (retryTimer) clearTimeout(retryTimer);
    };
  }, [token, retryTick]);

  const login = useCallback(async (payload: LoginPayload) => {
    const res = await apiLogin(payload);
    skipProfileRef.current = true;
    try { localStorage.setItem(TOKEN_KEY, res.accessToken); } catch { /* localStorage 不可用时忽略 */ }
    setAuthError(null);
    setToken(res.accessToken);
    setUser(res.user);
  }, []);

  const logout = useCallback(() => {
    try { localStorage.removeItem(TOKEN_KEY); } catch { /* localStorage 不可用时忽略 */ }
    setAuthError(null);
    setToken(null);
    setUser(null);
  }, []);

  const retryAuth = useCallback(() => {
    setRetryTick((prev) => prev + 1);
  }, []);

  const updateUser = useCallback((patch: Partial<UserProfile>) => {
    setUser((prev) => (prev ? { ...prev, ...patch } : prev));
  }, []);

  return (
    <AuthContext.Provider value={{ user, token, loading, isAuthenticated: !!user, authError, login, logout, retryAuth, updateUser }}>
      {children}
    </AuthContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components -- 与 AuthProvider 同文件导出 hook，便于统一管理
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { clearToken, getToken, handleSessionExpired, setToken } from '../api/client';
import { auth } from '../api/endpoints';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  // True until a saved token has been checked, so pages don't flash the login screen.
  const [checking, setChecking] = useState(() => Boolean(getToken()));

  useEffect(() => {
    handleSessionExpired(() => setUser(null));
    if (!getToken()) return undefined;

    let active = true;
    auth
      .me()
      .then((data) => active && setUser(data.user))
      // A real 401 already cleared the token in the client. Keep it after a network error or a
      // 500, e.g. while the server restarts, so reloading later signs the user back in.
      .catch(() => {})
      .finally(() => active && setChecking(false));
    return () => {
      active = false;
    };
  }, []);

  const signIn = useCallback(({ token, user: signedIn }) => {
    setToken(token);
    setUser(signedIn);
    return signedIn;
  }, []);

  const value = useMemo(
    () => ({
      user,
      checking,
      login: async (credentials) => signIn(await auth.login(credentials)),
      register: async (details) => signIn(await auth.register(details)),
      logout: () => {
        clearToken();
        setUser(null);
      },
    }),
    [user, checking, signIn]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}

export const homeFor = (user) => (user?.role === 'hospital' ? '/hospital' : '/donor');

import { createContext, useContext, useEffect, useState } from "react";
import { apiLogout, apiMe, getToken, setToken } from "./api";

const Ctx = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const raw = sessionStorage.getItem("ns-user");
      return raw ? JSON.parse(raw) : null;
    } catch (_) {
      return null;
    }
  });
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      localStorage.removeItem("ns-token");
      localStorage.removeItem("ns-user");
    } catch (_) {}

    const token = getToken();
    if (!token) {
      setReady(true);
      return;
    }
    apiMe()
      .then((d) => {
        if (d && d.user) {
          setUser(d.user);
          try {
            sessionStorage.setItem("ns-user", JSON.stringify(d.user));
          } catch (_) {}
        } else {
          setToken("");
          setUser(null);
          try {
            sessionStorage.removeItem("ns-user");
          } catch (_) {}
        }
      })
      .catch((err) => {
        if (err && err.status === 401) {
          setToken("");
          setUser(null);
          try {
            sessionStorage.removeItem("ns-user");
          } catch (_) {}
        }
      })
      .finally(() => setReady(true));
  }, []);

  const setAuthSession = (token, userObj) => {
    setToken(token);
    setUser(userObj);
    try {
      sessionStorage.setItem("ns-user", JSON.stringify(userObj));
    } catch (_) {}
    setReady(true);
    return userObj;
  };

  const logout = () => {
    try {
      apiLogout();
    } catch (_) {}
    setToken("");
    setUser(null);
    try {
      localStorage.removeItem("ns-token");
      localStorage.removeItem("ns-user");
      sessionStorage.removeItem("ns-token");
      sessionStorage.removeItem("ns-user");
    } catch (_) {}
  };

  return (
    <Ctx.Provider value={{ user, ready, logout, setAuthSession }}>
      {children}
    </Ctx.Provider>
  );
}

export const useAuth = () => useContext(Ctx);

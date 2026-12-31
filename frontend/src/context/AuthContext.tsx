import React, { createContext, useContext, useState, useEffect } from "react";
import { User, authApi } from "../api";
import { clearAuthStorage } from "../api/client";

interface AuthContextType {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (
    username: string,
    email: string,
    password: string,
    fullName?: string,
    githubUsername?: string
  ) => Promise<void>;
  updateUser: (updated: User) => void;
  logout: () => Promise<void>;
  logoutAll: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(() => {
    const saved = localStorage.getItem("repopilot_user");
    try {
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [token, setToken] = useState<string | null>(() => localStorage.getItem("repopilot_token"));
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    const initAuth = async () => {
      const storedToken = localStorage.getItem("repopilot_token");
      if (storedToken) {
        try {
          const res = await authApi.getMe();
          if (res.success && res.data) {
            setUser(res.data);
            setToken(localStorage.getItem("repopilot_token"));
            localStorage.setItem("repopilot_user", JSON.stringify(res.data));
          }
        } catch {
          clearAuthStorage();
          setUser(null);
          setToken(null);
        }
      }
      setLoading(false);
    };

    initAuth();
  }, []);

  const persistSession = (data: any) => {
    const accessToken = data.accessToken || data.token;
    const refreshToken = data.refreshToken;
    const newUser = data.user;
    setToken(accessToken);
    setUser(newUser);
    localStorage.setItem("repopilot_token", accessToken);
    if (refreshToken) {
      localStorage.setItem("repopilot_refresh_token", refreshToken);
    }
    localStorage.setItem("repopilot_user", JSON.stringify(newUser));
  };

  const login = async (email: string, password: string) => {
    const res = await authApi.login({ email, password });
    if (res.success && res.data) {
      persistSession(res.data);
    }
  };

  const register = async (
    username: string,
    email: string,
    password: string,
    fullName?: string,
    githubUsername?: string
  ) => {
    const res = await authApi.register({ username, email, password, fullName, githubUsername });
    if (res.success && res.data) {
      persistSession(res.data);
    }
  };

  const updateUser = (updated: User) => {
    setUser(updated);
    localStorage.setItem("repopilot_user", JSON.stringify(updated));
  };

  const logout = async () => {
    const refreshToken = localStorage.getItem("repopilot_refresh_token");
    try {
      await authApi.logout(refreshToken);
    } catch {
      // Proceed with local cleanup even if backend is unreachable
    } finally {
      clearAuthStorage();
      setUser(null);
      setToken(null);
    }
  };

  const logoutAll = async () => {
    try {
      await authApi.logoutAll();
    } finally {
      clearAuthStorage();
      setUser(null);
      setToken(null);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: !!token,
        loading,
        login,
        register,
        updateUser,
        logout,
        logoutAll,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};


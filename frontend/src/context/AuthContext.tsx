import React, { createContext, useContext, useState, useEffect } from "react";
import { User, authApi } from "../api";

interface AuthContextType {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (username: string, email: string, password: string, fullName?: string, githubUsername?: string) => Promise<void>;
  demoLogin: () => Promise<void>;
  updateUser: (updated: User) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(() => {
    const saved = localStorage.getItem("repopilot_user");
    return saved ? JSON.parse(saved) : null;
  });
  const [token, setToken] = useState<string | null>(() => {
    return localStorage.getItem("repopilot_token");
  });
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    const initAuth = async () => {
      const storedToken = localStorage.getItem("repopilot_token");
      if (storedToken) {
        try {
          const res = await authApi.getMe();
          if (res.success && res.data) {
            setUser(res.data);
            localStorage.setItem("repopilot_user", JSON.stringify(res.data));
          }
        } catch (err) {
          localStorage.removeItem("repopilot_token");
          localStorage.removeItem("repopilot_user");
          setUser(null);
          setToken(null);
        }
      }
      setLoading(false);
    };

    initAuth();
  }, []);

  const login = async (email: string, password: string) => {
    const res = await authApi.login({ email, password });
    if (res.success && res.data) {
      const { token: newToken, user: newUser } = res.data;
      setToken(newToken);
      setUser(newUser);
      localStorage.setItem("repopilot_token", newToken);
      localStorage.setItem("repopilot_user", JSON.stringify(newUser));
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
      const { token: newToken, user: newUser } = res.data;
      setToken(newToken);
      setUser(newUser);
      localStorage.setItem("repopilot_token", newToken);
      localStorage.setItem("repopilot_user", JSON.stringify(newUser));
    }
  };

  const demoLogin = async () => {
    try {
      await login("guest@repopilot.ai", "guest1234");
    } catch (err) {
      await register("LeadEngineer", "guest@repopilot.ai", "guest1234", "Lead Software Engineer", "torvalds");
    }
  };

  const updateUser = (updated: User) => {
    setUser(updated);
    localStorage.setItem("repopilot_user", JSON.stringify(updated));
  };

  const logout = () => {
    localStorage.removeItem("repopilot_token");
    localStorage.removeItem("repopilot_user");
    setUser(null);
    setToken(null);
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
        demoLogin,
        updateUser,
        logout,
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

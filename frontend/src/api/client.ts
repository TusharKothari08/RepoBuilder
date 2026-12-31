import axios, { AxiosError, InternalAxiosRequestConfig } from "axios";

const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
  timeout: 60000,
});

let refreshPromise: Promise<string | null> | null = null;

export function clearAuthStorage() {
  localStorage.removeItem("repopilot_token");
  localStorage.removeItem("repopilot_refresh_token");
  localStorage.removeItem("repopilot_user");
}

async function refreshAccessToken(): Promise<string | null> {
  const refreshToken = localStorage.getItem("repopilot_refresh_token");
  if (!refreshToken) return null;

  try {
    const resp = await axios.post(`${API_BASE_URL}/auth/refresh`, { refreshToken });
    const data = resp.data?.data;
    if (data?.accessToken && data?.refreshToken) {
      localStorage.setItem("repopilot_token", data.accessToken);
      localStorage.setItem("repopilot_refresh_token", data.refreshToken);
      return data.accessToken;
    }
    return null;
  } catch {
    clearAuthStorage();
    return null;
  }
}

// Inject JWT Bearer access token
apiClient.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem("repopilot_token");
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Automatically rotate refresh token on 401 before redirecting to /login
apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as (InternalAxiosRequestConfig & { _retry?: boolean }) | undefined;
    const status = error.response?.status;
    const url = originalRequest?.url || "";
    const isAuthEndpoint =
      url.includes("/auth/login") || url.includes("/auth/register") || url.includes("/auth/refresh");

    if (status === 401 && originalRequest && !originalRequest._retry && !isAuthEndpoint) {
      originalRequest._retry = true;
      if (!refreshPromise) {
        refreshPromise = refreshAccessToken().finally(() => {
          refreshPromise = null;
        });
      }
      const newAccessToken = await refreshPromise;
      if (newAccessToken) {
        originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
        return apiClient(originalRequest);
      }
      clearAuthStorage();
      if (!window.location.pathname.includes("/login")) {
        window.location.href = "/login";
      }
    }

    return Promise.reject(error);
  }
);

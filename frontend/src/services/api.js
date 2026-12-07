import axios from "axios";

const apiBaseUrl = import.meta.env.VITE_API_URL?.replace(/\/+$/, "");
let accessToken = null;
let refreshToken = null;
let refreshRequest = null;
let authGeneration = 0;

const api = axios.create({ baseURL: apiBaseUrl });

api.interceptors.request.use((config) => {
  if (!apiBaseUrl) {
    return Promise.reject(
      new Error("VITE_API_URL doit être défini dans frontend/.env."),
    );
  }

  config._authGeneration = authGeneration;
  if (accessToken) {
    config.headers.Authorization = `Bearer ${accessToken}`;
  }

  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const requestUrl = error.config?.url ?? "";
    const isAuthRequest = /^\/?api\/auth\/(connexion|inscription|refresh)\/?$/.test(
      requestUrl,
    );

    if (error.response?.status !== 401 || isAuthRequest) {
      return Promise.reject(error);
    }

    const originalRequest = error.config;
    if (!originalRequest) {
      return Promise.reject(error);
    }

    if (
      originalRequest._authGeneration !== undefined &&
      originalRequest._authGeneration !== authGeneration
    ) {
      return Promise.reject(error);
    }

    if (originalRequest?._retry) {
      window.dispatchEvent(new Event("camshop:session-expired"));
      return Promise.reject(error);
    }

    if (!accessToken || !refreshToken || !apiBaseUrl) {
      window.dispatchEvent(new Event("camshop:session-expired"));
      return Promise.reject(error);
    }

    const requestGeneration = authGeneration;
    originalRequest._retry = true;
    try {
      if (!refreshRequest || refreshRequest.generation !== requestGeneration) {
        const pending = {
          generation: requestGeneration,
          promise: axios
            .post(`${apiBaseUrl}/api/auth/refresh/`, { refresh: refreshToken })
            .then((response) => {
              if (authGeneration !== requestGeneration) {
                throw new Error("La session a changé pendant son renouvellement.");
              }
              if (typeof response.data.access !== "string") {
                throw new Error(
                  "La réponse de renouvellement de session est invalide.",
                );
              }
              accessToken = response.data.access;
              refreshToken = response.data.refresh ?? refreshToken;
              window.dispatchEvent(
                new CustomEvent("camshop:tokens-refreshed", {
                  detail: {
                    access: accessToken,
                    refresh: refreshToken,
                    role: typeof response.data.role === "string" ? response.data.role : null,
                    nom: typeof response.data.nom === "string" ? response.data.nom : null,
                  },
                }),
              );
            }),
        };
        refreshRequest = pending;
        const clearRefreshRequest = () => {
          if (refreshRequest === pending) refreshRequest = null;
        };
        pending.promise.then(clearRefreshRequest, clearRefreshRequest);
      }

      await refreshRequest.promise;
      if (authGeneration !== requestGeneration) {
        return Promise.reject(error);
      }
      originalRequest.headers.Authorization = `Bearer ${accessToken}`;
      return api(originalRequest);
    } catch (refreshError) {
      if (authGeneration === requestGeneration) {
        window.dispatchEvent(new Event("camshop:session-expired"));
      }
      return Promise.reject(refreshError);
    }
  },
);

export function setAuthTokens(access, refresh) {
  authGeneration += 1;
  accessToken = access;
  refreshToken = refresh;
}

export function getMediaUrl(path) {
  if (!path) return "";
  if (/^https?:\/\//i.test(path)) return path;
  if (!apiBaseUrl) return path;
  return new URL(path, `${apiBaseUrl}/`).toString();
}

export default api;

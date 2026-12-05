import axios from "axios";

const apiBaseUrl = import.meta.env.VITE_API_URL?.replace(/\/+$/, "");
let accessToken = null;

const api = axios.create({ baseURL: apiBaseUrl });

api.interceptors.request.use((config) => {
  if (!apiBaseUrl) {
    return Promise.reject(
      new Error("VITE_API_URL doit être défini dans frontend/.env."),
    );
  }

  if (accessToken) {
    config.headers.Authorization = `Bearer ${accessToken}`;
  }

  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const requestUrl = error.config?.url ?? "";
    const isPublicAuthRequest =
      /^\/?api\/auth\/(connexion|inscription)\/?$/.test(requestUrl);

    if (error.response?.status === 401 && !isPublicAuthRequest) {
      window.dispatchEvent(new Event("camshop:session-expired"));
    }

    return Promise.reject(error);
  },
);

export function setAccessToken(token) {
  accessToken = token;
}

export function getMediaUrl(path) {
  if (!path) return "";
  if (/^https?:\/\//i.test(path)) return path;
  if (!apiBaseUrl) return path;
  return new URL(path, `${apiBaseUrl}/`).toString();
}

export default api;

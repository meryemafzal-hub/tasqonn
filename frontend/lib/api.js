// Shared axios instance for talking to the TasqOn backend.
// Every request automatically carries the JWT from localStorage, and a
// response interceptor centralises error handling (auth, permissions,
// server errors, and connectivity).
import axios from "axios";
import { toast } from "sonner";
import { getToken, clearSession } from "@/lib/auth";

const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL || "http://localhost:5001/api",
});

// Attach the token (if present) to every outgoing request.
api.interceptors.request.use((config) => {
  const token = getToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Track consecutive network failures so the ConnectionBanner can react.
let consecutiveNetworkErrors = 0;
function emit(name) {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(name));
  }
}

// Requests that should NOT trigger the "session expired" redirect on 401.
function isAuthEndpoint(url = "") {
  return url.includes("/auth/login") || url.includes("/auth/signup") || url.includes("/auth/google");
}

api.interceptors.response.use(
  (response) => {
    // A successful response means we're reachable again.
    if (consecutiveNetworkErrors > 0) {
      consecutiveNetworkErrors = 0;
      emit("api:online");
    }
    return response;
  },
  (error) => {
    // Let cancellations pass through silently (component unmounted).
    if (error.code === "ERR_CANCELED" || axios.isCancel?.(error)) {
      return Promise.reject(error);
    }

    const status = error.response?.status;
    const url = error.config?.url || "";

    // No response object → the request never reached the server.
    if (!error.response) {
      consecutiveNetworkErrors += 1;
      if (consecutiveNetworkErrors >= 3) emit("api:offline");
      toast.error("Can't reach the server. Check your connection.");
      return Promise.reject(error);
    }

    // We got a response, so connectivity is fine.
    if (consecutiveNetworkErrors > 0) {
      consecutiveNetworkErrors = 0;
      emit("api:online");
    }

    if (status === 401 && !isAuthEndpoint(url)) {
      clearSession();
      if (typeof window !== "undefined" && window.location.pathname !== "/login") {
        // Stash the message so the login page can show it after the redirect
        // (a full navigation clears any in-flight toast).
        sessionStorage.setItem("tasqon_flash", "Session expired. Please sign in again.");
        window.location.assign("/login");
      } else {
        toast.error("Session expired. Please sign in again.");
      }
    } else if (status === 403) {
      toast.error("You don't have permission to do that.");
    } else if (status >= 500) {
      toast.error("Something went wrong on our end. Please try again.");
    }
    // 404 (and 400/401 on auth endpoints) bubble up to the caller.

    return Promise.reject(error);
  }
);

// Normalise an axios error into a friendly message + status for UI states.
export function errorInfo(error) {
  if (!error) return { status: null, message: "" };
  if (!error.response) {
    return { status: null, message: "Can't reach the server." };
  }
  return {
    status: error.response.status,
    message:
      error.response.data?.error ||
      "We couldn't load this. Try again in a moment.",
  };
}

export default api;

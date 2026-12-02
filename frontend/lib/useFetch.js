"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import axios from "axios";
import api, { errorInfo } from "@/lib/api";

// Small data-fetching hook: { data, isLoading, error, refetch }.
// - Cancels in-flight requests on unmount / url change (AbortController).
// - Keeps isLoading true for at least `minDelay` ms to avoid a
//   flash-of-skeleton on fast responses.
// - `error` is a normalised { status, message } (or null).
export function useFetch(url, { enabled = true, minDelay = 250 } = {}) {
  const [data, setData] = useState(null);
  const [isLoading, setIsLoading] = useState(enabled && !!url);
  const [error, setError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);
  const mounted = useRef(true);

  const refetch = useCallback(() => setReloadKey((k) => k + 1), []);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    if (!enabled || !url) return;

    const controller = new AbortController();
    const start = Date.now();
    setIsLoading(true);
    setError(null);

    // Delay a state update until at least `minDelay` has elapsed.
    const settle = (fn) => {
      const wait = Math.max(0, minDelay - (Date.now() - start));
      setTimeout(() => {
        if (mounted.current) fn();
      }, wait);
    };

    api
      .get(url, { signal: controller.signal })
      .then((res) => {
        settle(() => {
          setData(res.data);
          setError(null);
          setIsLoading(false);
        });
      })
      .catch((err) => {
        if (controller.signal.aborted || err.code === "ERR_CANCELED" || axios.isCancel?.(err)) {
          return;
        }
        settle(() => {
          setError(errorInfo(err));
          setIsLoading(false);
        });
      });

    return () => controller.abort();
  }, [url, enabled, minDelay, reloadKey]);

  // Treat "enabled but nothing loaded yet" as loading too. This covers the
  // render gap when `enabled` flips from false → true before the effect runs
  // (e.g. gated on an auth check), so consumers never see data === null.
  const loading =
    isLoading || (enabled && !!url && data === null && error === null);

  return { data, isLoading: loading, error, refetch };
}

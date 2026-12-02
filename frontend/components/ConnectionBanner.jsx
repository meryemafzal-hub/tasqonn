"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { WifiOff, X } from "lucide-react";

// Slim banner shown when the browser goes offline or several API calls
// fail with network errors (events emitted from lib/api.js).
export default function ConnectionBanner() {
  const [offline, setOffline] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const goOffline = () => {
      setOffline(true);
      setDismissed(false);
    };
    const goOnline = () => setOffline(false);

    window.addEventListener("offline", goOffline);
    window.addEventListener("online", goOnline);
    window.addEventListener("api:offline", goOffline);
    window.addEventListener("api:online", goOnline);

    // Initialise from current browser state.
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      setOffline(true);
    }

    return () => {
      window.removeEventListener("offline", goOffline);
      window.removeEventListener("online", goOnline);
      window.removeEventListener("api:offline", goOffline);
      window.removeEventListener("api:online", goOnline);
    };
  }, []);

  if (!offline || dismissed) return null;

  return (
    <motion.div
      initial={{ y: -40, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
      className="fixed inset-x-0 top-0 z-50 flex items-center justify-center gap-2 border-b border-rose-500/20 bg-rose-500/10 px-4 py-1.5 text-xs text-rose-300 backdrop-blur-sm"
    >
      <WifiOff className="h-3.5 w-3.5" />
      <span>You&apos;re offline. Some features may not work.</span>
      <button
        onClick={() => setDismissed(true)}
        aria-label="Dismiss"
        className="ml-2 rounded p-0.5 text-rose-300/80 transition-colors hover:bg-rose-500/20 hover:text-rose-200"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </motion.div>
  );
}

"use client";

import { useEffect, useState } from "react";
import { WifiOff } from "lucide-react";

/** Registers the offline service worker and says when the device is offline: pages work, asking needs the internet. */
export function OnlineStatus() {
  const [online, setOnline] = useState(true);
  useEffect(() => {
    // Switch on Geist now that the page is shown (see globals.css: fonts-ready).
    document.documentElement.classList.add("fonts-ready");
    if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("/sw.js").catch(() => {});
    const update = () => setOnline(navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => { window.removeEventListener("online", update); window.removeEventListener("offline", update); };
  }, []);
  if (online) return null;
  return (
    <div role="status" data-testid="offline-banner" className="flex items-center justify-center gap-2 border-b border-amber-200 bg-amber-50 px-4 py-2 text-xs font-semibold text-amber-800">
      <WifiOff className="h-4 w-4" aria-hidden="true" />
      You are offline. Pages you opened and Help work offline; asking and checking eligibility need the internet.
    </div>
  );
}

"use client";

import { useEffect, useState } from "react";
import { CloudDownload } from "lucide-react";
import { keepForOffline } from "@/lib/pwa/client";

/**
 * On /saved: downloads the saved stories so they can be read offline, and
 * says so once it's done. Silent where service workers aren't available.
 */
export function OfflineSync({ storyIds }: { storyIds: string[] }) {
  const [status, setStatus] = useState<{ saved: number; total: number } | null>(null);
  const key = storyIds.join(",");

  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !navigator.onLine || !key) return;
    let alive = true;
    const urls = ["/saved", ...key.split(",").map((id) => `/story/${id}`)];
    void keepForOffline(urls).then((reply) => {
      if (alive && reply?.ok) setStatus({ saved: reply.saved ?? 0, total: reply.total ?? urls.length });
    });
    return () => {
      alive = false;
    };
  }, [key]);

  if (!status) return null;
  return (
    <p role="status" className="mt-4 inline-flex items-center gap-2 rounded-full bg-teal/25 px-3 py-1.5 text-xs font-bold text-ink">
      <CloudDownload aria-hidden className="size-4" />
      {status.saved >= status.total ? "Available offline on this device" : `${status.saved} of ${status.total} pages kept for offline reading`}
    </p>
  );
}

"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";

/**
 * A publisher's image, loaded directly from the publisher (keeps them as the
 * source). Some sites refuse embedding or return a web page instead of an
 * image, so on error this falls back to the halftone placeholder.
 */
export function PublisherImage({
  src,
  className,
  imgClassName,
}: {
  src: string | null;
  className?: string;
  imgClassName?: string;
}) {
  const [failed, setFailed] = useState(false);
  const show = src && !failed;
  return (
    <div className={cn("relative overflow-hidden bg-teal", className)}>
      {show ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt=""
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className={cn("size-full object-cover", imgClassName)}
        />
      ) : (
        <div aria-hidden className="halftone absolute inset-0 text-ink/25" />
      )}
    </div>
  );
}

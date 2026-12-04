"use client";

import { useState } from "react";

export default function Share({ url, title }: { url: string; title: string }) {
  const [copied, setCopied] = useState(false);
  const u = encodeURIComponent(url);
  return (
    <div className="share">
      <span className="muted">გაზიარება:</span>
      <a href={`https://www.facebook.com/sharer/sharer.php?u=${u}`} target="_blank" rel="noopener" aria-label={`Facebook: ${title}`}>
        Facebook
      </a>
      <a href={`https://www.linkedin.com/sharing/share-offsite/?url=${u}`} target="_blank" rel="noopener" aria-label={`LinkedIn: ${title}`}>
        LinkedIn
      </a>
      <button
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(url);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
          } catch {
            /* clipboard blocked */
          }
        }}
      >
        {copied ? "დაკოპირდა ✓" : "ბმულის კოპირება"}
      </button>
    </div>
  );
}

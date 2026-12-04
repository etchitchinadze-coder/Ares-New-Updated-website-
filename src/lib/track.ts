"use client";

type Params = Record<string, string | number | undefined>;
declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
    fbq?: (...args: unknown[]) => void;
    dataLayer?: unknown[];
  }
}

/** GA4 event (no-op when GA is not configured). */
export function gaEvent(name: string, params: Params = {}) {
  window.gtag?.("event", name, params);
}

/** Meta Pixel standard event (no-op when the pixel is not configured). */
export function pixelEvent(name: string, params: Params = {}) {
  window.fbq?.("track", name, params);
}

const UTM_KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content", "gclid", "fbclid"];
const STORE = "ares_utm";

/** Saves UTM / click IDs from the landing URL (first and last touch) so the form can send them. */
export function persistUtm() {
  try {
    const q = new URLSearchParams(window.location.search);
    const found: Record<string, string> = {};
    for (const k of UTM_KEYS) {
      const v = q.get(k);
      if (v) found[k] = v.slice(0, 200);
    }
    if (Object.keys(found).length === 0) return;
    const now = { ...found, landing: window.location.pathname, ts: new Date().toISOString() };
    const prev = JSON.parse(localStorage.getItem(STORE) || "null");
    localStorage.setItem(STORE, JSON.stringify({ first: prev?.first ?? now, last: now }));
  } catch {
    /* storage unavailable */
  }
}

export function readUtm(): Record<string, string> {
  try {
    const s = JSON.parse(localStorage.getItem(STORE) || "null");
    if (!s) return {};
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(s.last ?? {})) out[k] = String(v);
    for (const [k, v] of Object.entries(s.first ?? {})) out[`first_${k}`] = String(v);
    return out;
  } catch {
    return {};
  }
}

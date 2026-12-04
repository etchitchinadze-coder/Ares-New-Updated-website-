import { NextResponse } from "next/server";

export const runtime = "nodejs";

// Best-effort rate limit per IP (per serverless instance): 5 requests / 10 minutes.
const hits = new Map<string, number[]>();
function limited(ip: string) {
  const now = Date.now(), win = 10 * 60 * 1000;
  const list = (hits.get(ip) ?? []).filter((t) => now - t < win);
  list.push(now);
  hits.set(ip, list);
  if (hits.size > 5000) hits.clear();
  return list.length > 5;
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const clip = (v: unknown, n = 200) => String(v ?? "").slice(0, n);
const TYPES = ["საცხოვრებელი", "ოფისი", "კომერციული", "სასტუმრო", "საგანმანათლებლო", "სამრეწველო / საწყობი", "სახლი / ვილა", "სხვა"];
// Extra fields of the detailed object form (/contact). Free text is clipped; choices are passed through clipped.
const EXTRA: [string, string, number][] = [
  ["email", "ელფოსტა", 160],
  ["role", "როლი", 60],
  ["city", "ქალაქი / მისამართი", 200],
  ["area", "ფართობი, მ²", 30],
  ["floors", "სართულები", 30],
  ["stage", "ეტაპი", 80],
  ["scope", "სამუშაოს სახე", 60],
  ["timing", "დაწყება", 40],
  ["message", "დამატებითი ინფორმაცია", 2000],
];

export async function POST(req: Request) {
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }

  // Honeypot + too-fast submissions: pretend success, send nothing.
  if (clip(body.website) || Number(body.elapsed ?? 0) < 1500) return NextResponse.json({ ok: true });

  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "unknown";
  if (limited(ip)) return NextResponse.json({ ok: false, error: "rate_limited" }, { status: 429 });

  const name = clip(body.name, 120).trim();
  const phone = clip(body.phone, 30).trim();
  const digits = phone.replace(/\D/g, "");
  if (name.length < 2 || !/^995\d{9}$/.test(digits)) return NextResponse.json({ ok: false, error: "invalid" }, { status: 400 });
  const company = clip(body.company, 160).trim();
  const objectType = TYPES.includes(clip(body.objectType)) ? clip(body.objectType) : "სხვა";
  const page = clip(body.page, 200);
  const form = body.form === "object" ? "object" : "consultation";
  const extra = Object.fromEntries(EXTRA.map(([k, , n]) => [k, clip(body[k], n).trim()]).filter(([, v]) => v));
  const needs = Array.isArray(body.needs) ? body.needs.slice(0, 8).map((x) => clip(x, 60)).join(", ") : "";
  const utm = typeof body.utm === "object" && body.utm ? (body.utm as Record<string, unknown>) : {};
  const utmRows = Object.entries(utm)
    .slice(0, 20)
    .map(([k, v]) => `<tr><td>${esc(clip(k, 40))}</td><td>${esc(clip(v))}</td></tr>`)
    .join("");

  const lead = { form, name, phone, company, objectType, needs, ...extra, page, utm, ip, at: new Date().toISOString() };
  const key = process.env.RESEND_API_KEY;
  const to = process.env.FORM_TO_EMAIL || "info@ares.ge";
  const from = process.env.FORM_FROM_EMAIL;

  if (!key || !from) {
    console.warn("[lead] email not configured; lead logged only", JSON.stringify(lead));
    // On the review URL the form still completes; on the live site a missing key is an error.
    if (process.env.SITE_LIVE === "true") return NextResponse.json({ ok: false, error: "not_configured" }, { status: 503 });
    return NextResponse.json({ ok: true, delivered: false });
  }

  const html = `<h2>${form === "object" ? "ახალი განაცხადი ობიექტზე" : "ახალი მოთხოვნა საიტიდან"}</h2>
<table cellpadding="6">
<tr><td>სახელი, გვარი</td><td><b>${esc(name)}</b></td></tr>
<tr><td>ტელეფონი</td><td><a href="tel:+${digits}">${esc(phone)}</a></td></tr>
<tr><td>კომპანია</td><td>${esc(company) || "—"}</td></tr>
<tr><td>ობიექტის ტიპი</td><td>${esc(objectType)}</td></tr>
${needs ? `<tr><td>სისტემები</td><td>${esc(needs)}</td></tr>` : ""}
${EXTRA.filter(([k]) => extra[k]).map(([k, label]) => `<tr><td>${label}</td><td>${esc(extra[k]).replace(/\n/g, "<br>")}</td></tr>`).join("")}
<tr><td>გვერდი</td><td>${esc(page)}</td></tr>
${utmRows}
</table>`;

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from, to: [to], subject: `${form === "object" ? "განაცხადი ობიექტზე" : "ახალი მოთხოვნა"}: ${name} (${objectType}${extra.city ? ", " + extra.city : ""})`, html }),
  });
  if (!res.ok) {
    console.error("[lead] resend failed", res.status, await res.text(), JSON.stringify(lead));
    return NextResponse.json({ ok: false, error: "send_failed" }, { status: 502 });
  }
  console.info("[lead] delivered", JSON.stringify({ ...lead, phone: "***" }));
  return NextResponse.json({ ok: true, delivered: true });
}

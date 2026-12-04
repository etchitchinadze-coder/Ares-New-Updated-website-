# GO LIVE: moving ares.ge to the new site

> The domain is switched only after the explicit command **„გაალაივე“**. Until then the new site lives only at `https://ares-v2.vercel.app` (or whatever URL Vercel assigned) and is `noindex`.
>
> The old site's repository and Vercel project are never edited. During go-live the only change is that the **domain** moves from the old project to `ares-v2`. The old project stays deployed, untouched, so rollback takes one step.

---

## 0. Before go-live (checklist)

- [ ] ARES has reviewed the copy on the vercel.app URL: service pages, blog posts, project types (Thalasa = residential, AIA Plaza = commercial).
- [ ] Phone number +995 595 555 335 and info@ares.ge confirmed.
- [ ] Social links in `src/lib/site.ts` replaced with the real Facebook / Instagram / LinkedIn URLs.
- [ ] Resend: `ares.ge` domain verified (Resend → Domains → Add → add the DNS records it shows), API key created.
- [ ] GA4 measurement ID and Meta Pixel ID ready.
- [ ] Old-site URLs that get traffic or backlinks listed (e.g. from Google Search Console → Pages). For each one that doesn't exist on the new site, add a 301 redirect in `next.config.ts` → `redirects()`.

## 1. Environment variables on the new project

Vercel → team **ARES** → project **ares-v2** → **Settings → Environment Variables**. Set these for **Production**:

| name | value |
|---|---|
| `SITE_LIVE` | `true` |
| `NEXT_PUBLIC_SITE_URL` | `https://ares.ge` |
| `NEXT_PUBLIC_GA_ID` | `G-…` |
| `NEXT_PUBLIC_META_PIXEL_ID` | `…` |
| `RESEND_API_KEY` | `re_…` (mark as Sensitive) |
| `FORM_FROM_EMAIL` | `ARES ვებსაიტი <web@ares.ge>` |
| `FORM_TO_EMAIL` | `info@ares.ge` |

Then go to **Deployments** → latest production deployment → **⋯ → Redeploy**. Env changes take effect only after a redeploy.

> `SITE_LIVE=true` removes noindex. Set it only now, right before the domain moves, never earlier.

## 2. Move the domain

### Case A: the old project is in the same Vercel account/team (most likely)

1. Vercel → **old project** → **Settings → Domains**. Note exactly what is there (`ares.ge`, `www.ares.ge`, which one redirects to which). Change nothing else in the old project.
2. Vercel → **ares-v2** → **Settings → Domains → Add** → `ares.ge`. Vercel will say the domain is assigned to another project and offer to **move** it. Confirm.
3. Repeat for `www.ares.ge`. Set it to **Redirect to ares.ge (308)**, or mirror whatever the old project did.
4. Wait for both domains to show **Valid Configuration** (usually seconds, since DNS already points to Vercel).

**DNS:** no change needed. The records (`A 76.76.21.21` / `CNAME cname.vercel-dns.com`, or Vercel nameservers) stay the same, because only the project behind the domain changes.

### Case B: the old project is in a different Vercel account

1. In the **other** account: old project → **Settings → Domains** → remove `ares.ge` and `www.ares.ge`. The old site goes offline here, so do step 2 right away.
2. In the ARES account: **ares-v2 → Settings → Domains → Add** both domains. If Vercel asks to verify ownership, add the `TXT _vercel…` record it shows at the DNS provider.
3. If DNS is not on Vercel nameservers, check that `ares.ge` → `A 76.76.21.21` and `www` → `CNAME cname.vercel-dns.com`.

### Case C: the old site is not on Vercel

At the DNS provider, point `ares.ge` → `A 76.76.21.21` and `www` → `CNAME cname.vercel-dns.com`. Before that, add both domains in **ares-v2 → Settings → Domains**. To speed up the switch and a possible rollback, lower the TTL to 300 a day in advance.

## 3. Check right after the switch (10 minutes)

- `https://ares.ge` opens the new site, and `https://www.ares.ge` redirects to it. The certificate is valid.
- View source: there is **no** `<meta name="robots" content="noindex">`. `https://ares.ge/robots.txt` shows `Allow: /` and the sitemap.
- Submit the consultation form with a test lead. The email arrives at info@ares.ge, and GA4 → Realtime shows `generate_lead`.
- Google Search Console → property `ares.ge` → **Sitemaps** → add `https://ares.ge/sitemap.xml`.

## 4. Rollback (if something is wrong)

The old project was never changed, so rollback = move the domain back:

- **Case A:** Vercel → **old project → Settings → Domains → Add** `ares.ge` (and `www.ares.ge`) → confirm **move**. Restore the same redirect setup you noted in step 2.1. The old site is back within seconds.
- **Case B:** remove the domains from ares-v2, then add them again in the other account's old project.
- **Case C:** put the old DNS records back at the DNS provider.

Afterwards, set `SITE_LIVE=false` on ares-v2 and redeploy, so the vercel.app copy doesn't get indexed.

Rollback of a bad *new-site* deploy only (domain stays): **ares-v2 → Deployments** → pick the previous good deployment → **⋯ → Promote to Production** (Instant Rollback).

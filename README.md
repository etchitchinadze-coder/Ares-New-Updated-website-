# ARES Holding — website v2

Next.js (App Router, TypeScript) + Tailwind v4, deployed on Vercel. Content lives in Markdown files in `content/`. No database and no external CMS. Every change is a commit, and Vercel redeploys automatically.

- Language: Georgian (`lang="ka"`). URLs and components are ready for an `/en` version later.
- Spec: `ares-v2-assets/SITE_SPEC.md`. Mockups: `ares-v2-assets/mockup/`.

## Run locally

```bash
npm install
cp .env.example .env.local   # fill in what you need
npm run dev                  # http://localhost:3000  (add --webpack if Turbopack crashes)
npm run build && npm start   # production check
```

## Editing content (CMS guide)

All content is in plain text files. Edit them on GitHub in the browser: open the file → ✏️ → "Commit changes". The site updates about 1 minute later.

### Projects: `content/projects/*.md`

1. Copy `content/projects/_TEMPLATE.md` and give it a Latin name, e.g. `gldani-residence.md`. The file name becomes the URL: `/projects/gldani-residence`.
2. Fill in the fields at the top:

| field | meaning |
|---|---|
| `title` | project name |
| `city` | city (shown on the tile and in the page title) |
| `year`, `clientType` | optional |
| `types` | `residential`, `commercial`, `education` (filters on /projects) |
| `systems` | `mech`, `plumb`, `elec`, `fire`: which ARES systems were done |
| `cover` | main photo. Upload it to `public/img/` and write `/img/name.jpg` |
| `gallery` | list of photos for the lightbox, e.g. `[/img/a.jpg, /img/b.jpg]` |
| `order` | lower number = shown earlier. The homepage shows the first 5 |
| `draft: true` | hides the project on the live site |

3. Optional: write the scope of work under the `---` line in normal text.

Photos: JPG, at least 1600 px wide. They are shown in black and white automatically, and Next.js resizes and converts them to WebP/AVIF on the fly. `npm run images` re-optimises the originals in `ares-v2-assets/img/`.

### Blog posts: `content/blog/*.md`

1. Copy `content/blog/_TEMPLATE.md`. The file name becomes the URL slug (Latin letters).
2. Fields: `title`, `category` (`bim`, `ventilation`, `water`, `electrical`, `fire`, `general`), `date` (YYYY-MM-DD), `excerpt`, `cover`. Optional: `readTime`, `featured`, `metaTitle`, `metaDescription`, `systems`, `draft`.
3. The body is Markdown:
   - `## Heading` (appears in the table of contents)
   - `### Subheading`
   - `- list`
   - `> quote`
   - `![alt](/img/x.jpg "caption")`
   - tables
4. The newest post with `featured: true` is shown large on the homepage. Every post gets its own share image (title + system symbol) automatically.

### Careers: `content/careers/*.md`

Empty for now, so /career shows the "send your CV" block only. To add a vacancy, create a file with `title`, `type` (e.g. სრული განაკვეთი) and `location`, and put the description in the body.

### Company page: team and licences

`src/app/company/page.tsx` has two arrays at the top, `TEAM` and `LICENCES`. They are empty, so those sections are hidden. Add entries (photos in `public/img/team/`, PDFs in `public/docs/`) and the sections appear.

### Fixed texts, phone, social links

`src/lib/site.ts` holds the phone number, email, social links (**currently placeholders**), the 4 systems and the navigation. The service pages' copy is in `src/lib/services.ts`. The homepage section copy is in `src/components/home/Sections.tsx`.

## Hero: scroll image sequence

The hero is a canvas that scrubs through 360 frames while you scroll (700vh section, sticky stage).

- `public/hero/d/000–359.webp`: landscape, 1600×900 (desktop and landscape tablets)
- `public/hero/m/000–359.webp`: portrait, 900×1600 (phones and portrait tablets). A recomposition, not a crop: the scene sits on top, the enlarged captions below, and an end card at the finish
- `public/hero/poster-*.jpg`: first and last frames. The last frame is the static image shown when the user prefers reduced motion

To regenerate everything from a new video (needs `npm install`, which brings ffmpeg-static and sharp):

```bash
node scripts/extract-frames.mjs path/to/video.mp4
node scripts/compose-mobile.mjs path/to/video.mp4
```

Then run `node scripts/patch-endcard.mjs`. It rewrites the first slogan line baked into the video's end card to „თქვენი საიმედო საინჟინრო პარტნიორი“, and it skips frames that are already patched. Then increase `V` in `src/components/HeroSequence.tsx`. Frames are cached as immutable, so without a new `V`, returning visitors would keep seeing the old frames.

(`npm run frames` runs both on the default path `ares-v2-assets/source/ARES_MEP_4_sistema_branded_4K.mp4`. That folder is git-ignored, so copy the video there first.)

`compose-mobile.mjs` has caption regions and frame windows tuned to the current video (`ARES_MEP_4_sistema_branded_4K.mp4`). A new video with a different layout needs those numbers adjusted. The BIM band video is `public/video/ares-mep-1080p.mp4`.

## Environment variables

| name | where | notes |
|---|---|---|
| `SITE_LIVE` | Vercel | `false` = noindex (meta + `X-Robots-Tag` + robots.txt disallow). Set it to `true` **only** at go-live |
| `NEXT_PUBLIC_SITE_URL` | Vercel | canonical / sitemap / OG base. The vercel.app URL now, `https://ares.ge` at go-live |
| `NEXT_PUBLIC_GA_ID` | Vercel | GA4 measurement ID. The script loads only if set |
| `NEXT_PUBLIC_META_PIXEL_ID` | Vercel | Meta Pixel. The script loads only if set |
| `RESEND_API_KEY` | Vercel (secret) | consultation form email delivery |
| `FORM_FROM_EMAIL` | Vercel | sender on a domain verified in Resend, e.g. `ARES ვებსაიტი <web@ares.ge>` |
| `FORM_TO_EMAIL` | Vercel | recipient, default `info@ares.ge` |

Never commit real values. `.env*` is git-ignored except `.env.example`.

## Analytics events

- `generate_lead` (GA4) + `Lead` (Meta): when the consultation form is submitted successfully. Parameters: object type, form, page.
- `click_call` / `click_email` (GA4) + `Contact` (Meta): clicks on any `tel:` / `mailto:` link.
- UTM parameters and gclid/fbclid are kept in localStorage (first and last touch) and sent with the form.

## Consultation form

`POST /api/lead` validates the name and a Georgian mobile number (+995 5XX…). It also has a honeypot field, a minimum fill time and a limit of 5 submissions per 10 minutes per IP. Leads are emailed via Resend. Without a key, the lead is only written to the server log (fine on preview). When `SITE_LIVE=true` and no key is set, the API returns an error so leads are never silently lost.

## Structure

```
content/            projects, blog, careers (Markdown)
public/hero/        scroll sequence frames
public/brand/       logos and the official MEPF symbols (unmodified)
scripts/            frame extraction, mobile composition, image optimisation
src/app/            routes: /, /projects, /projects/[slug], /blog, /blog/[slug], /services/[slug], /company, /career, 404, sitemap, robots, api/lead
src/components/     header, footer, hero, form, home sections
src/lib/            site constants, content loader, service copy, tracking
```

Going live: see [GO_LIVE.md](GO_LIVE.md).

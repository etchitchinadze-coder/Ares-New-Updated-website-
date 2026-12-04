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

## Hero film

The hero plays the film system by system. One scroll (wheel, swipe, arrow key) plays it to the next resting point and stops there. The page stays put until the end card, then scrolls on normally. Scrolling up plays back to the previous point, using a reversed copy of the film. The resting points are `STOPS` / `MOBILE_STOPS` in `src/components/HeroSequence.tsx`.

Files in `public/hero/`:

- `hero-1440*.mp4`: 2560×1440, for desktop and large screens. `hero-720*.mp4`: 1280×720 (H.264 only), for small landscape screens.
- `hero-m*.mp4`: 1080×2160 for phones. This is a close-up cut taken pixel for pixel from the 4K source, panning with the building. It ends before the end card. On phones the intro headline, the system names and the end card are set as text.
- Each film comes in HEVC (`-hevc`) and H.264 (no suffix), each forward and reversed (`-rev`). The browser takes HEVC where it decodes it smoothly (Safari, iPhone, and Chrome/Edge with hardware support) and H.264 everywhere else. Every file stays just under 9.6 MB, the limit for GitHub's web upload, at the highest bitrate that fits (two-pass).
- `poster-first.jpg`, `poster-last.jpg`, `poster-m-first.jpg`, `poster-m-last.jpg`: the first and last frames. The last frame is the static picture shown when the visitor prefers reduced motion.

To rebuild from the source video (needs `npm install` for ffmpeg-static and sharp; copy the 4K video to `ares-v2-assets/source/ARES_MEP_4_sistema_branded_4K.mp4`, a git-ignored folder):

```bash
npm run hero          # desktop films and posters
npm run hero:mobile   # phone films and posters
```

`npm run hero` also rewrites the first slogan line baked into the end card to „თქვენი საიმედო საინჟინრო პარტნიორი“. That step is tuned to the current video.

After changing the films, increase `V` in `src/components/HeroSequence.tsx`. The files are cached as immutable, so without a new `V` returning visitors would keep seeing the old ones.

The BIM band video is `public/video/ares-mep-1080p.mp4`.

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
public/hero/        hero films and posters
public/brand/       logos and the official MEPF symbols (unmodified)
scripts/            hero film builds, image optimisation
src/app/            routes: /, /services, /contact, /projects, /projects/[slug], /blog, /blog/[slug], /services/[slug], /company, /career, 404, sitemap, robots, api/lead
src/components/     header, footer, hero, form, home sections
src/lib/            site constants, content loader, service copy, tracking
```

Going live: see [GO_LIVE.md](GO_LIVE.md).

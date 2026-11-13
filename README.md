# ⭐ STARNOTES — by STARSAHIL

**Learn. Write. Achieve.**

Chapter-wise, unit-wise **HD handwritten notes** for **B.Tech 1st Semester** students across India.
Installable PWA · real SMS OTP sign-in · in-app PDF reader · full admin panel.

---

## What is in this repository

| Path | What it is |
|---|---|
| `index.html`, `css/`, `js/` | The complete application (vanilla ES modules, no build step) |
| `js/db.js` | Data layer — Supabase in live mode, sample catalogue in preview mode |
| `js/reader.js` | PDF reader: zoom, fit-to-width, full screen, page jump, resume, download |
| `js/admin.js` | STARSAHIL admin panel |
| `supabase/schema.sql` | Tables, RLS policies, RPCs, storage buckets |
| `supabase/seed.sql` | The 6 main subject cards + extra subject |
| `sw.js`, `manifest.webmanifest` | Progressive Web App (installable, offline shell) |
| `capacitor.config.json`, `.github/workflows/android.yml` | Android APK build |

---

## 1. Connect the backend (10 minutes, free)

1. Create a project at **supabase.com** (free tier is enough to launch).
2. **SQL Editor → New query** → paste all of `supabase/schema.sql` → **Run**.
3. Run `supabase/seed.sql` the same way.
4. **Authentication → Providers → Phone** → enable it and connect an SMS provider
   (Twilio, MessageBird, Vonage or Textlocal — Supabase walks you through the credentials).
   This is what makes the OTP real. There is no fake OTP anywhere in this app.
5. **Authentication → URL configuration** → set *Site URL* to your deployed URL and add it to *Redirect URLs*.
6. **Settings → API** → copy **Project URL** and the **anon public** key.
7. Open the app → **Profile → Backend setup** → paste both → **Save & reload**
   (or hard-code them in `js/config.js`).

> The anon key is a public browser key. It is safe to ship because every table is protected by
> Row Level Security. **Never** put the `service_role` key in the frontend.

### Make yourself the administrator

Sign in once with your own phone number, then in **SQL Editor**:

```sql
update public.profiles set role = 'admin' where phone = '+919876543210';
```

Reload the app — **Admin panel** appears in your profile. Nobody can grant themselves this role
from the browser: a database trigger rejects any role change that is not made by an existing admin.

---

## 2. Deploy publicly

**GitHub Pages** (free, this repo is already wired for it):

1. Push the repo to GitHub.
2. **Settings → Pages → Build and deployment → GitHub Actions**.
3. The included `.github/workflows/pages.yml` publishes on every push to `main`.
4. Your app is live at `https://<username>.github.io/<repo>/`.

Netlify / Vercel / Cloudflare Pages work too — it is a static site, publish directory = repository root.

---

## 3. Build the Android APK

The app is a PWA, so the APK is a thin native shell around the same code (no duplication).

**Option A — GitHub Actions (recommended, no local Android SDK needed)**

1. Push to `main` (or run the workflow manually from the **Actions** tab).
2. `.github/workflows/android.yml` builds `starnotes-debug.apk` and attaches it as a downloadable artifact.

**Option B — on your own machine**

```bash
npm install
npx cap add android
npx cap sync android
cd android && ./gradlew assembleDebug
# → android/app/build/outputs/apk/debug/app-debug.apk
```

**Option C — zero setup:** open the live site in Chrome on Android → menu → **Install app**.
Same experience, no APK, no store review.

For a Play Store release you must sign the APK with your own keystore and build a **release**
variant — see `android/` after `npx cap add android`.

---

## 4. Admin panel

| Feature | Where |
|---|---|
| Add / edit / delete / reorder subjects | Admin → Subjects |
| Cover image per subject | Admin → Subjects → Edit |
| Add / edit / delete units | Admin → Units |
| Add / edit / delete chapters, publish / unpublish | Admin → Chapters |
| Upload HD PDF (subject → unit → chapter → file) | Admin → Upload PDF |
| Replace or delete a PDF, hide a note | Admin → Upload PDF → Library |
| Manage users, grant admin | Admin → Users |
| Downloads, popular chapters, statistics | Admin → Overview |

Uploads are byte-for-byte: no compression, no re-encoding, no page limit imposed by the app.
Page count and file size are read from the file itself and shown to students.

---

## 5. Branding

- Application name: **STARNOTES**
- Brand identity: **STARSAHIL**
- Tagline: **Learn. Write. Achieve.**
- Theme: navy `#061428` / `#0A1D3B`, gold `#D4AF37` / `#F2D98B`, white reading surface
- The STARSAHIL watermark repeats at low opacity on every screen (`css/app.css → .watermark`)
- Logo: `assets/logo.svg` (regenerate PNGs with any SVG rasteriser if you change it)

---

## 6. Security model

- Phone OTP is issued and verified by Supabase Auth — no client-side simulation.
- Every table has Row Level Security. Students read published content and only their own
  bookmarks, downloads, progress and views.
- `profiles.role` can only be changed by an existing administrator (DB trigger + RPC check).
- PDFs live in a **private** bucket and are served through short-lived signed URLs (1 hour).
- Admin writes are re-validated server-side; hiding the admin UI is not what protects the data.

---

## 7. Preview mode

With no backend configured the app runs a **read-only sample catalogue** so the interface can be
reviewed. Accounts are disabled, no OTP is simulated, and PDFs show an explanatory placeholder.
Connect Supabase to switch everything on.

---

© STARSAHIL · STARNOTES. Notes remain the property of their author.

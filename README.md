# DocPad

A calm, production-grade document workspace for schools and colleges. DocPad keeps every subject's **Assignments**, **Notes** and **Question Banks & PYQs** in one place, adds a PDF annotation studio, and gives every role its own console — without email, external storage or third-party services.

Built with **Next.js 15 (App Router)**, **TypeScript**, **Tailwind CSS** and **PDF.js**.

---

## Highlights

- **Four role-aware panels** — Administrator, Faculty, Class Representative and Student.
- **Minimal Acrobat / Linear / Notion aesthetic** — zinc surfaces, glass headers, compact typography, day/night theme persisted on `<html>`.
- **PDF studio** — PDF.js canvas with text layer, selection highlights, sticky notes, private/public visibility and page navigation.
- **Subject folders** — every subject has Assignments, Notes and Question Banks & PYQs, with file tables, uploader role badges, view counts and one-click downloads.
- **Class calendar** — mandatory, non-deletable deadlines published by faculty/CRs, plus private personal tasks.
- **Trending documents** — top two shown in the top bar, full leaderboard on `/trending`.
- **Zero external services** — JSON database on disk, local file uploads, HMAC-signed cookie sessions and scrypt password hashes.

---

## Quick start

Requirements: **Node.js 18.18+** (Node 20 LTS recommended).

```bash
npm install
npm run dev
```

Open <http://localhost:3000>. The database and demo PDFs are generated automatically on first request into `.data/`.

> On Windows PowerShell where `.ps1` scripts are disabled, use `npm.cmd install` and `npm.cmd run dev`.

### Demo accounts

| Role | Username | Password |
| --- | --- | --- |
| Administrator | `admin` | `admin123` |
| Faculty (CSE-3A) | `meera.rao` | `teacher123` |
| Faculty (CSE-5B) | `arjun.iyer` | `teacher123` |
| Class Representative (CSE-3A) | `rohan.verma` | `cr123` |
| Class Representative (CSE-5B) | `ishita.nair` | `cr123` |
| Student (CSE-3A) | `aarav.mehta` | `student123` |
| Student (CSE-3A) | `sara.khan` | `student123` |
| Student (CSE-5B) | `kabir.singh` | `student123` |
| Student (CSE-3A) | `diya.patel` | `student123` |

Demo passwords are **initial** passwords. Every account can change its own password from **Account settings**. Administrators and faculty can also reset passwords manually.

---

## What each role can do

### Administrator — `/admin`
- Create, remove and reset passwords for faculty, CRs and students.
- Create and remove sections with program, semester and code.
- Create and remove subjects inside any section.
- Browse every section and subject across the institution.
- No email is sent: initial passwords are generated or typed and copied privately.

### Faculty — `/teacher`
- Manage the roster of their own section: add/remove CRs and students, reset passwords.
- Upload PDFs to any subject folder in the section.
- Remove any document in the section.
- Publish and remove mandatory class deadlines.
- Publish annotations publicly or keep them private in the PDF studio.
- Read the faculty roster and class statistics.

### Class Representative — `/cr`
- Upload PDFs to any subject folder in the section.
- Remove only the files they uploaded.
- Publish class deadlines and remove their own deadlines.
- Browse the section roster (read-only).
- Annotations are **always private** — the server forces this, even if a public request is sent.

### Student — `/dashboard`, `/subjects`, `/viewer`
- View and download every PDF in their section.
- Highlight text and place sticky notes; private by default.
- See public faculty annotations automatically.
- Use the persistent mini calendar for mandatory deadlines and private personal tasks.
- Change their password and profile from **Account settings**.

---

## Permissions at a glance

| Action | Admin | Faculty | CR | Student |
| --- | :---: | :---: | :---: | :---: |
| Create sections | ✅ | — | — | — |
| Create subjects | ✅ | ✅ (own section) | — | — |
| Create accounts | ✅ | CR / student in own section | — | — |
| Upload PDFs | ✅ | ✅ own section | ✅ own section | — |
| Delete documents | ✅ | ✅ own section | own uploads | — |
| Publish deadlines | ✅ | ✅ own section | ✅ own section | — |
| Delete deadlines | ✅ | ✅ own section | own deadlines | — |
| Public annotations | ✅ | ✅ | — (forced private) | — (forced private) |
| Change own password | ✅ | ✅ | ✅ | ✅ |

---

## Project structure

```
app/
  (app)/                 authenticated shell (sidebar, topbar, right rail)
    dashboard/           overview + stats
    subjects/            subject grid and [subjectId] workspace
    trending/            download leaderboard
    viewer/[documentId]  full-screen PDF studio
    admin/               administrator console
    teacher/             faculty console
    cr/                  class representative console
    account/             profile, password, appearance, session
  api/                   auth, users, sections, subjects, documents, annotations,
                         deadlines, tasks
  login/                 split-screen sign-in with demo fillers

components/
  account/               account settings UI
  admin/                 admin panel + shared account/section/subject dialogs
  auth/                  login form
  calendar/              mini calendar with deadlines and personal tasks
  deadlines/             deadline publisher
  nav/                   breadcrumb context
  panels/                shared faculty/CR section console
  subjects/              subject cards, workspace, upload dialog
  ui/                    primitives: modal, toast, badges, avatar, empty state…
  viewer/                PDF.js studio

lib/
  api.ts                 JSON response helpers
  auth.ts                session signing, cookies, role guards
  constants.ts           category/role metadata, palettes, upload limits
  data.ts                server-side query helpers and view types
  db.ts                  file-backed JSON database + upload paths
  password.ts            scrypt hashing and password policy
  sample-pdf.ts          dependency-free demo PDF generator
  seed.ts                demo sections, users, subjects, documents, annotations
  types.ts               shared domain types
  utils.ts               formatting, dates, class names

middleware.ts            cookie-presence redirect for protected routes
scripts/copy-pdf-worker.mjs  copies the PDF.js worker into public/ on install
```

### Storage

| Path | Contents |
| --- | --- |
| `.data/db.json` | Entire database (sections, users, subjects, documents, annotations, deadlines, tasks). |
| `.data/uploads/` | Uploaded and seeded PDF files. |
| `.data/session-secret` | Auto-generated HMAC secret for session cookies. |

`.data/` is gitignored. To reset the workspace completely, stop the server and delete `.data/`, then restart — the demo database is re-seeded.

Set `AUTH_SECRET` in the environment to use a fixed session-signing secret instead of the generated file:

```bash
# .env.local
AUTH_SECRET=replace-with-a-long-random-string
```

---

## How it works

### Authentication
- Login verifies an **scrypt** hash (`scrypt:salt:hash`) with `crypto.timingSafeEqual`.
- A signed token containing the user id and expiry is stored in the HTTP-only `docpad_session` cookie (HMAC-SHA256, 7-day TTL).
- Server components call `requireUser()` / `requireRole([...])`; middleware only performs a fast cookie-presence redirect.
- The edge middleware intentionally keeps the cookie name inline so it never imports the Node-only auth module.

### Documents and downloads
- Uploads go through `POST /api/documents` as `multipart/form-data`; files are limited to 25 MB and PDFs only.
- Files are served by `GET /api/documents/[id]/file`, which checks section access. Opening the viewer records a view (`?mode=download` increments downloads).
- Deletion removes the database record, every annotation for the document, and the file on disk.

### Annotations
- Highlights store normalised rectangles (`0–1`) per page so they scale with zoom; sticky notes store a normalised anchor.
- Visibility is per annotation: faculty and admin can toggle public/private; CR and student annotations are forced private server-side.
- Students see their own annotations plus every public annotation in the section.

### Calendar
- Deadlines are section-scoped and mandatory; only faculty/admin (or the creator) can remove them.
- Personal tasks are scoped to `userId` and editable only by their owner.
- The same calendar component powers the top-bar popover, the right rail and the panel deadline views.

### Theme
- A tiny inline script in `app/layout.tsx` applies `localStorage.docpad-theme` before paint to avoid a flash.
- The theme provider toggles the `dark` class on `<html>`; Tailwind's `darkMode: "class"` drives every surface.

---

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the development server. |
| `npm run build` | Type-check, lint and create an optimized production build. |
| `npm start` | Serve the production build. |
| `npm run postinstall` | Copy the PDF.js worker into `public/`. |

The PDF.js worker is copied by `scripts/copy-pdf-worker.mjs` and served from `/pdf.worker.min.mjs`. If the viewer canvas stays blank after an install, re-run `npm run postinstall`.

The studio caches the in-flight PDF.js document per document id (`components/viewer/pdf-studio.tsx`). This keeps a single file request alive across React StrictMode remounts; cached documents are disposed shortly after the viewer unmounts.

---

## Notes and limitations

- This is a **single-node** app: the JSON database and uploads live on the local filesystem. For multi-instance deployment, replace `lib/db.ts` with a real database and object storage.
- Writes are serialized in-process; JSON writes use a temporary file + atomic rename.
- There is no email service by design — accounts are created with manually assigned passwords.
- Seed PDFs are generated locally by `lib/sample-pdf.ts`, so there are no binary fixtures in the repository.
- Session tokens are signed, not encrypted; they contain only a user id and expiry.

---

## Verification

```bash
npx tsc --noEmit
npm run build
```

Both commands pass on the current codebase. Manual smoke-test checklist:

1. Sign in as each demo role and confirm the sidebar shows the correct console.
2. Upload a PDF as faculty, then open it in the viewer.
3. Highlight text, add a sticky note, toggle public/private (faculty), reload and confirm annotations persist.
4. Download a file from a subject table and confirm the download count increases.
5. Add a personal task and publish a deadline; confirm the mini calendar shows both and students cannot delete the deadline.
6. Change a password from Account settings, sign out and sign back in with the new password.

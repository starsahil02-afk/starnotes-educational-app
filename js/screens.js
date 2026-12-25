/* ============================================================
   STARNOTES · screens
   ============================================================ */

import * as DB from "./db.js";
import {
  icon, esc, fmtBytes, fmtDate, relTime, toast, subjectCard, noteRow, chapterRow,
  emptyState, skeletons, openModal, closeModal,
} from "./ui.js";
import { BRAND, getConfig, isConfigured, saveConfig, clearConfig } from "./config.js";
import { openReader } from "./reader.js";

const previewBanner = () =>
  DB.isPreview()
    ? `<div class="notice" style="margin-bottom:16px">
         ${icon("shield")}
         <div><b>Preview catalogue.</b> The backend is not connected yet, so the sample subjects below are
         read-only and accounts are disabled. Open <b>Profile → Backend setup</b> to connect Supabase and
         switch on real phone OTP, uploads and downloads.</div>
       </div>`
    : "";

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

function searchBar(value = "") {
  return `<form class="searchbar" id="search-form" role="search">
    ${icon("search")}
    <input id="search-input" name="q" type="search" placeholder="Search subject, unit, chapter or topic…"
      value="${esc(value)}" autocomplete="off" aria-label="Search notes" />
    <button class="searchbar__go" type="submit">Search</button>
  </form>`;
}

/* ============================ HOME ============================ */
export async function home(ctx) {
  const [subjects, stats, recent, popular, viewed, bookmarks, downloads] = await Promise.all([
    DB.listSubjects(),
    DB.subjectStats(),
    DB.recentNotes(5),
    DB.popularNotes(5),
    DB.recentlyViewed(4),
    DB.listBookmarks().catch(() => []),
    DB.listDownloads().catch(() => []),
  ]);

  const main = subjects.filter((s) => !s.is_extra);
  const extra = subjects.filter((s) => s.is_extra);
  const totalChapters = Object.values(stats).reduce((a, s) => a + (s.chapters || 0), 0);
  const name = ctx.profile?.full_name?.trim() || "Student";
  const firstName = name.split(" ")[0];
  const isAdmin = ctx.profile?.role === "admin";

  const html = `
  ${previewBanner()}
  <section class="hero">
    <span class="twinkle" style="top:16px;right:120px"></span>
    <span class="twinkle" style="top:54px;right:40px;animation-delay:1.2s"></span>
    <span class="twinkle" style="bottom:22px;right:170px;animation-delay:2.1s"></span>
    <div class="hero__eyebrow">${BRAND.programme} · ${BRAND.semester}</div>
    <h1>${greeting()}, ${esc(firstName)}.</h1>
    <p>Your chapter-wise handwritten notes, in HD, always with you. Learn. Write. Achieve.</p>
    <div class="hero__stats">
      <div class="hero__stat"><b>${subjects.length}</b><span>Subjects</span></div>
      <div class="hero__stat"><b>${totalChapters}</b><span>Chapters</span></div>
      <div class="hero__stat"><b>${Object.values(stats).reduce((a, s) => a + (s.notes || 0), 0)}</b><span>Note sets</span></div>
    </div>
    <img class="hero__star" src="assets/logo.svg" alt="" aria-hidden="true" />
  </section>

  ${searchBar()}

  <div class="section-title">
    <div><span class="eyebrow">Semester 1</span><h2>Main Subjects</h2></div>
    <a href="#/subjects">View all</a>
  </div>
  <div class="grid grid--subjects">
    ${main.map((s) => subjectCard(s, stats[s.id])).join("")}
  </div>

  ${extra.length ? `
  <div class="section-title">
    <div><span class="eyebrow">Optional</span><h2>Extra Subject</h2></div>
  </div>
  <div class="grid grid--subjects">
    ${extra.map((s) => subjectCard(s, stats[s.id])).join("")}
  </div>` : ""}

  ${isAdmin ? `
  <div class="section-title">
    <div><span class="eyebrow">Fresh uploads</span><h2>Recently Uploaded Notes</h2></div>
    <a href="#/subjects">Browse</a>
  </div>
  <div class="row-list">${recent.length ? recent.map(noteRow).join("") : emptyState("No notes yet", "Notes uploaded by the administrator will appear here.", "pdf")}</div>

  <div class="section-title">
    <div><span class="eyebrow">Most read</span><h2>Popular Notes</h2></div>
  </div>
  <div class="row-list">${popular.length ? popular.map(noteRow).join("") : emptyState("Nothing popular yet", "Downloads will rank your classmates' favourites here.", "chart")}</div>
` : ""}
  ${viewed.length ? `
  <div class="section-title"><div><span class="eyebrow">Pick up again</span><h2>Recently Viewed Chapters</h2></div></div>
  <div class="row-list">${viewed.map(chapterRow).join("")}</div>` : ""}

  <div class="section-title">
    <div><span class="eyebrow">Saved</span><h2>My Bookmarks</h2></div>
    <a href="#/bookmarks">All</a>
  </div>
  <div class="row-list">${bookmarks.length ? bookmarks.slice(0, 3).map(chapterRow).join("") : emptyState("No bookmarks yet", "Tap the bookmark icon on any chapter to save it here.", "bookmark")}</div>

  <div class="section-title">
    <div><span class="eyebrow">Offline ready</span><h2>My Downloads</h2></div>
    <a href="#/downloads">All</a>
  </div>
  <div class="row-list">${downloads.length ? downloads.slice(0, 3).map(noteRow).join("") : emptyState("No downloads yet", "Downloaded PDFs are listed here for quick access.", "download")}</div>

  <div class="section-title"><div><span class="eyebrow">Account</span><h2>Profile</h2></div></div>
  <a class="card card--pad" href="#/profile" style="display:flex;align-items:center;gap:14px">
    <div class="row__icon" style="width:46px;height:46px">${icon("users")}</div>
    <div style="flex:1">
      <div style="font-weight:700;font-size:14px">${esc(name)}</div>
      <div class="tiny muted">${esc(ctx.profile?.phone || (DB.isPreview() ? "Preview mode" : "Signed in"))}</div>
    </div>
    <span class="row__chev">${icon("chev")}</span>
  </a>
  ${footer()}`;

  return { html, tab: "home" };
}

function footer() {
  return `<div class="site-foot">
    <b>STARSAHIL</b> · STARNOTES<br/>
    Learn. Write. Achieve.<br/>
    <a href="#/privacy">Privacy</a> · <a href="#/terms">Terms</a> · v1.0.0
  </div>`;
}

/* ========================== SUBJECTS ========================== */
export async function subjects(ctx) {
  const [list, stats] = await Promise.all([DB.listSubjects(), DB.subjectStats()]);
  const main = list.filter((s) => !s.is_extra);
  const extra = list.filter((s) => s.is_extra);
  return {
    tab: "subjects",
    html: `
    ${previewBanner()}
    <div class="section-title" style="margin-top:4px">
      <div><span class="eyebrow">${BRAND.programme} · ${BRAND.semester}</span><h2>All Subjects</h2></div>
    </div>
    ${searchBar()}
    <div class="section-title"><div><h2>Main Subjects</h2></div></div>
    <div class="grid grid--subjects">${main.map((s) => subjectCard(s, stats[s.id])).join("")}</div>
    ${extra.length ? `<div class="section-title"><div><span class="eyebrow">Optional</span><h2>Extra Subject</h2></div></div>
    <div class="grid grid--subjects">${extra.map((s) => subjectCard(s, stats[s.id])).join("")}</div>` : ""}
    ${footer()}`,
  };
}

/* =========================== SUBJECT ========================== */
export async function subject(ctx, id) {
  const s = await DB.getSubject(id);
  if (!s) return { html: notFound("Subject not found") };
   const isAdmin = ctx.profile?.role === "admin";
let hasAccess = isAdmin;

if (!isAdmin) {
  try {
    hasAccess = await DB.hasPurchasedSubject(id);
  } catch (error) {
    console.error("Purchase check failed:", error);
    hasAccess = false;
  }
}
  if (!hasAccess) {
    return {
      tab: "subjects",
      html: `
        <a class="btn btn--ghost btn--sm" href="#/subjects">
          ${icon("back")} All subjects
        </a>
        <div class="card card--pad" style="margin-top:16px;text-align:center">
          <h2>${esc(s.name)}</h2>
          <p class="muted">Unlock this subject to access all units, chapters and notes.</p>
          <h2>₹50</h2>
          <button class="btn btn--primary btn--block"
            data-action="checkout-subject"
            data-id="${esc(s.id)}"
            data-name="${esc(s.name)}">
            Unlock Subject · Pay ₹50
          </button>
        </div>
        ${footer()}`
    };
  }
  const [units, chapters] = await Promise.all([DB.listUnits(id), DB.listChapters(id)]);
  const byUnit = new Map();
  units.forEach((u) => byUnit.set(u.id, []));
  chapters.forEach((c) => {
    if (!byUnit.has(c.unit_id)) byUnit.set(c.unit_id, []);
    byUnit.get(c.unit_id).push(c);
  });
  const orphan = chapters.filter((c) => !units.some((u) => u.id === c.unit_id));

  return {
    tab: "subjects",
    html: `
    <a class="btn btn--ghost btn--sm" href="#/subjects" style="margin-bottom:14px">${icon("back")} All subjects</a>
    <section class="hero" style="padding:20px">
      <div class="hero__eyebrow">${s.is_extra ? "Extra Subject" : "Main Subject"}</div>
      <h1 style="font-size:clamp(19px,4.6vw,25px);text-transform:uppercase;letter-spacing:.02em">${esc(s.name)}</h1>
      <p>${esc(s.description || "Chapter-wise handwritten notes, organised unit by unit.")}</p>
      <div class="hero__stats">
        <div class="hero__stat"><b>${units.length}</b><span>Units</span></div>
        <div class="hero__stat"><b>${chapters.length}</b><span>Chapters</span></div>
      </div>
      <img class="hero__star" src="assets/logo.svg" alt="" aria-hidden="true" />
    </section>

    ${s.syllabus ? `<div class="card card--pad" style="margin-top:16px">
      <div class="section-title" style="margin:0 0 8px"><div><span class="eyebrow">Official</span><h2>Syllabus</h2></div></div>
      <div class="prose small" style="white-space:pre-wrap">${esc(s.syllabus)}</div>
    </div>` : ""}

    <div class="section-title"><div><span class="eyebrow">Unit wise</span><h2>Chapters</h2></div></div>
    ${units.length === 0 && chapters.length === 0
      ? emptyState("No chapters yet", "The administrator has not published chapters for this subject.", "layers")
      : units.map((u, i) => `
        <div class="unit ${i === 0 ? "is-open" : ""}">
          <button class="unit__head" data-action="toggle-unit">
            <span class="unit__num">U${u.unit_number}</span>
            <span class="unit__title">${esc(u.title || "Unit " + u.unit_number)}</span>
            <span class="chip chip--navy">${(byUnit.get(u.id) || []).length}</span>
            <span class="unit__chev">${icon("down")}</span>
          </button>
          <div class="unit__body">
            ${(byUnit.get(u.id) || []).length
              ? byUnit.get(u.id).map((c) => `
                <a class="chapter-row" href="#/chapter/${encodeURIComponent(c.id)}">
                  <span class="chapter-row__no">CH ${c.chapter_number}</span>
                  <span class="chapter-row__t">${esc(c.title)}</span>
                  <span class="chapter-row__lock">${icon("chev")}</span>
                </a>`).join("")
              : `<div class="tiny muted" style="padding:8px 12px">No chapters in this unit yet.</div>`}
          </div>
        </div>`).join("")}
    ${orphan.length ? `<div class="unit is-open"><div class="unit__head"><span class="unit__num">—</span><span class="unit__title">Other chapters</span></div>
      <div class="unit__body">${orphan.map((c) => `<a class="chapter-row" href="#/chapter/${encodeURIComponent(c.id)}"><span class="chapter-row__no">CH ${c.chapter_number}</span><span class="chapter-row__t">${esc(c.title)}</span><span class="chapter-row__lock">${icon("chev")}</span></a>`).join("")}</div></div>` : ""}
    ${footer()}`,
  };
}

/* =========================== CHAPTER ========================== */
export async function chapter(ctx, id) {
  const c = await DB.getChapter(id);
  if (!c) return { html: notFound("Chapter not found") };
    const isAdmin = ctx.profile?.role === "admin";
  const hasAccess = isAdmin || await DB.hasPurchasedSubject(c.subject_id);

  if (!hasAccess) {
    const subjectName = c.subjects?.name || "This subject";
    return {
      tab: "subjects",
      html: `
        <a class="btn btn--ghost btn--sm" href="#/subjects">
          ${icon("back")} All subjects
        </a>
        <div class="card card--pad" style="margin-top:16px;text-align:center">
          <h2>${esc(subjectName)}</h2>
          <p class="muted">Purchase this subject to unlock its chapters and notes.</p>
          <h2>₹50</h2>
          <button class="btn btn--primary btn--block"
            data-action="checkout-subject"
            data-id="${esc(c.subject_id)}"
            data-name="${esc(subjectName)}">
            Unlock Subject · Pay ₹50
          </button>
        </div>
        ${footer()}`
    };
  }
  DB.recordView(id).catch(() => {});
  const [notes, bookmarked] = await Promise.all([
    DB.listNotes({ chapterId: id }),
    DB.isBookmarked(id).catch(() => false),
  ]);
  const unit = c.units || {};
  const sub = c.subjects || {};
  const topics = Array.isArray(c.topics) ? c.topics : [];

  const html = `
  <a class="btn btn--ghost btn--sm" href="#/subject/${encodeURIComponent(c.subject_id)}" style="margin-bottom:14px">${icon("back")} ${esc(sub.name || "Back")}</a>
  <div class="card card--pad">
    <div class="tiny" style="letter-spacing:.14em;text-transform:uppercase;color:var(--gold-deep);font-weight:800">
      ${unit.unit_number ? `Unit ${unit.unit_number} · ` : ""}Chapter ${c.chapter_number}
    </div>
    <h1 style="font-size:clamp(19px,4.6vw,25px);margin:8px 0 8px;line-height:1.25">${esc(c.title)}</h1>
    <p class="small muted" style="margin:0;line-height:1.65">${esc(c.description || "Handwritten notes for this chapter.")}</p>
    ${topics.length ? `<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:12px">${topics.map((t) => `<span class="chip chip--navy">${esc(t)}</span>`).join("")}</div>` : ""}
    <div class="btn-row" style="margin-top:16px">
      <button class="btn btn--primary btn--sm" data-action="bookmark" data-id="${esc(c.id)}">
        ${icon("bookmark")} <span data-bm-label>${bookmarked ? "Bookmarked" : "Bookmark chapter"}</span>
      </button>
      ${notes[0] ? `<button class="btn btn--gold btn--sm" data-action="open-note" data-id="${esc(notes[0].id)}">${icon("pdf")} Read notes</button>` : ""}
    </div>
  </div>

  <div class="section-title"><div><span class="eyebrow">${notes.length} ${notes.length === 1 ? "file" : "files"}</span><h2>Handwritten Notes</h2></div></div>
  <div class="row-list">
    ${notes.length ? notes.map(noteRow).join("") : emptyState("Notes coming soon", "The administrator has not uploaded a PDF for this chapter yet.", "pdf")}
  </div>
  ${footer()}`;

  return { html, tab: "subjects" };
}

/* ========================== BOOKMARKS ========================= */
export async function bookmarks() {
  const list = await DB.listBookmarks().catch((e) => { toast(e.message, "err"); return []; });
  return {
    tab: "bookmarks",
    html: `
    <div class="section-title" style="margin-top:4px">
      <div><span class="eyebrow">Saved for later</span><h2>My Bookmarks</h2></div>
      <span class="chip">${list.length}</span>
    </div>
    <div class="row-list">
      ${list.length ? list.map((c) => `
        <div style="display:flex;gap:8px;align-items:center">
          <div style="flex:1">${chapterRow(c)}</div>
          <button class="mini-btn mini-btn--danger" data-action="unbookmark" data-id="${esc(c.id)}" title="Remove bookmark">${icon("trash")}</button>
        </div>`).join("")
        : emptyState("No bookmarks yet", "Open any chapter and tap “Bookmark chapter” to keep it here.", "bookmark")}
    </div>
    ${footer()}`,
  };
}

/* ========================== DOWNLOADS ========================= */
export async function downloads() {
  const list = await DB.listDownloads().catch((e) => { toast(e.message, "err"); return []; });
  return {
    tab: "downloads",
    html: `
    <div class="section-title" style="margin-top:4px">
      <div><span class="eyebrow">Your library</span><h2>My Downloads</h2></div>
      <span class="chip">${list.length}</span>
    </div>
    <div class="row-list">
      ${list.length ? list.map((n) => `
        <div style="display:flex;gap:8px;align-items:center">
          <div style="flex:1">${noteRow(n)}</div>
          <button class="mini-btn" data-action="download-note" data-id="${esc(n.id)}" data-path="${esc(n.storage_path || "")}" title="Download PDF">${icon("download")}</button>
        </div>`).join("")
        : emptyState("No downloads yet", "Every PDF you download is listed here.", "download")}
    </div>
    ${footer()}`,
  };
}

/* ============================ SEARCH ========================== */
export async function searchScreen(ctx, term) {
  const q = term || "";
  let res = { subjects: [], chapters: [], notes: [] };
  let error = "";
  if (q.trim().length >= 2) {
    try { res = await DB.search(q); } catch (e) { error = e.message; }
  }
  const total = res.subjects.length + res.chapters.length + res.notes.length;
  return {
    tab: "home",
    html: `
    <div class="section-title" style="margin-top:4px"><div><span class="eyebrow">Instant search</span><h2>Search notes</h2></div></div>
    ${searchBar(q)}
    ${error ? `<div class="notice notice--err" style="margin-top:14px">${icon("lock")}<div>${esc(error)}</div></div>` : ""}
    ${q.trim().length < 2 ? `<p class="small muted" style="margin-top:16px">Type at least two characters — subject, unit number, chapter number, title or topic.</p>` : ""}
    ${q.trim().length >= 2 ? `
      <p class="small muted" style="margin:16px 0 8px">${total} result${total === 1 ? "" : "s"} for “${esc(q)}”</p>
      ${res.subjects.length ? `<div class="section-title"><div><h2>Subjects</h2></div></div>
        <div class="grid grid--subjects">${res.subjects.map((s) => subjectCard(s, { chapters: "" })).join("")}</div>` : ""}
      ${res.chapters.length ? `<div class="section-title"><div><h2>Chapters</h2></div></div>
        <div class="row-list">${res.chapters.map(chapterRow).join("")}</div>` : ""}
      ${res.notes.length ? `<div class="section-title"><div><h2>Notes</h2></div></div>
        <div class="row-list">${res.notes.map(noteRow).join("")}</div>` : ""}
      ${total === 0 ? emptyState("No matches", "Try a subject name, a chapter title or a topic keyword.", "search") : ""}
    ` : ""}
    ${footer()}`,
  };
}

/* =========================== PROFILE ========================== */
export async function profile(ctx) {
  const p = ctx.profile || {};
  const initial = (p.full_name || p.phone || "S").trim().charAt(0).toUpperCase();
  const isAdmin = p.role === "admin";
  const cfg = getConfig();
  return {
    tab: "profile",
    html: `
    <div class="card card--pad" style="display:flex;gap:14px;align-items:center">
      <div class="row__icon" style="width:56px;height:56px;border-radius:16px;font-size:20px;font-weight:800;font-family:var(--serif)">${esc(initial)}</div>
      <div style="flex:1;min-width:0">
        <div style="font-weight:700;font-size:16px">${esc(p.full_name || "Student")}</div>
        <div class="small muted">${esc(p.phone || "Preview mode — no account")}</div>
        <div style="margin-top:6px">
          <span class="chip ${isAdmin ? "chip--live" : "chip--navy"}">${isAdmin ? "ADMINISTRATOR" : "STUDENT"}</span>
          ${p.branch ? `<span class="chip">${esc(p.branch)}</span>` : ""}
        </div>
      </div>
    </div>

    ${isAdmin ? `<a class="btn btn--primary btn--block" href="#/admin" style="margin-top:14px">${icon("shield")} Open admin panel</a>` : ""}

    <div class="section-title"><div><h2>Account details</h2></div></div>
    <div class="card card--pad">
      <div class="field"><label>Full name</label><input class="input" id="pf-name" value="${esc(p.full_name || "")}" placeholder="Your name" /></div>
      <div class="field"><label>College</label><input class="input" id="pf-college" value="${esc(p.college || "")}" placeholder="College / university" /></div>
      <div class="field"><label>Branch</label><input class="input" id="pf-branch" value="${esc(p.branch || "")}" placeholder="e.g. CSE" /></div>
      <button class="btn btn--gold btn--block" data-action="save-profile">Save changes</button>
    </div>

    

    <div class="section-title"><div><h2>Preferences</h2></div></div>
    <div class="card" style="padding:6px">
      <button class="row" data-action="toggle-theme" style="border:0;box-shadow:none;background:none">
        <div class="row__icon">${icon("moon")}</div>
        <div class="row__body"><div class="row__title">Appearance</div><div class="row__sub"><span id="theme-label">Light mode</span></div></div>
        <span class="row__chev">${icon("chev")}</span>
      </button>
      <a class="row" href="#/privacy" style="border:0;box-shadow:none;background:none">
        <div class="row__icon">${icon("shield")}</div>
        <div class="row__body"><div class="row__title">Privacy Policy</div></div>
        <span class="row__chev">${icon("chev")}</span>
      </a>
      <a class="row" href="#/terms" style="border:0;box-shadow:none;background:none">
        <div class="row__icon">${icon("file")}</div>
        <div class="row__body"><div class="row__title">Terms &amp; Conditions</div></div>
        <span class="row__chev">${icon("chev")}</span>
      </a>
      <button class="row" data-action="backend-setup" style="border:0;box-shadow:none;background:none">
        <div class="row__icon">${icon("settings")}</div>
        <div class="row__body"><div class="row__title">Backend setup</div>
          <div class="row__sub"><span>${isConfigured() ? "Connected · " + esc(cfg.supabaseUrl.replace(/^https?:\/\//, "")) : "Not connected — running preview"}</span></div></div>
        <span class="row__chev">${icon("chev")}</span>
      </button>
    </div>

    <button class="btn btn--danger btn--block" data-action="logout" style="margin-top:18px">${icon("logout")} Log out</button>
    ${footer()}`,
    onMount() {
      const label = document.getElementById("theme-label");
      if (label) label.textContent = document.documentElement.dataset.theme === "dark" ? "Dark mode" : "Light mode";
    },
  };
}

export function backendModal() {
  const cfg = getConfig();
  openModal(
    `<div class="modal__head"><h3>Backend setup</h3><button class="modal__x" data-close="1">✕</button></div>
     <div class="notice" style="margin-bottom:14px">${icon("shield")}<div>Paste the values from your Supabase project
     (<b>Settings → API</b>). The anon key is public; Row Level Security protects the data. Never paste the
     <b>service_role</b> key here.</div></div>
     <div class="field"><label>Project URL</label><input class="input" id="cfg-url" placeholder="https://xxxx.supabase.co" value="${esc(cfg.supabaseUrl)}" /></div>
     <div class="field"><label>Anon public key</label><input class="input" id="cfg-key" placeholder="eyJhbGciOi…" value="${esc(cfg.supabaseAnonKey)}" /></div>
     <div class="btn-row">
       <button class="btn btn--ghost" id="cfg-clear" style="flex:1">Disconnect</button>
       <button class="btn btn--primary" id="cfg-save" style="flex:1">Save &amp; reload</button>
     </div>
     <p class="hint" style="margin-top:14px">Full setup steps, SQL schema and storage policies are in the repository README.</p>`,
    {
      onMount(body, close) {
        body.querySelector("#cfg-save").onclick = () => {
          const url = body.querySelector("#cfg-url").value.trim();
          const key = body.querySelector("#cfg-key").value.trim();
          if (!/^https:\/\/.+/.test(url) || key.length < 20) {
            toast("Enter a valid project URL and anon key.", "err");
            return;
          }
          saveConfig({ supabaseUrl: url, supabaseAnonKey: key });
          close();
          location.reload();
        };
        body.querySelector("#cfg-clear").onclick = () => {
          clearConfig();
          close();
          location.reload();
        };
      },
    }
  );
}

/* ============================ LEGAL =========================== */
const LEGAL = {
  privacy: {
    title: "Privacy Policy",
    body: `
      <h2>1. Who we are</h2>
      <p>STARNOTES is an educational application operated under the brand <b>STARSAHIL</b>. It provides handwritten study notes for B.Tech first-semester students in India.</p>
      <h2>2. Information we collect</h2>
      <ul>
        <li><b>Mobile number</b> — used to create your account and to deliver a one-time password (OTP) by SMS.</li>
        <li><b>Profile details you choose to add</b> — name, college and branch.</li>
        <li><b>Study activity</b> — chapters viewed, bookmarks, downloads and the last page you read, so you can continue where you left off.</li>
        <li><b>Payment records</b> — Razorpay order and payment identifiers, amount, currency and verification status for study-material payments.</li>
      </ul>
      <h2>3. What we never collect</h2>
      <p>We do not collect your contacts, gallery, location, microphone or camera data. We do not sell personal data to anyone.</p>
      <h2>4. How data is stored</h2>
      <p>Accounts, notes metadata, study activity and your payment records are stored in a managed Postgres database with row-level security, so one student can never read another student's bookmarks, downloads, progress or payment records. Payment details are processed by Razorpay; STARNOTES does not store card or bank credentials. PDF files are stored in private object storage and served through short-lived signed links.</p>
      <h2>5. OTP and SMS</h2>
      <p>One-time passwords are delivered through the SMS provider configured by the operator of this application. Your number is shared with that provider solely to deliver the message.</p>
      <h2>6. Your rights</h2>
      <p>You can edit your profile at any time and request deletion of your account and associated data by writing to the administrator. On deletion, your profile, bookmarks, downloads and reading progress are removed.</p>
      <h2>7. Children</h2>
      <p>The application is intended for students aged 16 and above. It is not directed at children under 13.</p>
      <h2>8. Contact</h2>
      <p>For any privacy request, contact the STARSAHIL administrator through the support details published on the app's store listing or repository.</p>`,
  },
  terms: {
    title: "Terms & Conditions",
    body: `
      <h2>1. Acceptance</h2>
      <p>By creating an account you agree to these terms. If you do not agree, please do not use STARNOTES.</p>
      <h2>2. Accounts</h2>
      <p>You must sign up with a mobile number you control and verify it by OTP. You are responsible for activity on your account. One account per person.</p>
      <h2>3. Educational use only</h2>
      <p>All notes are provided for personal study. You may not resell, re-upload or commercially redistribute the PDFs. Notes are study aids, not a substitute for your university's official syllabus, textbooks or lectures.</p>
      <h2>4. Content accuracy</h2>
      <p>Notes are prepared and uploaded by the administrator. While every effort is made to keep them accurate, STARNOTES does not guarantee completeness or error-free content, and accepts no liability for examination outcomes.</p>
      <h2>5. Acceptable use</h2>
      <ul>
        <li>Do not attempt to access the admin panel or data belonging to other users.</li>
        <li>Do not scrape, automate or overload the service.</li>
        <li>Do not upload or share unlawful content.</li>
      </ul>
      <h2>6. Availability</h2>
      <p>The service is provided "as is". Features may change, and downtime may occur for maintenance.</p>
      <h2>7. Intellectual property</h2>
      <p>The STARNOTES name, the STARSAHIL brand, the logo and the application design belong to their owner. Third-party material remains the property of its respective owners.</p>
      <h2>8. Governing law</h2>
      <p>These terms are governed by the laws of India, with jurisdiction in the courts of the operator's place of business.</p>`,
  },
};

export function legal(kind) {
  const doc = LEGAL[kind] || LEGAL.terms;
  return {
    html: `
    <a class="btn btn--ghost btn--sm" href="#/profile" style="margin-bottom:14px">${icon("back")} Back</a>
    <h1 style="font-size:22px;margin-bottom:4px">${doc.title}</h1>
    <p class="tiny muted" style="margin-top:0">Last updated ${fmtDate(new Date().toISOString())} · STARSAHIL</p>
    <div class="card card--pad prose">${doc.body}</div>
    ${footer()}`,
  };
}

export function notFound(msg = "Page not found") {
  return `<div class="empty" style="padding-top:60px">${icon("search")}<h3>${esc(msg)}</h3>
    <p>That page may have moved or been unpublished.</p>
    <a class="btn btn--primary btn--sm" href="#/home" style="margin-top:16px">Back to home</a></div>`;
}

export { openReader };

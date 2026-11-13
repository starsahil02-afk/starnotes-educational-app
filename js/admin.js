/* ============================================================
   STARNOTES · STARSAHIL admin panel
   Every write here is re-checked by Row Level Security on the
   server: a student who edits the DOM still cannot write.
   ============================================================ */

import * as DB from "./db.js";
import { icon, esc, fmtBytes, fmtDate, toast, openModal, closeModal, confirmDialog, emptyState, relTime } from "./ui.js";
import { countPdfPages } from "./reader.js";

const ICONS = ["book", "atom", "sigma", "cpu", "leaf", "heart", "bolt", "code", "layers", "star", "file"];
let selectedSubject = null;

function guard(ctx) {
  return ctx.profile?.role === "admin";
}

export function denied() {
  return {
    html: `<div class="empty" style="padding-top:50px">${icon("lock")}
      <h3>Administrator access only</h3>
      <p>This area is protected by the database. Sign in with the administrator account to continue.</p>
      <a class="btn btn--ghost btn--sm" href="#/home" style="margin-top:16px">Back to home</a></div>`,
  };
}


/* Shown when the backend is not connected yet — explains exactly how to
   switch the upload options on, instead of a misleading "access only". */
function setupGuide() {
  const steps = [
    ["Create the backend", "Sign up free at supabase.com and create a project. Copy the Project URL and the anon public key from Settings → API."],
    ["Create the tables", "In SQL Editor run supabase/schema.sql, then supabase/seed.sql. This builds subjects, units, chapters, notes, bookmarks, downloads and the security rules."],
    ["Turn on phone OTP", "Authentication → Providers → Phone → enable, and connect an SMS provider (Twilio, MessageBird, Vonage or Textlocal)."],
    ["Connect this app", "Open Profile → Backend setup and paste the URL and anon key, then Save & reload."],
    ["Sign in and become admin", "Sign in with your mobile number, then run in SQL Editor: update public.profiles set role = 'admin' where phone = '+91XXXXXXXXXX';"],
    ["Upload your notes", "Reload the app — Admin panel appears in Profile. Open Admin → Upload PDF, pick subject → unit → chapter and select one or many PDFs."],
  ];
  return {
    html: `
    <a class="btn btn--ghost btn--sm" href="#/home" style="margin-bottom:12px">${icon("back")} Back to app</a>
    <div class="notice" style="margin-bottom:16px">${icon("shield")}
      <div><b>Admin panel is switched off in preview mode.</b> Uploading needs a real database and storage,
      so it stays locked until the backend is connected. Nothing here is simulated — that is why you cannot
      see an upload button yet.</div></div>

    <div class="section-title" style="margin-top:0"><div><span class="eyebrow">One time setup</span><h2>Switch on the admin panel</h2></div></div>
    <div class="card" style="padding:6px">
      ${steps.map(([t, d], i) => `
        <div class="row" style="align-items:flex-start;border:0;box-shadow:none;background:none;cursor:default">
          <div class="row__icon" style="width:30px;height:30px;border-radius:9px;font-size:12px;font-weight:800">${i + 1}</div>
          <div class="row__body"><div class="row__title">${esc(t)}</div>
          <div class="row__sub" style="white-space:normal;line-height:1.55">${esc(d)}</div></div>
        </div>`).join("")}
    </div>

    <div class="btn-row" style="margin-top:16px">
      <button class="btn btn--primary" data-action="backend-setup" style="flex:1">${icon("settings")} Open backend setup</button>
    </div>

    <div class="section-title"><div><span class="eyebrow">After setup</span><h2>What the admin panel gives you</h2></div></div>
    <div class="card card--pad">
      <div class="prose small" style="line-height:1.75">
        <b>Upload PDF</b> — pick a subject, then a unit, then a chapter (or create a new one on the spot) and
        select one or many PDFs. Files are stored byte-for-byte at full quality, with page count and size
        detected automatically.<br/><br/>
        <b>Subjects / Units / Chapters</b> — add, edit, reorder, delete and publish or unpublish.<br/><br/>
        <b>Users</b> — see registered students and grant or remove administrator access.<br/><br/>
        <b>Overview</b> — total downloads, popular chapters and live statistics.
      </div>
    </div>
    ${""}`,
    onMount(view) {
      const btn = view.querySelector('[data-action="backend-setup"]');
      if (btn) btn.onclick = () => import("./screens.js").then((m) => m.backendModal());
    },
  };
}

const TABS = [
  ["overview", "Overview", "chart"],
  ["subjects", "Subjects", "grid"],
  ["units", "Units", "layers"],
  ["chapters", "Chapters", "file"],
  ["upload", "Upload PDF", "upload"],
  ["users", "Users", "users"],
];

function tabsHtml(active) {
  return `<div class="admin-tabs">
    ${TABS.map(([k, label, ic]) => `<button data-admin-tab="${k}" class="${k === active ? "is-active" : ""}">${esc(label)}</button>`).join("")}
  </div>`;
}

export async function admin(ctx, tab = "overview") {
  if (DB.isPreview()) return setupGuide();
  if (!guard(ctx)) return denied();

  const subjects = await DB.adminListSubjects().catch(() => []);
  if (!selectedSubject && subjects[0]) selectedSubject = subjects[0].id;

  const header = `
    <a class="btn btn--ghost btn--sm" href="#/home" style="margin-bottom:12px">${icon("back")} Back to app</a>
    <section class="hero" style="padding:18px 20px">
      <div class="hero__eyebrow">Starsahil · Control room</div>
      <h1 style="font-size:22px;margin:8px 0 4px">Admin Panel</h1>
      <p>Manage subjects, units, chapters and HD handwritten notes.</p>
    </section>
    ${tabsHtml(tab)}`;

  let body = "";
  if (tab === "overview") body = await overviewHtml();
  else if (tab === "subjects") body = subjectsHtml(subjects);
  else if (tab === "units") body = await unitsHtml(subjects);
  else if (tab === "chapters") body = await chaptersHtml(subjects);
  else if (tab === "upload") body = uploadHtml(subjects);
  else if (tab === "users") body = await usersHtml();

  return {
    html: header + body,
    onMount(view) {
      view.querySelectorAll("[data-admin-tab]").forEach((b) => {
        b.onclick = () => { location.hash = "#/admin/" + b.dataset.adminTab; };
      });
      bindAdmin(view);
    },
  };
}

/* ------------------------------ overview ------------------------------ */
async function overviewHtml() {
  let s;
  try { s = await DB.adminStats(); } catch (e) { return `<div class="notice notice--err">${esc(e.message)}</div>`; }
  return `
  <div class="stat-grid" style="margin-bottom:16px">
    <div class="stat"><b>${s.subjects}</b><span>Subjects</span></div>
    <div class="stat"><b>${s.units}</b><span>Units</span></div>
    <div class="stat"><b>${s.chapters}</b><span>Chapters</span></div>
    <div class="stat"><b>${s.notes}</b><span>PDF notes</span></div>
    <div class="stat"><b>${s.users}</b><span>Registered users</span></div>
    <div class="stat"><b>${s.downloads}</b><span>Total downloads</span></div>
  </div>
  <div class="section-title"><div><span class="eyebrow">Most downloaded</span><h2>Popular chapters</h2></div></div>
  <div class="table-wrap">
    <table class="tbl"><thead><tr><th>Note</th><th>Chapter</th><th>Downloads</th></tr></thead><tbody>
      ${(s.topNotes || []).length ? s.topNotes.map((n) => `
        <tr><td>${esc(n.title || "—")}</td>
          <td>${esc(n.chapters?.title || "—")}<br/><span class="tiny muted">${esc(n.chapters?.subjects?.name || "")}</span></td>
          <td><b>${n.download_count || 0}</b></td></tr>`).join("")
        : `<tr><td colspan="3" class="muted">No downloads recorded yet.</td></tr>`}
    </tbody></table>
  </div>`;
}

/* ------------------------------ subjects ------------------------------ */
function subjectsHtml(subjects) {
  return `
  <div class="section-title"><div><span class="eyebrow">${subjects.length} total</span><h2>Subjects</h2></div>
    <button class="btn btn--primary btn--sm" data-admin="new-subject">${icon("plus")} Add subject</button></div>
  <div class="table-wrap">
    <table class="tbl"><thead><tr><th>Subject</th><th>Type</th><th>Order</th><th>Status</th><th>Actions</th></tr></thead><tbody>
      ${subjects.map((s) => `
        <tr>
          <td><b>${esc(s.name)}</b><br/><span class="tiny muted">${esc(s.slug || "")}</span></td>
          <td>${s.is_extra ? `<span class="chip">Extra</span>` : `<span class="chip chip--navy">Main</span>`}</td>
          <td>${s.sort_order ?? 0}</td>
          <td>${s.is_published ? `<span class="chip chip--live">Live</span>` : `<span class="chip chip--draft">Draft</span>`}</td>
          <td><div class="tbl-actions">
            <button class="mini-btn" data-admin="edit-subject" data-id="${s.id}">Edit</button>
            <button class="mini-btn" data-admin="toggle-subject" data-id="${s.id}">${s.is_published ? "Unpublish" : "Publish"}</button>
            <button class="mini-btn mini-btn--danger" data-admin="del-subject" data-id="${s.id}">Delete</button>
          </div></td>
        </tr>`).join("") || `<tr><td colspan="5" class="muted">No subjects yet — add your first one.</td></tr>`}
    </tbody></table>
  </div>`;
}

/* -------------------------------- units -------------------------------- */
function subjectPicker(subjects, selected) {
  if (!subjects.length) return "";
  return `<div class="field" style="max-width:420px">
    <label>Working subject</label>
    <select class="select" id="admin-subject-pick">
      ${subjects.map((s) => `<option value="${s.id}" ${s.id === selected ? "selected" : ""}>${esc(s.name)}${s.is_extra ? " (extra)" : ""}</option>`).join("")}
    </select></div>`;
}

async function unitsHtml(subjects) {
  if (!subjects.length) return emptyState("Add a subject first", "Units belong to a subject.", "grid");
  const units = await DB.adminListUnits(selectedSubject).catch(() => []);
  return `
  ${subjectPicker(subjects, selectedSubject)}
  <div class="section-title"><div><span class="eyebrow">${units.length} units</span><h2>Units</h2></div>
    <button class="btn btn--primary btn--sm" data-admin="new-unit">${icon("plus")} Add unit</button></div>
  <div class="table-wrap"><table class="tbl">
    <thead><tr><th>#</th><th>Title</th><th>Actions</th></tr></thead><tbody>
      ${units.map((u) => `<tr><td><b>U${u.unit_number}</b></td><td>${esc(u.title)}</td>
        <td><div class="tbl-actions">
          <button class="mini-btn" data-admin="edit-unit" data-id="${u.id}">Edit</button>
          <button class="mini-btn mini-btn--danger" data-admin="del-unit" data-id="${u.id}">Delete</button>
        </div></td></tr>`).join("") || `<tr><td colspan="3" class="muted">No units in this subject yet.</td></tr>`}
    </tbody></table></div>`;
}

/* ------------------------------ chapters ------------------------------ */
async function chaptersHtml(subjects) {
  if (!subjects.length) return emptyState("Add a subject first", "Chapters belong to a unit inside a subject.", "grid");
  const chapters = await DB.adminListChapters(selectedSubject).catch(() => []);
  return `
  ${subjectPicker(subjects, selectedSubject)}
  <div class="section-title"><div><span class="eyebrow">${chapters.length} chapters</span><h2>Chapters</h2></div>
    <button class="btn btn--primary btn--sm" data-admin="new-chapter">${icon("plus")} Add chapter</button></div>
  <div class="table-wrap"><table class="tbl">
    <thead><tr><th>Ch</th><th>Title</th><th>Unit</th><th>Status</th><th>Actions</th></tr></thead><tbody>
      ${chapters.map((c) => `<tr>
        <td><b>${c.chapter_number}</b></td>
        <td>${esc(c.title)}<br/><span class="tiny muted">${esc((c.topics || []).join(", "))}</span></td>
        <td>${c.units ? "U" + c.units.unit_number : "—"}</td>
        <td>${c.is_published ? `<span class="chip chip--live">Live</span>` : `<span class="chip chip--draft">Draft</span>`}</td>
        <td><div class="tbl-actions">
          <button class="mini-btn" data-admin="edit-chapter" data-id="${c.id}">Edit</button>
          <button class="mini-btn" data-admin="toggle-chapter" data-id="${c.id}">${c.is_published ? "Unpublish" : "Publish"}</button>
          <button class="mini-btn mini-btn--danger" data-admin="del-chapter" data-id="${c.id}">Delete</button>
        </div></td></tr>`).join("") || `<tr><td colspan="5" class="muted">No chapters yet.</td></tr>`}
    </tbody></table></div>`;
}

/* -------------------------------- upload ------------------------------- */
function uploadHtml(subjects) {
  if (!subjects.length) return emptyState("Add a subject first", "Notes are attached to a chapter.", "grid");
  return `
  ${subjectPicker(subjects, selectedSubject)}
  <div class="section-title"><div><span class="eyebrow">HD PDF</span><h2>Upload handwritten notes</h2></div></div>
  <div class="card card--pad">
    <div class="field"><label>Chapter title</label>
      <input class="input" id="up-chapter-title" placeholder="e.g. Simple Harmonic Motion" /></div>
    <div class="field"><label>Description / topics</label>
      <textarea class="textarea" id="up-desc" placeholder="What this chapter covers…"></textarea></div>
    <div class="btn-row">
      <button class="btn btn--primary" id="up-open">${icon("upload")} Choose chapter &amp; PDF</button>
      <button class="btn btn--ghost" id="up-existing">Upload to existing chapter</button>
    </div>
    <p class="hint" style="margin-top:12px">Select <b>one or many PDFs</b> at once — each file becomes its own note
    in the chosen chapter. Files are stored at full quality (no compression) and the page count and size are
    detected automatically.</p>
  </div>
  <div class="section-title"><div><span class="eyebrow">Library</span><h2>Existing notes</h2></div></div>
  <div id="notes-table"><div class="skel" style="height:120px"></div></div>`;
}

/* --------------------------------- users -------------------------------- */
async function usersHtml() {
  const users = await DB.adminListUsers().catch(() => []);
  return `
  <div class="section-title"><div><span class="eyebrow">${users.length} accounts</span><h2>Registered users</h2></div></div>
  <div class="table-wrap"><table class="tbl">
    <thead><tr><th>Phone</th><th>Name</th><th>College</th><th>Role</th><th>Joined</th><th>Actions</th></tr></thead><tbody>
      ${users.map((u) => `<tr>
        <td><b>${esc(u.phone || "—")}</b></td>
        <td>${esc(u.full_name || "—")}</td>
        <td>${esc(u.college || "—")}</td>
        <td>${u.role === "admin" ? `<span class="chip chip--live">Admin</span>` : `<span class="chip chip--navy">Student</span>`}</td>
        <td>${fmtDate(u.created_at)}</td>
        <td><button class="mini-btn" data-admin="role" data-id="${u.id}" data-role="${u.role === "admin" ? "student" : "admin"}">
          ${u.role === "admin" ? "Make student" : "Make admin"}</button></td>
      </tr>`).join("") || `<tr><td colspan="6" class="muted">No users yet.</td></tr>`}
    </tbody></table></div>`;
}

/* -------------------------------- bindings ------------------------------ */
async function bindAdmin(view) {
  const pick = view.querySelector("#admin-subject-pick");
  if (pick) {
    pick.onchange = () => {
      selectedSubject = pick.value;
      const tab = (location.hash.split("/")[2] || "overview");
      location.hash = "#/admin/" + tab;
      // force re-render even if the hash is unchanged
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    };
  }

  view.querySelectorAll("[data-admin]").forEach((btn) => {
    btn.onclick = async () => {
      const act = btn.dataset.admin;
      const id = btn.dataset.id;
      try {
        if (act === "new-subject") return subjectForm(null);
        if (act === "edit-subject") return subjectForm(id);
        if (act === "toggle-subject") {
          const subs = await DB.adminListSubjects();
          const s = subs.find((x) => x.id === id);
          await DB.adminSaveSubject({ ...s, is_published: !s.is_published });
          toast(s.is_published ? "Subject unpublished" : "Subject published", "ok");
          return refresh();
        }
        if (act === "del-subject") {
          if (!(await confirmDialog("Delete subject?", "All units, chapters and notes inside it will also be deleted. This cannot be undone."))) return;
          await DB.adminDeleteSubject(id);
          toast("Subject deleted", "ok");
          return refresh();
        }
        if (act === "new-unit") return unitForm(null);
        if (act === "edit-unit") return unitForm(id);
        if (act === "del-unit") {
          if (!(await confirmDialog("Delete unit?", "Chapters in this unit will be deleted too."))) return;
          await DB.adminDeleteUnit(id);
          toast("Unit deleted", "ok");
          return refresh();
        }
        if (act === "new-chapter") return chapterForm(null);
        if (act === "edit-chapter") return chapterForm(id);
        if (act === "toggle-chapter") {
          const chs = await DB.adminListChapters(selectedSubject);
          const c = chs.find((x) => x.id === id);
          await DB.adminSaveChapter({ ...c, topics: (c.topics || []).join(", "), is_published: !c.is_published });
          toast(c.is_published ? "Chapter unpublished" : "Chapter published", "ok");
          return refresh();
        }
        if (act === "del-chapter") {
          if (!(await confirmDialog("Delete chapter?", "Its notes and PDF files will be removed."))) return;
          await DB.adminDeleteChapter(id);
          toast("Chapter deleted", "ok");
          return refresh();
        }
        if (act === "role") {
          await DB.adminSetRole(id, btn.dataset.role);
          toast("Role updated", "ok");
          return refresh();
        }
      } catch (e) {
        toast(e.message, "err");
      }
    };
  });

  const openBtn = view.querySelector("#up-open");
  if (openBtn) openBtn.onclick = () => uploadForm(true);
  const exBtn = view.querySelector("#up-existing");
  if (exBtn) exBtn.onclick = () => uploadForm(false);
  if (view.querySelector("#notes-table")) loadNotesTable();
}

function refresh() {
  window.dispatchEvent(new HashChangeEvent("hashchange"));
}

async function loadNotesTable() {
  const host = document.getElementById("notes-table");
  if (!host) return;
  const chapters = await DB.adminListChapters(selectedSubject).catch(() => []);
  const rows = [];
  for (const c of chapters.slice(0, 60)) {
    const notes = await DB.adminListNotes(c.id).catch(() => []);
    notes.forEach((n) => rows.push({ ...n, chapter: c }));
  }
  if (!rows.length) {
    host.innerHTML = emptyState("No PDFs yet", "Use the upload form above to publish your first notes.", "pdf");
    return;
  }
  host.innerHTML = `<div class="table-wrap"><table class="tbl">
    <thead><tr><th>Note</th><th>Chapter</th><th>Pages</th><th>Size</th><th>Uploaded</th><th>Status</th><th>Actions</th></tr></thead><tbody>
    ${rows.map((n) => `<tr>
      <td>${esc(n.title)}</td>
      <td>Ch ${n.chapter.chapter_number} · ${esc(n.chapter.title)}</td>
      <td>${n.page_count || "—"}</td>
      <td>${fmtBytes(n.file_size)}</td>
      <td>${relTime(n.uploaded_at)}</td>
      <td>${n.is_published ? `<span class="chip chip--live">Live</span>` : `<span class="chip chip--draft">Hidden</span>`}</td>
      <td><div class="tbl-actions">
        <button class="mini-btn" data-note="replace" data-id="${n.id}">Replace</button>
        <button class="mini-btn" data-note="toggle" data-id="${n.id}">${n.is_published ? "Hide" : "Show"}</button>
        <button class="mini-btn mini-btn--danger" data-note="del" data-id="${n.id}">Delete</button>
      </div></td></tr>`).join("")}
    </tbody></table></div>`;

  const byId = new Map(rows.map((r) => [r.id, r]));
  host.querySelectorAll("[data-note]").forEach((b) => {
    b.onclick = async () => {
      const n = byId.get(b.dataset.id);
      try {
        if (b.dataset.note === "del") {
          if (!(await confirmDialog("Delete note?", "The PDF file and its record will be removed."))) return;
          await DB.adminDeleteNote(n);
          toast("Note deleted", "ok");
          return loadNotesTable();
        }
        if (b.dataset.note === "toggle") {
          await DB.adminUpdateNote(n.id, { is_published: !n.is_published });
          toast(n.is_published ? "Note hidden" : "Note published", "ok");
          return loadNotesTable();
        }
        if (b.dataset.note === "replace") {
          const input = document.createElement("input");
          input.type = "file";
          input.accept = "application/pdf";
          input.onchange = async () => {
            const file = input.files?.[0];
            if (!file) return;
            try {
              toast("Uploading replacement…");
              const pages = await countPdfPages(file).catch(() => null);
              const path = await DB.uploadPdf(file, n.chapter.subject_id, n.chapter_id);
              await DB.adminUpdateNote(n.id, { storage_path: path, page_count: pages, file_size: file.size });
              if (n.storage_path) DB.removePdf(n.storage_path).catch(() => {});
              toast("PDF replaced", "ok");
              loadNotesTable();
            } catch (e) { toast(e.message, "err"); }
          };
          input.click();
        }
      } catch (e) { toast(e.message, "err"); }
    };
  });
}

/* --------------------------------- forms -------------------------------- */
async function subjectForm(id) {
  const subs = await DB.adminListSubjects();
  const s = id ? subs.find((x) => x.id === id) : { name: "", description: "", syllabus: "", icon: "book", is_extra: false, sort_order: subs.length, is_published: true };
  openModal(
    `<div class="modal__head"><h3>${id ? "Edit subject" : "Add subject"}</h3><button class="modal__x" data-close="1">✕</button></div>
     <div class="field"><label>Subject name</label><input class="input" id="f-name" value="${esc(s.name)}" placeholder="e.g. Engineering Physics" /></div>
     <div class="field"><label>Short description</label><textarea class="textarea" id="f-desc">${esc(s.description || "")}</textarea></div>
     <div class="field"><label>Official syllabus (optional)</label><textarea class="textarea" id="f-syllabus" style="min-height:110px">${esc(s.syllabus || "")}</textarea></div>
     <div class="field"><label>Icon</label><select class="select" id="f-icon">
       ${ICONS.map((i) => `<option value="${i}" ${i === s.icon ? "selected" : ""}>${i}</option>`).join("")}</select></div>
     <div class="field"><label>Cover image (optional)</label><input type="file" id="f-cover" accept="image/*" class="input" style="padding-top:10px" /></div>
     <div class="field" style="flex-direction:row;gap:18px;align-items:center">
       <label style="display:flex;gap:8px;align-items:center;text-transform:none;letter-spacing:0;font-size:13px">
         <input type="checkbox" id="f-extra" ${s.is_extra ? "checked" : ""}/> Extra subject</label>
       <label style="display:flex;gap:8px;align-items:center;text-transform:none;letter-spacing:0;font-size:13px">
         <input type="checkbox" id="f-pub" ${s.is_published ? "checked" : ""}/> Published</label>
     </div>
     <div class="field"><label>Display order</label><input class="input" id="f-order" type="number" value="${s.sort_order ?? 0}" /></div>
     <button class="btn btn--primary btn--block" id="f-save">Save subject</button>`,
    {
      async onMount(body, close) {
        body.querySelector("#f-save").onclick = async () => {
          const name = body.querySelector("#f-name").value.trim();
          if (!name) return toast("Subject name is required", "err");
          const btn = body.querySelector("#f-save");
          btn.disabled = true;
          btn.textContent = "Saving…";
          try {
            let cover_url = s.cover_url || null;
            const file = body.querySelector("#f-cover").files?.[0];
            if (file) cover_url = await DB.uploadCover(file, id || crypto.randomUUID());
            await DB.adminSaveSubject({
              id,
              name,
              description: body.querySelector("#f-desc").value.trim(),
              syllabus: body.querySelector("#f-syllabus").value.trim(),
              icon: body.querySelector("#f-icon").value,
              is_extra: body.querySelector("#f-extra").checked,
              is_published: body.querySelector("#f-pub").checked,
              sort_order: Number(body.querySelector("#f-order").value || 0),
              cover_url,
            });
            close();
            toast("Subject saved", "ok");
            refresh();
          } catch (e) {
            toast(e.message, "err");
            btn.disabled = false;
            btn.textContent = "Save subject";
          }
        };
      },
    }
  );
}

async function unitForm(id) {
  const units = await DB.adminListUnits(selectedSubject);
  const u = id ? units.find((x) => x.id === id) : { unit_number: units.length + 1, title: "" };
  openModal(
    `<div class="modal__head"><h3>${id ? "Edit unit" : "Add unit"}</h3><button class="modal__x" data-close="1">✕</button></div>
     <div class="field"><label>Unit number</label><input class="input" id="u-no" type="number" min="1" value="${u.unit_number}" /></div>
     <div class="field"><label>Unit title</label><input class="input" id="u-title" value="${esc(u.title)}" placeholder="e.g. Oscillations & Waves" /></div>
     <button class="btn btn--primary btn--block" id="u-save">Save unit</button>`,
    {
      onMount(body, close) {
        body.querySelector("#u-save").onclick = async () => {
          const title = body.querySelector("#u-title").value.trim();
          if (!title) return toast("Unit title is required", "err");
          try {
            await DB.adminSaveUnit({ id, subject_id: selectedSubject, unit_number: body.querySelector("#u-no").value, title });
            close(); toast("Unit saved", "ok"); refresh();
          } catch (e) { toast(e.message, "err"); }
        };
      },
    }
  );
}

async function chapterForm(id) {
  const [units, chapters] = await Promise.all([
    DB.adminListUnits(selectedSubject),
    DB.adminListChapters(selectedSubject),
  ]);
  if (!units.length) return toast("Add a unit first", "err");
  const c = id
    ? chapters.find((x) => x.id === id)
    : { unit_id: units[0].id, chapter_number: chapters.length + 1, title: "", description: "", topics: [], is_published: true };
  openModal(
    `<div class="modal__head"><h3>${id ? "Edit chapter" : "Add chapter"}</h3><button class="modal__x" data-close="1">✕</button></div>
     <div class="field"><label>Unit</label><select class="select" id="c-unit">
       ${units.map((u) => `<option value="${u.id}" ${u.id === c.unit_id ? "selected" : ""}>U${u.unit_number} · ${esc(u.title)}</option>`).join("")}
     </select></div>
     <div class="field"><label>Chapter number</label><input class="input" id="c-no" type="number" min="1" value="${c.chapter_number}" /></div>
     <div class="field"><label>Chapter title</label><input class="input" id="c-title" value="${esc(c.title)}" /></div>
     <div class="field"><label>Description</label><textarea class="textarea" id="c-desc">${esc(c.description || "")}</textarea></div>
     <div class="field"><label>Topics (comma separated)</label><input class="input" id="c-topics" value="${esc((c.topics || []).join(", "))}" /></div>
     <div class="field"><label style="display:flex;gap:8px;align-items:center;text-transform:none;letter-spacing:0;font-size:13px">
       <input type="checkbox" id="c-pub" ${c.is_published ? "checked" : ""}/> Published</label></div>
     <button class="btn btn--primary btn--block" id="c-save">Save chapter</button>`,
    {
      onMount(body, close) {
        body.querySelector("#c-save").onclick = async () => {
          const title = body.querySelector("#c-title").value.trim();
          if (!title) return toast("Chapter title is required", "err");
          try {
            await DB.adminSaveChapter({
              id,
              subject_id: selectedSubject,
              unit_id: body.querySelector("#c-unit").value,
              chapter_number: body.querySelector("#c-no").value,
              title,
              description: body.querySelector("#c-desc").value.trim(),
              topics: body.querySelector("#c-topics").value,
              is_published: body.querySelector("#c-pub").checked,
            });
            close(); toast("Chapter saved", "ok"); refresh();
          } catch (e) { toast(e.message, "err"); }
        };
      },
    }
  );
}

/* ------------------------------ upload form ----------------------------- */
async function uploadForm(createChapter) {
  const subjects = await DB.adminListSubjects();
  if (!subjects.length) return toast("Add a subject first", "err");
  const subjectId = selectedSubject || subjects[0].id;
  const units = await DB.adminListUnits(subjectId);
  const chapters = await DB.adminListChapters(subjectId);

  openModal(
    `<div class="modal__head"><h3>Upload HD notes</h3><button class="modal__x" data-close="1">✕</button></div>
     <div class="field"><label>Subject</label><select class="select" id="up-subject">
       ${subjects.map((s) => `<option value="${s.id}" ${s.id === subjectId ? "selected" : ""}>${esc(s.name)}</option>`).join("")}
     </select></div>
     <div class="field"><label>Unit</label><select class="select" id="up-unit">
       ${units.map((u) => `<option value="${u.id}">U${u.unit_number} · ${esc(u.title)}</option>`).join("")}
       <option value="__new">+ New unit…</option>
     </select></div>
     <div id="new-unit-box" style="display:none">
       <div class="field"><label>New unit number</label><input class="input" id="up-unit-no" type="number" min="1" value="${units.length + 1}" /></div>
       <div class="field"><label>New unit title</label><input class="input" id="up-unit-title" placeholder="Unit title" /></div>
     </div>
     <div class="field"><label>Chapter</label><select class="select" id="up-chapter">
       ${createChapter ? `<option value="__new">+ Create new chapter</option>` : ""}
       ${chapters.map((c) => `<option value="${c.id}" ${!createChapter && c.id === chapters[0]?.id ? "selected" : ""}>Ch ${c.chapter_number} · ${esc(c.title)}</option>`).join("")}
     </select></div>
     <div id="new-chapter-box">
       <div class="field"><label>Chapter number</label><input class="input" id="up-ch-no" type="number" min="1" value="${chapters.length + 1}" /></div>
       <div class="field"><label>Chapter title</label><input class="input" id="up-ch-title" placeholder="e.g. Interference & Diffraction" /></div>
       <div class="field"><label>Description</label><textarea class="textarea" id="up-ch-desc" placeholder="Topics covered"></textarea></div>
       <div class="field"><label>Topics (comma separated)</label><input class="input" id="up-ch-topics" placeholder="Interference, Diffraction" /></div>
     </div>
     <div class="field"><label>Note title</label><input class="input" id="up-title" placeholder="e.g. Unit 2 — Complete Handwritten Notes" /></div>
     <div class="dropzone" id="up-drop">
       ${icon("upload")}
       <div style="font-weight:700;font-size:13px" id="up-fname">Tap to select PDFs — one or many</div>
       <div class="tiny muted" id="up-fmeta">PDF only · full quality kept · select several files at once</div>
       <input type="file" id="up-file" accept="application/pdf" multiple hidden />
     </div>
     <div class="row-list" id="up-filelist" style="margin-top:10px"></div>
     <div class="progress-bar" id="up-progress" style="margin-top:12px;display:none"><i style="width:0%"></i></div>
     <div class="field" style="margin-top:14px"><label style="display:flex;gap:8px;align-items:center;text-transform:none;letter-spacing:0;font-size:13px">
       <input type="checkbox" id="up-pub" checked /> Publish immediately</label></div>
     <button class="btn btn--gold btn--block" id="up-save">${icon("upload")} Upload &amp; publish</button>`,
    {
      onMount(body, close) {
        const subSel = body.querySelector("#up-subject");
        const unitSel = body.querySelector("#up-unit");
        const chSel = body.querySelector("#up-chapter");
        const newUnitBox = body.querySelector("#new-unit-box");
        const newChapterBox = body.querySelector("#new-chapter-box");
        const fileInput = body.querySelector("#up-file");
        const fileList = body.querySelector("#up-filelist");
        let picked = [];   // [{ file, pages }]

        const syncBoxes = () => {
          newUnitBox.style.display = unitSel.value === "__new" ? "block" : "none";
          newChapterBox.style.display = chSel.value === "__new" ? "block" : "none";
        };

        async function reloadUnits(preserve = false) {
          const us = await DB.adminListUnits(subSel.value);
          unitSel.innerHTML = us.map((u) => `<option value="${u.id}">U${u.unit_number} · ${esc(u.title)}</option>`).join("") +
            `<option value="__new">+ New unit…</option>`;
          if (preserve) unitSel.selectedIndex = 0;
          await reloadChapters();
          syncBoxes();
        }
        async function reloadChapters() {
          const cs = await DB.adminListChapters(subSel.value);
          const keepNew = chSel.value === "__new";
          chSel.innerHTML = `<option value="__new">+ Create new chapter</option>` +
            cs.map((c) => `<option value="${c.id}">Ch ${c.chapter_number} · ${esc(c.title)}</option>`).join("");
          if (keepNew) chSel.value = "__new";
          syncBoxes();
        }

        subSel.onchange = async () => { selectedSubject = subSel.value; await reloadUnits(); };
        unitSel.onchange = syncBoxes;
        chSel.onchange = syncBoxes;
        syncBoxes();

        body.querySelector("#up-drop").onclick = () => fileInput.click();

        function renderList() {
          if (!picked.length) { fileList.innerHTML = ""; return; }
          const total = picked.reduce((a, f) => a + f.file.size, 0);
          fileList.innerHTML =
            `<div class="tiny muted" style="margin-bottom:6px">${picked.length} file${picked.length === 1 ? "" : "s"} selected · ${fmtBytes(total)}</div>` +
            picked.map((f, i) => `
              <div class="row" style="padding:9px 11px;cursor:default">
                <div class="row__icon" style="width:30px;height:30px;border-radius:8px">${icon("pdf")}</div>
                <div class="row__body">
                  <div class="row__title" style="font-size:12.5px">${esc(f.file.name)}</div>
                  <div class="row__sub"><span>${fmtBytes(f.file.size)}</span><span>•</span>
                    <span>${f.pages ? f.pages + " pages" : "reading…"}</span></div>
                </div>
                <button class="mini-btn mini-btn--danger" data-rm="${i}" title="Remove">✕</button>
              </div>`).join("");
          fileList.querySelectorAll("[data-rm]").forEach((b) => {
            b.onclick = () => { picked.splice(Number(b.dataset.rm), 1); renderList(); };
          });
        }

        fileInput.onchange = async () => {
          const incoming = Array.from(fileInput.files || []).filter(
            (f) => f.type === "application/pdf" || f.name.toLowerCase().endsWith(".pdf")
          );
          if (!incoming.length) { toast("Please choose PDF files", "err"); return; }
          if (incoming.length !== (fileInput.files || []).length) toast("Non-PDF files were skipped.", "err");
          picked = picked.concat(incoming.map((file) => ({ file, pages: null })));
          fileInput.value = "";
          renderList();
          for (const item of picked) {
            if (!item.pages) item.pages = await countPdfPages(item.file).catch(() => null);
          }
          renderList();
          const titleEl = body.querySelector("#up-title");
          if (!titleEl.value && picked.length === 1) {
            const t = body.querySelector("#up-ch-title")?.value || "";
            if (t) titleEl.value = t + " — Handwritten Notes";
          }
        };

        body.querySelector("#up-save").onclick = async () => {
          if (!picked.length) return toast("Select at least one PDF", "err");
          const btn = body.querySelector("#up-save");
          btn.disabled = true;
          const prog = body.querySelector("#up-progress");
          const bar = prog.querySelector("i");
          prog.style.display = "block";
          bar.style.width = "6%";
          try {
            // 1. resolve unit
            let unitId = unitSel.value;
            if (unitId === "__new") {
              const title = body.querySelector("#up-unit-title").value.trim();
              if (!title) throw new Error("Give the new unit a title.");
              const u = await DB.adminSaveUnit({
                subject_id: subSel.value,
                unit_number: body.querySelector("#up-unit-no").value,
                title,
              });
              unitId = u.id;
            }
            bar.style.width = "14%";

            // 2. resolve chapter
            let chapterId = chSel.value;
            let chapterTitle = "";
            if (chapterId === "__new") {
              chapterTitle = body.querySelector("#up-ch-title").value.trim();
              if (!chapterTitle) throw new Error("Give the new chapter a title.");
              const c = await DB.adminSaveChapter({
                subject_id: subSel.value,
                unit_id: unitId,
                chapter_number: body.querySelector("#up-ch-no").value,
                title: chapterTitle,
                description: body.querySelector("#up-ch-desc").value.trim(),
                topics: body.querySelector("#up-ch-topics").value,
                is_published: body.querySelector("#up-pub").checked,
              });
              chapterId = c.id;
            } else {
              const cs = await DB.adminListChapters(subSel.value);
              chapterTitle = cs.find((c) => c.id === chapterId)?.title || "Notes";
            }
            bar.style.width = "20%";

            // 3. upload every selected PDF (full quality, untouched)
            const baseTitle = body.querySelector("#up-title").value.trim();
            const publish = body.querySelector("#up-pub").checked;
            let done = 0;
            const failed = [];
            for (const item of picked) {
              const label = baseTitle
                ? (picked.length > 1 ? baseTitle + " (" + (done + failed.length + 1) + ")" : baseTitle)
                : item.file.name.replace(/\.pdf$/i, "");
              try {
                const path = await DB.uploadPdf(item.file, subSel.value, chapterId);
                await DB.adminCreateNote({
                  chapter_id: chapterId,
                  title: label || chapterTitle + " — Handwritten Notes",
                  storage_path: path,
                  page_count: item.pages,
                  file_size: item.file.size,
                  is_published: publish,
                });
                done += 1;
              } catch (e) {
                failed.push(item.file.name + " — " + e.message);
              }
              bar.style.width = Math.round(20 + (75 * (done + failed.length)) / picked.length) + "%";
              btn.textContent = "Uploading " + (done + failed.length) + " of " + picked.length + "…";
            }
            bar.style.width = "100%";
            close();
            if (failed.length) {
              toast(done + " uploaded, " + failed.length + " failed: " + failed[0], "err");
            } else {
              toast(done + (done === 1 ? " note published" : " notes published"), "ok");
            }
            location.hash = "#/admin/chapters";
            refresh();
          } catch (e) {
            toast(e.message, "err");
            btn.disabled = false;
            btn.textContent = "Upload & publish";
            prog.style.display = "none";
          }
        };
      },
    }
  );
}

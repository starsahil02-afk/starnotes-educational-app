/* ============================================================
   STARNOTES · UI kit — icons, formatters, toast, modal
   ============================================================ */

const P = {
  atom: '<circle cx="12" cy="12" r="2.2"/><ellipse cx="12" cy="12" rx="9.5" ry="4.2"/><ellipse cx="12" cy="12" rx="9.5" ry="4.2" transform="rotate(60 12 12)"/><ellipse cx="12" cy="12" rx="9.5" ry="4.2" transform="rotate(120 12 12)"/>',
  sigma: '<path d="M17 4H7l6 8-6 8h10"/>',
  cpu: '<rect x="7" y="7" width="10" height="10" rx="2"/><path d="M4 10h3M4 14h3M17 10h3M17 14h3M10 4v3M14 4v3M10 17v3M14 17v3"/>',
  leaf: '<path d="M20 4C10 4 4 9 4 16c0 2 1 4 2 4 0-7 6-11 12-12-5 3-8 6-9 12 6 2 11-3 11-16Z"/>',
  heart: '<path d="M12 20s-7-4.4-7-9a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 4.6-7 9-7 9Z"/>',
  bolt: '<path d="M13 3 5 14h6l-1 7 8-11h-6l1-7Z"/>',
  code: '<path d="m8 8-4 4 4 4M16 8l4 4-4 4M13.5 5l-3 14"/>',
  book: '<path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H11v16H5.5A1.5 1.5 0 0 1 4 18.5Z"/><path d="M20 5.5A1.5 1.5 0 0 0 18.5 4H13v16h5.5A1.5 1.5 0 0 0 20 18.5Z"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.2-3.2"/>',
  star: '<path d="m12 3 2.9 5.9 6.5.9-4.7 4.6 1.1 6.5-5.8-3-5.8 3 1.1-6.5L2.6 9.8l6.5-.9Z"/>',
  pdf: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8Z"/><path d="M14 3v5h5"/><path d="M9 17v-3h1.5a1.5 1.5 0 0 1 0 3H9"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7.5V12l3 2"/>',
  download: '<path d="M12 3v11"/><path d="m7.5 10 4.5 4.5L16.5 10"/><path d="M4 18.5V20h16v-1.5"/>',
  bookmark: '<path d="M6 4.5A1.5 1.5 0 0 1 7.5 3h9A1.5 1.5 0 0 1 18 4.5V21l-6-3.8L6 21Z"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  chev: '<path d="m9 6 6 6-6 6"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  lock: '<rect x="5" y="10" width="14" height="10" rx="2"/><path d="M8.5 10V7.5a3.5 3.5 0 0 1 7 0V10"/>',
  upload: '<path d="M12 20V8"/><path d="m7.5 12.5 4.5-4.5 4.5 4.5"/><path d="M4 4h16"/>',
  trash: '<path d="M4 7h16M9 7V5h6v2M6.5 7l.8 13h9.4l.8-13"/>',
  edit: '<path d="M4 20h4l10-10-4-4L4 16Z"/><path d="m14.5 5.5 4 4"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  users: '<circle cx="9" cy="8" r="3.4"/><path d="M3 20c.6-3.4 3-5.4 6-5.4s5.4 2 6 5.4"/><path d="M16 5.2a3.4 3.4 0 0 1 0 6.6M18 20c-.2-1.6-.6-3-1.4-4.1"/>',
  chart: '<path d="M4 20V4"/><path d="M4 20h16"/><rect x="7" y="12" width="3" height="5" rx="1"/><rect x="12" y="8" width="3" height="9" rx="1"/><rect x="17" y="10" width="3" height="7" rx="1"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1A1.7 1.7 0 0 0 4.6 9a1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z"/>',
  logout: '<path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3"/><path d="M10 8l-4 4 4 4M6 12h9"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.4 1.4M17.6 17.6 19 19M19 5l-1.4 1.4M6.4 17.6 5 19"/>',
  moon: '<path d="M21 12.8A8.5 8.5 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z"/>',
  back: '<path d="M15 6l-6 6 6 6"/>',
  shield: '<path d="M12 3l7 3v6c0 4.2-2.9 7.4-7 9-4.1-1.6-7-4.8-7-9V6Z"/><path d="m9 12 2 2 4-4"/>',
  phone: '<path d="M6 3h3l2 5-2.5 1.5a11 11 0 0 0 5 5L15 12l5 2v3a2 2 0 0 1-2.2 2A16 16 0 0 1 4 5.2 2 2 0 0 1 6 3Z"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7"/>',
  grid: '<rect x="3" y="3" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="2"/><rect x="3" y="13.5" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="2"/>',
  layers: '<path d="m12 3 9 5-9 5-9-5Z"/><path d="m3 13 9 5 9-5"/>',
  file: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8Z"/><path d="M14 3v5h5"/>',
};

export function icon(name, cls = "") {
  const body = P[name] || P.book;
  return `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
}

export function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

export function fmtBytes(n) {
  const b = Number(n || 0);
  if (!b) return "—";
  if (b < 1024) return b + " B";
  if (b < 1024 * 1024) return (b / 1024).toFixed(0) + " KB";
  return (b / (1024 * 1024)).toFixed(1) + " MB";
}

export function fmtDate(iso) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

export function relTime(iso) {
  if (!iso) return "";
  const diff = Date.now() - new Date(iso).getTime();
  const day = 86400000;
  if (diff < 3600000) return "Just now";
  if (diff < day) return Math.floor(diff / 3600000) + "h ago";
  if (diff < 7 * day) return Math.floor(diff / day) + "d ago";
  return fmtDate(iso);
}

/* ---------------- toast ---------------- */
export function toast(message, kind = "") {
  const wrap = document.getElementById("toast-wrap");
  if (!wrap) return;
  const el = document.createElement("div");
  el.className = "toast" + (kind ? " toast--" + kind : "");
  el.innerHTML = `${kind === "err" ? icon("lock") : kind === "ok" ? icon("check") : icon("star")}<span>${esc(message)}</span>`;
  wrap.appendChild(el);
  setTimeout(() => {
    el.style.transition = "opacity .25s, transform .25s";
    el.style.opacity = "0";
    el.style.transform = "translateY(6px)";
    setTimeout(() => el.remove(), 260);
  }, 3000);
}

/* ---------------- modal ---------------- */
export function openModal(html, { onMount } = {}) {
  const root = document.getElementById("modal-root");
  const body = document.getElementById("modal-body");
  body.innerHTML = html;
  root.classList.add("is-open");
  document.body.style.overflow = "hidden";
  const close = () => closeModal();
  root.querySelectorAll("[data-close]").forEach((b) => b.addEventListener("click", close));
  if (onMount) onMount(body, close);
  return close;
}

export function closeModal() {
  const root = document.getElementById("modal-root");
  root.classList.remove("is-open");
  document.getElementById("modal-body").innerHTML = "";
  document.body.style.overflow = "";
}

export function confirmDialog(title, message, confirmLabel = "Delete") {
  return new Promise((resolve) => {
    let settled = false;
    const close = openModal(
      `<div class="modal__head"><h3>${esc(title)}</h3><button class="modal__x" data-close="1">✕</button></div>
       <p class="small muted" style="margin:0 0 18px;line-height:1.6">${esc(message)}</p>
       <div class="btn-row"><button class="btn btn--ghost" data-no="1" style="flex:1">Cancel</button>
       <button class="btn btn--danger" data-yes="1" style="flex:1">${esc(confirmLabel)}</button></div>`,
      {
        onMount(body) {
          body.querySelector("[data-yes]").onclick = () => { settled = true; close(); resolve(true); };
          body.querySelector("[data-no]").onclick = () => { settled = true; close(); resolve(false); };
        },
      }
    );
    document.getElementById("modal-root").querySelector(".modal__scrim").onclick = () => {
      if (!settled) { settled = true; close(); resolve(false); }
    };
  });
}

/* ---------------- shared blocks ---------------- */
export function subjectCard(subject, stats = {}) {
  const count = stats.chapters ?? 0;
  return `
  <a class="subject-card" href="#/subject/${encodeURIComponent(subject.id)}">
    <div class="subject-card__icon">${icon(subject.icon || "book")}</div>
    <div class="subject-card__name">${esc(subject.name)}</div>
    <div class="subject-card__meta">
      <span class="chip">${count} ${count === 1 ? "chapter" : "chapters"}</span>
      <span class="row__chev">${icon("chev")}</span>
    </div>
  </a>`;
}

export function noteRow(note) {
  const ch = note.chapters || {};
  const sub = ch.subjects?.name || "";
  const chapterId = note.chapter_id || ch.id;
  return `
  <a class="row" href="#/read/${encodeURIComponent(note.id)}">
    <div class="row__icon">${icon("pdf")}</div>
    <div class="row__body">
      <div class="row__title">${esc(note.title || ch.title || "Notes")}</div>
      <div class="row__sub">
        <span>${esc(sub || ch.title || "Notes")}</span>
        <span>•</span><span>${note.page_count || "—"} pages</span>
        <span>•</span><span>${fmtBytes(note.file_size)}</span>
        <span>•</span><span>${relTime(note.uploaded_at)}</span>
      </div>
    </div>
    <span class="row__chev">${icon("chev")}</span>
  </a>`;
}

export function chapterRow(chapter) {
  const unit = chapter.units || {};
  const sub = chapter.subjects || {};
  return `
  <a class="row" href="#/chapter/${encodeURIComponent(chapter.id)}">
    <div class="row__icon">${icon("file")}</div>
    <div class="row__body">
      <div class="row__title">${esc(chapter.title)}</div>
      <div class="row__sub">
        <span>Ch ${chapter.chapter_number}</span>
        ${unit.unit_number ? `<span>•</span><span>Unit ${unit.unit_number}</span>` : ""}
        ${sub.name ? `<span>•</span><span>${esc(sub.name)}</span>` : ""}
      </div>
    </div>
    <span class="row__chev">${icon("chev")}</span>
  </a>`;
}

export function emptyState(title, message, iconName = "star") {
  return `<div class="empty">${icon(iconName)}<h3>${esc(title)}</h3><p>${esc(message)}</p></div>`;
}

export function skeletons(n = 4, h = 96) {
  return Array.from({ length: n }).map(() => `<div class="skel" style="height:${h}px"></div>`).join("");
}

export function setActiveTab(tab) {
  document.querySelectorAll(".tabbar__item").forEach((a) => {
    a.classList.toggle("is-active", a.dataset.tab === tab);
  });
}

export function headerTitles() {
  return `<span class="appbar__name">Star<b>notes</b></span><span class="appbar__tag">Starsahil · Learn. Write. Achieve.</span>`;
}

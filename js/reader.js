/* ============================================================
   STARNOTES · in-app PDF reader
   Zoom · fullscreen · page navigation · resume · download
   ============================================================ */

import * as DB from "./db.js";
import { icon, esc, toast, fmtBytes } from "./ui.js";

const PDFJS = "https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.min.mjs";
const WORKER = "https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.worker.min.mjs";

let lib = null;
let doc = null;
let current = 1;
let zoom = 1;
let baseScale = 1;
let note = null;
let renderTask = null;
let saveTimer = null;
let loading = false;

const el = (id) => document.getElementById(id);

async function pdfjs() {
  if (lib) return lib;
  lib = await import(/* @vite-ignore */ PDFJS);
  lib.GlobalWorkerOptions.workerSrc = WORKER;
  return lib;
}

function setStatus(html) {
  const stage = el("rd-stage");
  stage.querySelectorAll("canvas").forEach((c) => c.remove());
  const status = el("rd-status");
  if (status) {
    status.innerHTML = html;
    status.style.display = "grid";
  }
}

function hideStatus() {
  const s = el("rd-status");
  if (s) s.style.display = "none";
}

function updateChrome() {
  el("rd-page").value = current;
  el("rd-total").textContent = doc ? doc.numPages : "–";
  el("rd-zoom").textContent = Math.round(zoom * 100) + "%";
}

async function renderPage(num) {
  if (!doc) return;
  if (renderTask) {
    try { renderTask.cancel(); } catch { /* noop */ }
  }
  const page = await doc.getPage(num);
  const viewport = page.getViewport({ scale: 1 });
  const stage = el("rd-stage");
  const avail = Math.max(240, stage.clientWidth - 28);
  baseScale = avail / viewport.width;
  const scale = baseScale * zoom;
  const vp = page.getViewport({ scale });

  const canvas = document.createElement("canvas");
  const ratio = Math.min(window.devicePixelRatio || 1, 2.5);
  canvas.width = Math.floor(vp.width * ratio);
  canvas.height = Math.floor(vp.height * ratio);
  canvas.style.width = Math.floor(vp.width) + "px";
  canvas.style.height = Math.floor(vp.height) + "px";

  stage.querySelectorAll("canvas").forEach((c) => c.remove());
  stage.appendChild(canvas);
  hideStatus();

  const ctx = canvas.getContext("2d", { alpha: false });
  renderTask = page.render({
    canvasContext: ctx,
    viewport: vp,
    transform: ratio !== 1 ? [ratio, 0, 0, ratio, 0, 0] : null,
  });
  try {
    await renderTask.promise;
  } catch (e) {
    if (e?.name !== "RenderingCancelledException") console.warn(e);
  }
  updateChrome();

  if (note?.id) {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => DB.saveProgress(note.id, current).catch(() => {}), 900);
  }
}

function goTo(num) {
  if (!doc) return;
  const next = Math.min(Math.max(1, Number(num) || 1), doc.numPages);
  if (next === current) return;
  current = next;
  renderPage(current);
  el("rd-stage").scrollTo({ top: 0, behavior: "smooth" });
}

function setZoom(z) {
  zoom = Math.min(3, Math.max(0.5, Number(z.toFixed(2))));
  renderPage(current);
}

export async function openReader(noteId) {
  const reader = el("reader");
  reader.classList.add("is-open");
  document.body.style.overflow = "hidden";
  setStatus(`<div><div class="spinner"></div>Opening your notes…</div>`);
  el("rd-title").textContent = "Loading…";

  try {
    note = await DB.getNote(noteId);
    if (!note) throw new Error("This note could not be found.");
    el("rd-title").textContent = note.title || "Handwritten notes";
    document.title = (note.title || "Notes") + " · STARNOTES";

    if (DB.isPreview() || !note.storage_path) {
      setStatus(
        `<div><h3 style="color:#fff;margin:0 0 8px">${esc(note.title || "Notes")}</h3>
         <p style="max-width:340px;line-height:1.65;margin:0 auto">This is a preview catalogue entry, so no PDF is attached.
         Once the administrator uploads the handwritten PDF from the admin panel, it opens here with zoom,
         page navigation and full-screen reading.</p></div>`
      );
      el("rd-total").textContent = note.page_count || "–";
      return;
    }

    const url = await DB.signedUrlFor(note.storage_path, 3600);
    const pdf = await pdfjs();
    doc = await pdf.getDocument({ url, cMapUrl: undefined }).promise;
    const saved = await DB.getProgress(note.id).catch(() => 1);
    current = Math.min(Math.max(1, saved || 1), doc.numPages);
    zoom = 1;
    await renderPage(current);
    if (current > 1) toast("Resumed from page " + current, "ok");
  } catch (e) {
    setStatus(
      `<div><h3 style="color:#fff;margin:0 0 8px">Could not open this PDF</h3>
       <p style="max-width:320px;line-height:1.6;margin:0 auto">${esc(e.message)}</p></div>`
    );
  }
}

export function closeReader() {
  const reader = el("reader");
  reader.classList.remove("is-open");
  document.body.style.overflow = "";
  document.title = "STARNOTES · STARSAHIL — B.Tech 1st Semester Handwritten Notes";
  if (note?.id && current) DB.saveProgress(note.id, current).catch(() => {});
  if (doc) { try { doc.destroy(); } catch { /* noop */ } }
  doc = null;
  note = null;
  current = 1;
  zoom = 1;
  setStatus("");
}

async function downloadCurrent() {
  if (!note) return;
  if (DB.isPreview() || !note.storage_path) {
    toast("No PDF attached to this preview entry.", "err");
    return;
  }
  const btn = el("rd-dl");
  btn.disabled = true;
  try {
    const url = await DB.signedUrlFor(note.storage_path, 600);
    const res = await fetch(url);
    if (!res.ok) throw new Error("Download failed (" + res.status + ")");
    const blob = await res.blob();
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = (note.title || "starnotes").replace(/[^\w\s.-]+/g, "").trim().replace(/\s+/g, "_") + ".pdf";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    await DB.recordDownload(note.id).catch(() => {});
    toast("Downloaded · " + fmtBytes(blob.size), "ok");
  } catch (e) {
    toast(e.message, "err");
  } finally {
    btn.disabled = false;
  }
}

async function toggleBookmarkHere() {
  const chapterId = note?.chapter_id || note?.chapters?.id;
  if (!chapterId) return;
  try {
    const on = await DB.toggleBookmark(chapterId);
    el("rd-bm").style.color = on ? "#F2D98B" : "";
    toast(on ? "Chapter bookmarked." : "Bookmark removed.", on ? "ok" : "");
  } catch (e) {
    toast(e.message, "err");
  }
}

function toggleFullscreen() {
  if (!document.fullscreenElement) {
    (el("reader") || document.documentElement).requestFullscreen?.().catch(() => {});
  } else {
    document.exitFullscreen?.().catch(() => {});
  }
}

/* ---------------- wiring ---------------- */
export function initReader() {
  el("rd-close").onclick = closeReader;
  el("rd-prev").onclick = () => goTo(current - 1);
  el("rd-next").onclick = () => goTo(current + 1);
  el("rd-page").onchange = (e) => goTo(e.target.value);
  el("rd-zoom-in").onclick = () => setZoom(zoom + 0.2);
  el("rd-zoom-out").onclick = () => setZoom(zoom - 0.2);
  el("rd-fit").onclick = () => setZoom(1);
  el("rd-fs").onclick = toggleFullscreen;
  el("rd-dl").onclick = downloadCurrent;
  el("rd-bm").onclick = toggleBookmarkHere;

  let lastTap = 0;
  el("rd-stage").addEventListener("touchend", () => {
    const now = Date.now();
    if (now - lastTap < 300) setZoom(zoom > 1 ? 1 : 2);
    lastTap = now;
  });

  window.addEventListener("keydown", (e) => {
    if (!el("reader").classList.contains("is-open")) return;
    if (e.key === "ArrowRight" || e.key === "PageDown") goTo(current + 1);
    if (e.key === "ArrowLeft" || e.key === "PageUp") goTo(current - 1);
    if (e.key === "Escape" && !document.fullscreenElement) closeReader();
    if (e.key === "+" || e.key === "=") setZoom(zoom + 0.2);
    if (e.key === "-") setZoom(zoom - 0.2);
  });

  let resizeTimer = null;
  window.addEventListener("resize", () => {
    if (!doc) return;
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => renderPage(current), 220);
  });
}

/** page count of a local PDF File — used by the admin upload form */
export async function countPdfPages(file) {
  const pdf = await pdfjs();
  const buf = await file.arrayBuffer();
  const d = await pdf.getDocument({ data: new Uint8Array(buf) }).promise;
  const n = d.numPages;
  try { d.destroy(); } catch { /* noop */ }
  return n;
}

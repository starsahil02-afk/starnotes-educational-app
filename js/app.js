/* ============================================================
   STARNOTES · app bootstrap + router
   ============================================================ */

import * as DB from "./db.js";
import { initReader, openReader, closeReader } from "./reader.js";
import { icon, esc, toast, setActiveTab, closeModal, confirmDialog } from "./ui.js";
import { renderAuth, renderResetPassword, resetAuthState } from "./auth.js";
import * as Screens from "./screens.js";
import { admin } from "./admin.js";

const state = {
  profile: null,
  session: null,
  ready: false,
  rendering: false,
  recovery: false,
};

/* ------------------------------ theme ------------------------------ */
function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  localStorage.setItem("sn_theme", theme);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", theme === "dark" ? "#040C18" : "#061428");
  const lbl = document.getElementById("theme-label");
  if (lbl) lbl.textContent = theme === "dark" ? "Dark mode" : "Light mode";
}
function initTheme() {
  const saved = localStorage.getItem("sn_theme");
  const prefersDark = window.matchMedia?.("(prefers-color-scheme: dark)").matches;
  applyTheme(saved || (prefersDark ? "dark" : "light"));
}
function toggleTheme() {
  applyTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark");
}

/* ------------------------------ chrome ------------------------------ */
function showChrome(on) {
  document.getElementById("appbar").hidden = !on;
  document.getElementById("tabbar").hidden = !on;
  document.body.dataset.auth = on ? "on" : "off";
}

/* ------------------------------ routing ------------------------------ */
function parseHash() {
  const raw = (location.hash || "#/home").replace(/^#/, "");
  const [pathPart, queryPart] = raw.split("?");
  const parts = pathPart.split("/").filter(Boolean);
  const params = new URLSearchParams(queryPart || "");
  return { parts, params };
}

const PUBLIC_ROUTES = new Set(["privacy", "terms"]);

async function render() {
  if (state.rendering) return;
  state.rendering = true;
  const view = document.getElementById("view");
  const { parts, params } = parseHash();
  const root = parts[0] || "home";

  const authed = Boolean(state.profile);

  // Opened from a password-recovery email: nothing else is reachable until
  // the user sets a new password or cancels (which signs them out).
  if (state.recovery) {
    showChrome(false);
    renderResetPassword(view, {
      onDone: async () => {
        state.recovery = false;
        try { state.profile = await DB.getProfile(); } catch { /* ignore */ }
        location.hash = "#/home";
        render();
      },
      onCancel: async () => {
        state.recovery = false;
        try { await DB.signOut(); } catch { /* ignore */ }
        state.profile = null;
        state.session = null;
        location.hash = "#/home";
        render();
      },
    });
    state.rendering = false;
    return;
  }

  if (!authed && !PUBLIC_ROUTES.has(root)) {
    showChrome(false);
    renderAuth(view, () => boot());
    state.rendering = false;
    return;
  }
  if (authed) showChrome(true);

  view.innerHTML = `<div class="grid" style="gap:12px">
      <div class="skel" style="height:120px"></div>
      <div class="skel" style="height:88px"></div>
      <div class="skel" style="height:88px"></div>
    </div>`;

  let out = { html: "" };
  try {
    switch (root) {
      case "home":
        out = await Screens.home(state);
        break;
      case "subjects":
        out = await Screens.subjects(state);
        break;
      case "subject":
        out = await Screens.subject(state, parts[1]);
        break;
      case "chapter":
        out = await Screens.chapter(state, parts[1]);
        break;
      case "bookmarks":
        out = await Screens.bookmarks();
        break;
      case "downloads":
        out = await Screens.downloads();
        break;
      case "profile":
        out = await Screens.profile(state);
        break;
      case "search":
        out = await Screens.searchScreen(state, params.get("q") || "");
        break;
      case "privacy":
        out = Screens.legal("privacy");
        break;
      case "terms":
        out = Screens.legal("terms");
        break;
      case "admin":
        out = await admin(state, parts[1] || "overview");
        break;
      case "read": {
        const noteId = parts[1];
        out = { html: `<div class="empty"><div class="spinner" style="border-top-color:var(--gold)"></div><p>Opening notes…</p></div>` };
        setTimeout(() => openReader(noteId), 60);
        break;
      }
      default:
        out = { html: Screens.notFound() };
    }
  } catch (e) {
    console.error(e);
    out = {
      html: `<div class="notice notice--err" style="margin-top:20px">${icon("lock")}
        <div><b>Something went wrong.</b><br/>${esc(e.message)}<br/>
        <a href="#/home" style="text-decoration:underline">Back to home</a></div></div>`,
    };
  }

  view.innerHTML = out.html;
  view.classList.remove("view-enter");
  void view.offsetWidth;
  view.classList.add("view-enter");

  if (out.tab) setActiveTab(out.tab);
  if (typeof out.onMount === "function") {
    try { out.onMount(view); } catch (e) { console.warn(e); }
  }
  window.scrollTo({ top: 0, behavior: "instant" in document.documentElement.style ? "instant" : "auto" });
  state.rendering = false;
}

/* ------------------------------ global events ------------------------------ */
function wireGlobal() {
  document.getElementById("btn-theme").addEventListener("click", toggleTheme);
  document.getElementById("btn-search").addEventListener("click", () => {
    location.hash = "#/search";
  });

  document.addEventListener("click", async (e) => {
    const t = e.target.closest("[data-action]");
    if (!t) return;
    const action = t.dataset.action;
    const id = t.dataset.id;

    if (action === "toggle-unit") {
      t.closest(".unit")?.classList.toggle("is-open");
      return;
    }

    if (action === "bookmark") {
      try {
        const on = await DB.toggleBookmark(id);
        const label = t.querySelector("[data-bm-label]");
        if (label) label.textContent = on ? "Bookmarked" : "Bookmark chapter";
        t.style.color = on ? "var(--gold-deep)" : "";
        toast(on ? "Chapter bookmarked." : "Bookmark removed.", on ? "ok" : "");
      } catch (err) {
        toast(err.message, "err");
      }
      return;
    }

    if (action === "unbookmark") {
      try {
        await DB.toggleBookmark(id);
        toast("Bookmark removed", "ok");
        render();
      } catch (err) { toast(err.message, "err"); }
      return;
    }

    if (action === "open-note") {
      openReader(id);
      return;
    }

    if (action === "download-note") {
      const path = t.dataset.path;
      if (!path) return toast("No PDF attached.", "err");
      try {
        toast("Preparing download…");
        const url = await DB.signedUrlFor(path, 600);
        const res = await fetch(url);
        const blob = await res.blob();
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = "starnotes-" + id + ".pdf";
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 4000);
        await DB.recordDownload(id).catch(() => {});
        toast("Downloaded", "ok");
      } catch (err) { toast(err.message, "err"); }
      return;
    }

    if (action === "save-profile") {
      const name = document.getElementById("pf-name")?.value.trim();
      const college = document.getElementById("pf-college")?.value.trim();
      const branch = document.getElementById("pf-branch")?.value.trim();
      if (DB.isPreview()) return toast("Connect the backend to save a profile.", "err");
      try {
        await DB.updateProfile({ full_name: name, college, branch });
        state.profile = { ...state.profile, full_name: name, college, branch };
        toast("Profile updated", "ok");
      } catch (err) { toast(err.message, "err"); }
      return;
    }

    if (action === "toggle-theme") {
      toggleTheme();
      return;
    }

    if (action === "backend-setup") {
      Screens.backendModal();
      return;
    }

    if (action === "logout") {
      const ok = await confirmDialog("Log out?", "You will need your email and password to sign in again.", "Log out");
      if (!ok) return;
      try {
        await DB.signOut();
      } catch { /* ignore */ }
      sessionStorage.removeItem("sn_preview");
      resetAuthState();
      state.profile = null;
      state.session = null;
      location.hash = "#/home";
      render();
      toast("Logged out", "ok");
      return;
    }
  });

  // search form (any screen)
  document.addEventListener("submit", (e) => {
    const form = e.target;
    if (form && form.id === "search-form") {
      e.preventDefault();
      const q = form.querySelector("input[name=q]")?.value.trim() || "";
      location.hash = "#/search?q=" + encodeURIComponent(q);
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeModal();
  });

  window.addEventListener("hashchange", () => {
    closeModal();
    if (document.getElementById("reader").classList.contains("is-open")) closeReader();
    render();
  });
}

/* ------------------------------ boot ------------------------------ */
let wired = false;

async function boot({ skipAuthCheck = false } = {}) {
  if (!wired) {
    wired = true;
    initTheme();
    initReader();
    wireGlobal();
    registerServiceWorker();
  }

  if (!skipAuthCheck) {
    if (DB.isPreview()) {
      if (sessionStorage.getItem("sn_preview") === "1") {
        state.profile = { full_name: "Guest", phone: "", role: "student", preview: true };
      }
    } else {
      try {
        const redirect = await DB.consumeAuthRedirect();
        if (redirect?.error) toast(redirect.error, "err");
        else if (redirect?.type === "recovery") state.recovery = true;
        else if (redirect) toast("Email confirmed. Welcome to Starnotes.", "ok");

        const s = await DB.session();
        if (s) {
          state.session = s;
          state.profile = await DB.getProfile();
          DB.onAuthChange(async (event) => {
            if (event === "SIGNED_OUT") {
              state.recovery = false;
              state.profile = null;
              render();
            }
          }).catch(() => {});
        }
      } catch (e) {
        console.warn("session check failed", e);
        toast("Could not reach the backend. Check your connection.", "err");
      }
    }
  }

  if (!location.hash) location.hash = "#/home";
  await render();
}

function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) return;
  if (location.protocol === "file:") return;
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  });
}

window.addEventListener("online", () => toast("Back online", "ok"));
window.addEventListener("offline", () => toast("You are offline — cached pages still work.", "err"));

document.addEventListener("DOMContentLoaded", boot);

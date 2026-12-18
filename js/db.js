/* ============================================================
   STARNOTES · data layer
   Live mode  → Supabase (Postgres + Auth + Storage, RLS enforced)
   Preview    → local demo catalogue (no accounts, no fake login)
   ============================================================ */

import { getConfig, isConfigured } from "./config.js";
import { DEMO_SUBJECTS, DEMO_UNITS, DEMO_CHAPTERS, DEMO_NOTES } from "./demo-data.js";

const SB_CDN = "https://esm.sh/@supabase/supabase-js@2";

let _client = null;
let _clientPromise = null;

export function mode() {
  return isConfigured() ? "live" : "preview";
}
export function isPreview() {
  return mode() === "preview";
}

export async function client() {
  if (_client) return _client;
  if (!isConfigured()) throw new Error("Backend is not configured yet.");
  if (!_clientPromise) {
    const url = getConfig().supabaseUrl;
    const key = getConfig().supabaseAnonKey;
    _clientPromise = import(/* @vite-ignore */ SB_CDN)
      .then((mod) => {
        _client = mod.createClient(url, key, {
          auth: {
            persistSession: true,
            autoRefreshToken: true,
            detectSessionInUrl: false,
            storageKey: "sn_auth_v1",
          },
          global: { headers: { "x-application-name": "starnotes" } },
        });
        return _client;
      })
      .catch((e) => {
        _clientPromise = null;
        throw new Error(
          "Could not load the Supabase client library. Check your internet connection. (" + e.message + ")"
        );
      });
  }
  return _clientPromise;
}

function fail(error, fallback = "Something went wrong.") {
  const msg = error?.message || error?.error_description || fallback;
  throw new Error(msg);
}

/* ---------------- preview helpers ---------------- */
const PREVIEW_BM = "sn_preview_bookmarks_v1";
function previewBookmarks() {
  try { return JSON.parse(localStorage.getItem(PREVIEW_BM) || "[]"); } catch { return []; }
}
function setPreviewBookmarks(ids) {
  localStorage.setItem(PREVIEW_BM, JSON.stringify(ids));
}
function localJson(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key) || "null") ?? fallback; } catch { return fallback; }
}

function decorateNote(n) {
  const ch = DEMO_CHAPTERS.find((c) => c.id === n.chapter_id);
  const sub = DEMO_SUBJECTS.find((s) => s.id === ch?.subject_id);
  const unit = DEMO_UNITS.find((u) => u.id === ch?.unit_id);
  return {
    ...n,
    chapters: {
      id: ch?.id,
      title: ch?.title,
      chapter_number: ch?.chapter_number,
      unit_id: ch?.unit_id,
      subject_id: ch?.subject_id,
      subjects: { id: sub?.id, name: sub?.name },
      units: { unit_number: unit?.unit_number, title: unit?.title },
    },
  };
}

/* ============================================================
   CATALOGUE
   ============================================================ */

export async function listSubjects() {
  if (isPreview()) return DEMO_SUBJECTS.slice();
  const sb = await client();
  const { data, error } = await sb
    .from("subjects")
    .select("id,name,description,icon,cover_url,is_extra,sort_order")
    .eq("is_published", true)
    .order("sort_order", { ascending: true })
    .order("name", { ascending: true });
  if (error) fail(error, "Could not load subjects.");
  return data || [];
}

export async function getSubject(id) {
  if (isPreview()) return DEMO_SUBJECTS.find((s) => s.id === id) || null;
  const sb = await client();
  const { data, error } = await sb.from("subjects").select("*").eq("id", id).maybeSingle();
  if (error) fail(error, "Could not load this subject.");
  return data;
}

export async function listUnits(subjectId) {
  if (isPreview()) {
    return DEMO_UNITS.filter((u) => u.subject_id === subjectId).sort((a, b) => a.unit_number - b.unit_number);
  }
  const sb = await client();
  const { data, error } = await sb
    .from("units")
    .select("id,subject_id,unit_number,title")
    .eq("subject_id", subjectId)
    .order("unit_number", { ascending: true });
  if (error) fail(error, "Could not load units.");
  return data || [];
}

export async function listChapters(subjectId, { includeDrafts = false } = {}) {
  if (isPreview()) {
    return DEMO_CHAPTERS.filter((c) => c.subject_id === subjectId).sort(
      (a, b) => a.chapter_number - b.chapter_number
    );
  }
  const sb = await client();
  let q = sb
    .from("chapters")
    .select("id,unit_id,subject_id,chapter_number,title,description,topics,is_published")
    .eq("subject_id", subjectId)
    .order("chapter_number", { ascending: true });
  if (!includeDrafts) q = q.eq("is_published", true);
  const { data, error } = await q;
  if (error) fail(error, "Could not load chapters.");
  return data || [];
}

export async function getChapter(id) {
  if (isPreview()) {
    const ch = DEMO_CHAPTERS.find((c) => c.id === id);
    if (!ch) return null;
    const unit = DEMO_UNITS.find((u) => u.id === ch.unit_id);
    const subject = DEMO_SUBJECTS.find((s) => s.id === ch.subject_id);
    return { ...ch, units: unit, subjects: subject };
  }
  const sb = await client();
  const { data, error } = await sb
    .from("chapters")
    .select("*, units(id,unit_number,title), subjects(id,name)")
    .eq("id", id)
    .maybeSingle();
  if (error) fail(error, "Could not load this chapter.");
  return data;
}

export async function listNotes({ chapterId = null, limit = 60, order = "uploaded_at" } = {}) {
  if (isPreview()) {
    let rows = DEMO_NOTES.map(decorateNote);
    if (chapterId) rows = rows.filter((n) => n.chapter_id === chapterId);
    return rows.slice(0, limit);
  }
  const sb = await client();
  let q = sb
    .from("notes")
    .select(
      "id,chapter_id,title,storage_path,page_count,file_size,uploaded_at,download_count,is_published," +
        "chapters(id,title,chapter_number,unit_id,subject_id,subjects(id,name),units(unit_number,title))"
    )
    .eq("is_published", true)
    .order(order, { ascending: order === "uploaded_at" ? false : false })
    .limit(limit);
  if (chapterId) q = q.eq("chapter_id", chapterId);
  const { data, error } = await q;
  if (error) fail(error, "Could not load notes.");
  return data || [];
}

export async function recentNotes(limit = 6) {
  if (isPreview()) {
    return DEMO_NOTES.map(decorateNote)
      .sort((a, b) => new Date(b.uploaded_at) - new Date(a.uploaded_at))
      .slice(0, limit);
  }
  return listNotes({ limit });
}

export async function popularNotes(limit = 6) {
  if (isPreview()) {
    return DEMO_NOTES.map(decorateNote)
      .sort((a, b) => b.download_count - a.download_count)
      .slice(0, limit);
  }
  return listNotes({ limit, order: "download_count" });
}


export async function getNote(id) {
  if (isPreview()) {
    const n = DEMO_NOTES.find((x) => x.id === id);
    return n ? decorateNote(n) : null;
  }
  const sb = await client();
  const { data, error } = await sb
    .from("notes")
    .select("*, chapters(id,title,chapter_number,subject_id,unit_id,subjects(id,name),units(unit_number,title))")
    .eq("id", id)
    .maybeSingle();
  if (error) fail(error, "Could not open this note.");
  return data;
}

/** chapter counts + note counts per subject, for the subject cards */
export async function subjectStats() {
  if (isPreview()) {
    const out = {};
    for (const s of DEMO_SUBJECTS) {
      const chs = DEMO_CHAPTERS.filter((c) => c.subject_id === s.id);
      out[s.id] = {
        chapters: chs.length,
        units: DEMO_UNITS.filter((u) => u.subject_id === s.id).length,
        notes: DEMO_NOTES.filter((n) => chs.some((c) => c.id === n.chapter_id)).length,
      };
    }
    return out;
  }
  const sb = await client();
  const { data, error } = await sb.rpc("subject_stats");
  if (error) {
    // graceful fallback if the RPC was not installed
    const { data: chs } = await sb.from("chapters").select("subject_id").eq("is_published", true);
    const out = {};
    (chs || []).forEach((c) => {
      out[c.subject_id] = out[c.subject_id] || { chapters: 0, units: 0, notes: 0 };
      out[c.subject_id].chapters += 1;
    });
    return out;
  }
  const out = {};
  (data || []).forEach((r) => {
    out[r.subject_id] = {
      chapters: Number(r.chapter_count || 0),
      units: Number(r.unit_count || 0),
      notes: Number(r.note_count || 0),
    };
  });
  return out;
}

/* ============================================================
   SEARCH
   ============================================================ */
export async function search(term) {
  const q = String(term || "").trim();
  if (q.length < 2) return { subjects: [], chapters: [], notes: [] };
  const needle = q.toLowerCase();

  if (isPreview()) {
    const subjects = DEMO_SUBJECTS.filter((s) => s.name.toLowerCase().includes(needle));
    const chapters = DEMO_CHAPTERS.filter((c) => {
      const sub = DEMO_SUBJECTS.find((s) => s.id === c.subject_id);
      const unit = DEMO_UNITS.find((u) => u.id === c.unit_id);
      const hay = [
        c.title, c.description, (c.topics || []).join(" "),
        sub?.name, "unit " + (unit?.unit_number ?? ""), "chapter " + c.chapter_number,
      ].join(" ").toLowerCase();
      return hay.includes(needle);
    }).map((c) => ({
      ...c,
      subjects: DEMO_SUBJECTS.find((s) => s.id === c.subject_id),
      units: DEMO_UNITS.find((u) => u.id === c.unit_id),
    }));
    const notes = DEMO_NOTES.map(decorateNote).filter((n) => n.title.toLowerCase().includes(needle));
    return { subjects, chapters, notes };
  }

  const sb = await client();
  const safe = q.replace(/[%,()*]/g, " ").trim();
  const [subRes, chRes] = await Promise.all([
    sb.from("subjects").select("id,name,description,is_extra")
      .eq("is_published", true).ilike("name", `%${safe}%`).limit(8),
    sb.from("chapters")
      .select("id,title,chapter_number,description,topics,subject_id,unit_id,subjects(id,name),units(unit_number,title)")
      .eq("is_published", true)
      .or(`title.ilike.%${safe}%,description.ilike.%${safe}%,topics_text.ilike.%${safe}%`)
      .limit(40),
  ]);
  if (subRes.error) fail(subRes.error, "Search failed.");
  if (chRes.error) fail(chRes.error, "Search failed.");
  return { subjects: subRes.data || [], chapters: chRes.data || [], notes: [] };
}

/* ============================================================
   AUTH + PROFILE
   ============================================================ */
function friendlyAuthError(error, fallback) {
  const m = String(error?.message || "").toLowerCase();
  if (m.includes("invalid login")) return "Incorrect email or password.";
  if (m.includes("email not confirmed")) return "Please confirm your email first (check your inbox), then sign in.";
  if (m.includes("already registered") || m.includes("already been registered")) return "This email already has an account. Try signing in.";
  if (m.includes("registration is closed") || m.includes("signups not allowed") || m.includes("database error saving new user"))
    return "New registrations are closed. Ask the owner for access.";
  if (m.includes("same password")) return "Choose a password different from your old one.";
  if (m.includes("rate limit") || m.includes("too many")) return "Too many attempts. Please wait a minute and try again.";
  if (m.includes("password") && m.includes("characters")) return "Password must be at least 8 characters.";
  if (m.includes("failed to fetch") || m.includes("network")) return "Cannot reach the server. Check your connection.";
  return error?.message || fallback;
}

export async function signInEmail(email, password) {
  if (isPreview()) throw new Error("Connect the backend first to sign in.");
  const sb = await client();
  const { data, error } = await sb.auth.signInWithPassword({ email, password });
  if (error) throw new Error(friendlyAuthError(error, "Could not sign in."));
  return data;
}

export async function signUpEmail(email, password, fullName = "") {
  if (isPreview()) throw new Error("Connect the backend first to create an account.");
  const sb = await client();
  const { data, error } = await sb.auth.signUp({
    email,
    password,
    options: { data: { full_name: fullName }, emailRedirectTo: authRedirectUrl() },
  });
  if (error) throw new Error(friendlyAuthError(error, "Could not create the account."));
  return data;
}

// Where Supabase email links (confirm / recover) send the user back to.
// Must be listed under Authentication → URL Configuration → Redirect URLs.
function authRedirectUrl() {
  return location.origin + location.pathname;
}

export async function resetPassword(email) {
  if (isPreview()) throw new Error("Connect the backend first.");
  const sb = await client();
  const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: authRedirectUrl() });
  if (error) throw new Error(friendlyAuthError(error, "Could not send the reset email."));
  return true;
}

/* Reads the tokens Supabase appends to the URL after an email link
   (#access_token=…&type=recovery) and turns them into a session.
   The hash is removed immediately so the hash router never sees the tokens.
   Returns { type, error } or null when the URL carries no auth data. */
export async function consumeAuthRedirect() {
  if (isPreview()) return null;
  const raw = location.hash.replace(/^#/, "");
  if (!raw || raw.startsWith("/")) return null;
  const p = new URLSearchParams(raw);
  const hasTokens = p.get("access_token") && p.get("refresh_token");
  const hasError = p.get("error") || p.get("error_code");
  if (!hasTokens && !hasError) return null;

  history.replaceState(null, "", location.pathname + location.search + "#/home");

  if (hasError) {
    const code = p.get("error_code") || "";
    const expired = code === "otp_expired" || /expired|invalid/i.test(p.get("error_description") || "");
    return {
      type: p.get("type") || "error",
      error: expired
        ? "This link has expired or was already used. Request a new one."
        : (p.get("error_description") || "The email link could not be used.").replace(/\+/g, " "),
    };
  }

  const sb = await client();
  const { error } = await sb.auth.setSession({
    access_token: p.get("access_token"),
    refresh_token: p.get("refresh_token"),
  });
  if (error) return { type: p.get("type") || "error", error: "This link has expired or was already used. Request a new one." };
  return { type: p.get("type") || "signup", error: null };
}

export async function updatePassword(newPassword) {
  if (isPreview()) throw new Error("Connect the backend first.");
  const sb = await client();
  const { error } = await sb.auth.updateUser({ password: newPassword });
  if (error) throw new Error(friendlyAuthError(error, "Could not update your password."));
  return true;
}

// Public sign-up switch (see supabase/schema.sql §8). If the function does not
// exist yet (schema not re-run) we assume open; the database still enforces it.
export async function registrationOpen() {
  if (isPreview()) return true;
  try {
    const sb = await client();
    const { data, error } = await sb.rpc("registration_open");
    if (error) return true;
    return data !== false;
  } catch {
    return true;
  }
}

export async function signOut() {
  if (isPreview()) return;
  const sb = await client();
  await sb.auth.signOut();
}

export async function session() {
  if (isPreview()) return null;
  const sb = await client();
  const { data } = await sb.auth.getSession();
  return data?.session || null;
}

export async function onAuthChange(cb) {
  const sb = await client();
  const { data } = sb.auth.onAuthStateChange((event, s) => cb(event, s));
  return () => data?.subscription?.unsubscribe?.();
}

export async function getProfile() {
  if (isPreview()) return null;
  const sb = await client();
  const { data: auth } = await sb.auth.getUser();
  const user = auth?.user;
  if (!user) return null;
  const { data, error } = await sb.from("profiles").select("*").eq("id", user.id).maybeSingle();
  if (error) fail(error, "Could not load your profile.");
  if (data) return data;
  // profile row should be created by a DB trigger; create defensively if missing
  const row = { id: user.id, email: user.email || null, phone: user.phone || null, full_name: "", role: "student" };
  await sb.from("profiles").insert(row);
  return row;
}

export async function updateProfile(patch) {
  const sb = await client();
  const { data: auth } = await sb.auth.getUser();
  if (!auth?.user) throw new Error("Please sign in again.");
  const allowed = { full_name: patch.full_name, college: patch.college, branch: patch.branch };
  const { error } = await sb.from("profiles").update(allowed).eq("id", auth.user.id);
  if (error) fail(error, "Could not save your profile.");
  return true;
}

/* ============================================================
   BOOKMARKS / DOWNLOADS / PROGRESS
   ============================================================ */
export async function listBookmarks() {
  if (isPreview()) {
    const ids = previewBookmarks();
    return DEMO_CHAPTERS.filter((c) => ids.includes(c.id)).map((c) => ({
      ...c,
      subjects: DEMO_SUBJECTS.find((s) => s.id === c.subject_id),
      units: DEMO_UNITS.find((u) => u.id === c.unit_id),
    }));
  }
  const sb = await client();
  const { data: auth } = await sb.auth.getUser();
  if (!auth?.user) return [];
  const { data, error } = await sb
    .from("bookmarks")
    .select("chapter_id,created_at,chapters(id,title,chapter_number,subject_id,unit_id,subjects(name),units(unit_number,title))")
    .eq("user_id", auth.user.id)
    .order("created_at", { ascending: false });
  if (error) fail(error, "Could not load bookmarks.");
  return (data || []).map((b) => ({ ...b.chapters, bookmarked_at: b.created_at }));
}

export async function isBookmarked(chapterId) {
  if (isPreview()) return previewBookmarks().includes(chapterId);
  const sb = await client();
  const { data: auth } = await sb.auth.getUser();
  if (!auth?.user) return false;
  const { data } = await sb
    .from("bookmarks").select("chapter_id")
    .eq("user_id", auth.user.id).eq("chapter_id", chapterId).maybeSingle();
  return Boolean(data);
}

export async function toggleBookmark(chapterId) {
  if (isPreview()) {
    const ids = previewBookmarks();
    const has = ids.includes(chapterId);
    setPreviewBookmarks(has ? ids.filter((x) => x !== chapterId) : [...ids, chapterId]);
    return !has;
  }
  const sb = await client();
  const { data: auth } = await sb.auth.getUser();
  if (!auth?.user) throw new Error("Please sign in to bookmark chapters.");
  const uid = auth.user.id;
  const { data: existing } = await sb
    .from("bookmarks").select("chapter_id").eq("user_id", uid).eq("chapter_id", chapterId).maybeSingle();
  if (existing) {
    const { error } = await sb.from("bookmarks").delete().eq("user_id", uid).eq("chapter_id", chapterId);
    if (error) fail(error, "Could not remove bookmark.");
    return false;
  }
  const { error } = await sb.from("bookmarks").insert({ user_id: uid, chapter_id: chapterId });
  if (error) fail(error, "Could not save bookmark.");
  return true;
}

export async function listDownloads() {
  if (isPreview()) return DEMO_NOTES.map(decorateNote).slice(0, 4).map((n) => ({ ...n, downloaded_at: n.uploaded_at }));
  const sb = await client();
  const { data: auth } = await sb.auth.getUser();
  if (!auth?.user) return [];
  const { data, error } = await sb
    .from("downloads")
    .select("created_at,notes(id,title,storage_path,page_count,file_size,chapter_id,chapters(title,subject_id,subjects(name)))")
    .eq("user_id", auth.user.id)
    .order("created_at", { ascending: false })
    .limit(60);
  if (error) fail(error, "Could not load your downloads.");
  return (data || []).filter((d) => d.notes).map((d) => ({ ...d.notes, downloaded_at: d.created_at }));
}

export async function recordDownload(noteId) {
  if (isPreview()) return;
  const sb = await client();
  const { data: auth } = await sb.auth.getUser();
  if (!auth?.user) return;
  await sb.from("downloads").insert({ user_id: auth.user.id, note_id: noteId });
  await sb.rpc("increment_note_download", { p_note: noteId });
}

export async function saveProgress(noteId, page) {
  if (isPreview()) {
    localStorage.setItem("sn_progress_" + noteId, String(page));
    return;
  }
  const sb = await client();
  const { data: auth } = await sb.auth.getUser();
  if (!auth?.user) return;
  await sb.from("reading_progress").upsert(
    { user_id: auth.user.id, note_id: noteId, page, updated_at: new Date().toISOString() },
    { onConflict: "user_id,note_id" }
  );
}

export async function getProgress(noteId) {
  if (isPreview()) return Number(localStorage.getItem("sn_progress_" + noteId) || 1);
  const sb = await client();
  const { data: auth } = await sb.auth.getUser();
  if (!auth?.user) return 1;
  const { data } = await sb
    .from("reading_progress").select("page")
    .eq("user_id", auth.user.id).eq("note_id", noteId).maybeSingle();
  return data?.page || 1;
}

export async function recordView(chapterId) {
  if (isPreview()) {
    const list = localJson("sn_viewed", []);
    const next = [{ chapter_id: chapterId, viewed_at: new Date().toISOString() },
      ...list.filter((v) => v.chapter_id !== chapterId)].slice(0, 20);
    localStorage.setItem("sn_viewed", JSON.stringify(next));
    return;
  }
  const sb = await client();
  const { data: auth } = await sb.auth.getUser();
  if (!auth?.user) return;
  await sb.from("chapter_views").upsert(
    { user_id: auth.user.id, chapter_id: chapterId, viewed_at: new Date().toISOString() },
    { onConflict: "user_id,chapter_id" }
  );
}

export async function recentlyViewed(limit = 5) {
  if (isPreview()) {
    const list = localJson("sn_viewed", []);
    return list.slice(0, limit).map((v) => {
      const c = DEMO_CHAPTERS.find((x) => x.id === v.chapter_id);
      if (!c) return null;
      return {
        ...c, viewed_at: v.viewed_at,
        subjects: DEMO_SUBJECTS.find((s) => s.id === c.subject_id),
        units: DEMO_UNITS.find((u) => u.id === c.unit_id),
      };
    }).filter(Boolean);
  }
  const sb = await client();
  const { data: auth } = await sb.auth.getUser();
  if (!auth?.user) return [];
  const { data, error } = await sb
    .from("chapter_views")
    .select("viewed_at,chapters(id,title,chapter_number,subject_id,unit_id,subjects(name),units(unit_number,title))")
    .eq("user_id", auth.user.id)
    .order("viewed_at", { ascending: false })
    .limit(limit);
  if (error) return [];
  return (data || []).filter((r) => r.chapters).map((r) => ({ ...r.chapters, viewed_at: r.viewed_at }));
}

/* ============================================================
   FILES
   ============================================================ */
export async function signedUrlFor(path, seconds = 3600) {
  const sb = await client();
  const { data, error } = await sb.storage.from(getConfig().bucket).createSignedUrl(path, seconds);
  if (error) fail(error, "Could not open this PDF.");
  return data.signedUrl;
}

export async function uploadPdf(file, subjectId, chapterId) {
  const sb = await client();
  const clean = file.name.replace(/[^\w.\-]+/g, "_");
  const path = `${subjectId}/${chapterId}/${Date.now()}-${clean}`;
  const { error } = await sb.storage.from(getConfig().bucket).upload(path, file, {
    contentType: "application/pdf",
    cacheControl: "31536000",
    upsert: false,
  });
  if (error) fail(error, "Upload failed. Check storage permissions and file size.");
  return path;
}

export async function removePdf(path) {
  const sb = await client();
  const { error } = await sb.storage.from(getConfig().bucket).remove([path]);
  if (error) return false;
  return true;
}

export async function uploadCover(file, subjectId) {
  const sb = await client();
  const ext = (file.name.split(".").pop() || "jpg").toLowerCase();
  const path = `covers/${subjectId}-${Date.now()}.${ext}`;
  const { error } = await sb.storage.from("covers").upload(path, file, {
    contentType: file.type || "image/jpeg",
    cacheControl: "31536000",
    upsert: true,
  });
  if (error) fail(error, "Cover upload failed.");
  const { data } = sb.storage.from("covers").getPublicUrl(path);
  return data.publicUrl;
}

/* ============================================================
   ADMIN (all writes are still validated by RLS on the server)
   ============================================================ */
export async function adminStats() {
  const sb = await client();
  const head = { count: "exact", head: true };
  const [subs, units, chapters, notes, users, downloads] = await Promise.all([
    sb.from("subjects").select("*", head),
    sb.from("units").select("*", head),
    sb.from("chapters").select("*", head),
    sb.from("notes").select("*", head),
    sb.from("profiles").select("*", head),
    sb.from("downloads").select("*", head),
  ]);
  const { data: top } = await sb
    .from("notes")
    .select("id,title,download_count,chapters(title,subjects(name))")
    .order("download_count", { ascending: false })
    .limit(5);
  return {
    subjects: subs.count || 0,
    units: units.count || 0,
    chapters: chapters.count || 0,
    notes: notes.count || 0,
    users: users.count || 0,
    downloads: downloads.count || 0,
    topNotes: top || [],
  };
}

export async function adminListSubjects() {
  const sb = await client();
  const { data, error } = await sb.from("subjects").select("*").order("sort_order");
  if (error) fail(error);
  return data || [];
}
export async function adminSaveSubject(row) {
  const sb = await client();
  const payload = {
    name: row.name,
    description: row.description || null,
    icon: row.icon || "book",
    is_extra: Boolean(row.is_extra),
    is_published: row.is_published !== false,
    sort_order: Number(row.sort_order || 0),
    cover_url: row.cover_url || null,
  };
  const res = row.id
    ? await sb.from("subjects").update(payload).eq("id", row.id).select().maybeSingle()
    : await sb.from("subjects").insert(payload).select().maybeSingle();
  if (res.error) fail(res.error);
  return res.data;
}
export async function adminDeleteSubject(id) {
  const sb = await client();
  const { error } = await sb.from("subjects").delete().eq("id", id);
  if (error) fail(error);
}

export async function adminListUnits(subjectId) {
  const sb = await client();
  const { data, error } = await sb.from("units").select("*").eq("subject_id", subjectId).order("unit_number");
  if (error) fail(error);
  return data || [];
}
export async function adminSaveUnit(row) {
  const sb = await client();
  const payload = { subject_id: row.subject_id, unit_number: Number(row.unit_number || 1), title: row.title };
  const res = row.id
    ? await sb.from("units").update(payload).eq("id", row.id).select().maybeSingle()
    : await sb.from("units").insert(payload).select().maybeSingle();
  if (res.error) fail(res.error);
  return res.data;
}
export async function adminDeleteUnit(id) {
  const sb = await client();
  const { error } = await sb.from("units").delete().eq("id", id);
  if (error) fail(error);
}

export async function adminListChapters(subjectId) {
  const sb = await client();
  const { data, error } = await sb
    .from("chapters")
    .select("*,units(unit_number,title)")
    .eq("subject_id", subjectId)
    .order("chapter_number");
  if (error) fail(error);
  return data || [];
}
export async function adminSaveChapter(row) {
  const sb = await client();
  const payload = {
    subject_id: row.subject_id,
    unit_id: row.unit_id,
    chapter_number: Number(row.chapter_number || 1),
    title: row.title,
    description: row.description || null,
    topics: (row.topics || "")
      .split(",").map((t) => t.trim()).filter(Boolean),
    is_published: row.is_published !== false,
  };
  const res = row.id
    ? await sb.from("chapters").update(payload).eq("id", row.id).select().maybeSingle()
    : await sb.from("chapters").insert(payload).select().maybeSingle();
  if (res.error) fail(res.error);
  return res.data;
}
export async function adminDeleteChapter(id) {
  const sb = await client();
  const { error } = await sb.from("chapters").delete().eq("id", id);
  if (error) fail(error);
}

export async function adminListNotes(chapterId) {
  const sb = await client();
  const { data, error } = await sb.from("notes").select("*").eq("chapter_id", chapterId).order("uploaded_at", { ascending: false });
  if (error) fail(error);
  return data || [];
}
export async function adminCreateNote(row) {
  const sb = await client();
  const { data, error } = await sb.from("notes").insert({
    chapter_id: row.chapter_id,
    title: row.title,
    storage_path: row.storage_path,
    page_count: row.page_count || null,
    file_size: row.file_size || null,
    is_published: row.is_published !== false,
  }).select().maybeSingle();
  if (error) fail(error);
  return data;
}
export async function adminUpdateNote(id, patch) {
  const sb = await client();
  const { error } = await sb.from("notes").update(patch).eq("id", id);
  if (error) fail(error);
}
export async function adminDeleteNote(note) {
  const sb = await client();
  if (note.storage_path) await removePdf(note.storage_path);
  const { error } = await sb.from("notes").delete().eq("id", note.id);
  if (error) fail(error);
}

export async function adminListUsers() {
  const sb = await client();
  const { data, error } = await sb.from("profiles").select("*").order("created_at", { ascending: false }).limit(200);
  if (error) fail(error);
  return data || [];
}
export async function adminSetRole(userId, role) {
  const sb = await client();
  const { error } = await sb.rpc("admin_set_role", { p_user: userId, p_role: role });
  if (error) fail(error);
}

export const DB = {
  mode, isPreview, client,
  listSubjects, getSubject, listUnits, listChapters, getChapter, getNote, listNotes,
  recentNotes, popularNotes, subjectStats, search,
  signInEmail, signUpEmail, resetPassword, consumeAuthRedirect, updatePassword, registrationOpen, signOut, session, onAuthChange, getProfile, updateProfile,
  listBookmarks, isBookmarked, toggleBookmark, listDownloads, recordDownload,
  saveProgress, getProgress, recordView, recentlyViewed,
  signedUrlFor, uploadPdf, removePdf, uploadCover,
  adminStats, adminListSubjects, adminSaveSubject, adminDeleteSubject,
  adminListUnits, adminSaveUnit, adminDeleteUnit,
  adminListChapters, adminSaveChapter, adminDeleteChapter,
  adminListNotes, adminCreateNote, adminUpdateNote, adminDeleteNote,
  adminListUsers, adminSetRole,
};

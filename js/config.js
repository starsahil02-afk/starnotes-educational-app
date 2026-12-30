/* ============================================================
   STARNOTES · STARSAHIL — runtime configuration
   ------------------------------------------------------------
   Paste your own Supabase project values below, OR set them at
   runtime from the app's setup screen (Profile → Backend setup),
   OR inject them at deploy time with window.__SN_CONFIG__ in a
   small script tag / hosting env.

   The ANON key is a public browser key. It is safe to ship ONLY
   because every table is protected by Row Level Security and the
   admin role is enforced in the database (see supabase/schema.sql).
   NEVER put the service_role key here.
   ============================================================ */

const DEFAULTS = {
  supabaseUrl: "https://pmrswqevmpdisugqjygv.supabase.co",
  supabaseAnonKey: "sb_publishable_Zio-n1BH2__1LXWR9xQD7w_YqAgvF3U",
  bucket: "notes",
};

const KEY = "sn_config_v1";

function readStored() {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function getConfig() {
  const injected = (typeof window !== "undefined" && window.__SN_CONFIG__) || {};
  const stored = readStored() || {};
  const cfg = {
    ...DEFAULTS,
    ...injected,
    ...stored,
  };
  cfg.supabaseUrl = String(cfg.supabaseUrl || "").trim().replace(/\/+$/, "");
  cfg.supabaseAnonKey = String(cfg.supabaseAnonKey || "").trim();
  return cfg;
}

export function saveConfig({ supabaseUrl, supabaseAnonKey }) {
  localStorage.setItem(
    KEY,
    JSON.stringify({
      supabaseUrl: String(supabaseUrl || "").trim().replace(/\/+$/, ""),
      supabaseAnonKey: String(supabaseAnonKey || "").trim(),
    })
  );
}

export function clearConfig() {
  localStorage.removeItem(KEY);
}

export function isConfigured() {
  const c = getConfig();
  return Boolean(c.supabaseUrl && c.supabaseAnonKey);
}

export const BRAND = {
  app: "Starnotes",
  brand: "STARSAHIL",
  tagline: "Learn. Write. Achieve.",
  programme: "B.Tech",
  semester: "1st Semester",
};

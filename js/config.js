const DEFAULTS = {
  supabaseUrl: "https://pmrswqevmpdisugqjygv.supabase.co",
  supabaseAnonKey: "sb_publishable_Zio-n1BH2__1LXWR9xQD7w_YqAgvF3U",
  bucket: "notes",
};

const KEY = "sn_config_v1";

function readStored() {
  try {
    return JSON.parse(localStorage.getItem(KEY) || "null");
  } catch {
    return null;
  }
}

export function getConfig() {
  const injected = window.__SN_CONFIG__ || {};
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

export function isConfigured() {
  const cfg = getConfig();
  return Boolean(cfg.supabaseUrl && cfg.supabaseAnonKey);
}

export function saveConfig(config) {
  const cfg = {
    ...getConfig(),
    ...config,
  };
  localStorage.setItem(KEY, JSON.stringify(cfg));
  return cfg;
}

export function clearConfig() {
  localStorage.removeItem(KEY);
}

export const BRAND = {
  app: "Starnotes",
  brand: "STARSAHIL",
  tagline: "Learn. Write. Achieve.",
  programme: "B.Tech",
  semester: "1st Semester",
};

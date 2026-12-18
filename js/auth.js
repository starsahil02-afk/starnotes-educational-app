/* ============================================================
   STARNOTES · email + password authentication (Supabase Auth)
   ============================================================ */

import * as DB from "./db.js";
import { icon, toast } from "./ui.js";
import { isConfigured } from "./config.js";
import { backendModal } from "./screens.js";

const state = { mode: "signin", registrationOpen: true, checked: false };

function shell(inner) {
  return `
  <div class="auth-wrap">
    <div class="auth-card">
      <img class="auth-logo" src="assets/icon-192.png" alt="Starnotes logo" />
      <div class="auth-title">Star<b>notes</b></div>
      <div class="auth-sub">Starsahil · Learn. Write. Achieve.</div>
      ${inner}
    </div>
    <p class="tiny muted" style="margin-top:18px;text-align:center;max-width:340px;line-height:1.7">
      B.Tech 1st Semester · chapter-wise handwritten notes in HD.<br/>
      <a href="#/privacy" style="color:inherit;text-decoration:underline">Privacy</a> ·
      <a href="#/terms" style="color:inherit;text-decoration:underline">Terms</a>
    </p>
  </div>`;
}

export function renderAuth(view, onAuthenticated) {
  const configured = isConfigured();
  if (!state.registrationOpen) state.mode = "signin";
  const signup = state.mode === "signup";

  if (configured && !state.checked) {
    state.checked = true;
    DB.registrationOpen().then((open) => {
      if (!open) {
        state.registrationOpen = false;
        if (document.getElementById("auth-form")) renderAuth(view, onAuthenticated);
      }
    });
  }

  view.innerHTML = shell(`
    ${configured ? "" : `<div class="notice" style="margin-bottom:16px">${icon("shield")}
      <div><b>Backend not connected.</b> Sign-in needs your Supabase project. Connect it, or preview the interface below.</div></div>`}
    <form id="auth-form" novalidate>
      ${signup ? `<div class="field"><label for="auth-name">Full name</label>
        <input class="input" id="auth-name" type="text" autocomplete="name" maxlength="80" /></div>` : ""}
      <div class="field"><label for="auth-email">Email</label>
        <input class="input" id="auth-email" type="email" inputmode="email" autocomplete="email" placeholder="you@example.com" /></div>
      <div class="field"><label for="auth-pass">Password</label>
        <input class="input" id="auth-pass" type="password" autocomplete="${signup ? "new-password" : "current-password"}" placeholder="${signup ? "At least 8 characters" : "Your password"}" /></div>
      <p class="err-text" id="auth-err" role="alert" style="min-height:18px"></p>
      <button class="btn btn--primary btn--block" id="auth-submit" type="submit" ${configured ? "" : "disabled"}>${signup ? "Create account" : "Sign in"}</button>
    </form>
    <div class="btn-row" style="margin-top:10px">
      ${state.registrationOpen ? `<button class="btn btn--ghost btn--sm" id="mode-btn" style="flex:1" type="button">${signup ? "I have an account" : "Create account"}</button>` : ""}
      ${signup ? "" : `<button class="btn btn--ghost btn--sm" id="reset-btn" style="flex:1" type="button" ${configured ? "" : "disabled"}>Forgot password</button>`}
    </div>
    ${configured ? "" : `<div class="btn-row" style="margin-top:10px">
      <button class="btn btn--ghost btn--sm" id="setup-btn" style="flex:1" type="button">Connect backend</button>
      <button class="btn btn--gold btn--sm" id="preview-btn" style="flex:1" type="button">Preview app</button>
    </div>`}
    <p class="auth-foot">By continuing you agree to our
      <a href="#/terms">Terms</a> and <a href="#/privacy">Privacy Policy</a>.</p>
  `);

  const errEl = document.getElementById("auth-err");
  const emailEl = document.getElementById("auth-email");
  const passEl = document.getElementById("auth-pass");
  const nameEl = document.getElementById("auth-name");
  const submitBtn = document.getElementById("auth-submit");

  document.getElementById("auth-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    errEl.textContent = "";
    const email = emailEl.value.trim();
    const password = passEl.value;
    if (!/^\S+@\S+\.\S+$/.test(email)) { errEl.textContent = "Enter a valid email address."; return; }
    if (!password) { errEl.textContent = "Enter your password."; return; }
    if (signup && password.length < 8) { errEl.textContent = "Password must be at least 8 characters."; return; }
    submitBtn.disabled = true;
    const label = submitBtn.textContent;
    submitBtn.textContent = signup ? "Creating…" : "Signing in…";
    try {
      if (signup) {
        const data = await DB.signUpEmail(email, password, nameEl.value.trim());
        if (!data?.session) {
          toast("Account created. Check your email to confirm, then sign in.", "ok");
          state.mode = "signin";
          renderAuth(view, onAuthenticated);
          return;
        }
      } else {
        await DB.signInEmail(email, password);
      }
      toast("Welcome to Starnotes.", "ok");
      onAuthenticated();
    } catch (err) {
      errEl.textContent = err.message;
      submitBtn.disabled = false;
      submitBtn.textContent = label;
    }
  });

  document.getElementById("mode-btn")?.addEventListener("click", () => {
    state.mode = signup ? "signin" : "signup";
    renderAuth(view, onAuthenticated);
  });

  document.getElementById("reset-btn")?.addEventListener("click", async () => {
    const email = emailEl.value.trim();
    if (!/^\S+@\S+\.\S+$/.test(email)) { errEl.textContent = "Enter your email above first."; return; }
    try {
      await DB.resetPassword(email);
      toast("If that email exists, a reset link has been sent.", "ok");
    } catch (err) {
      errEl.textContent = err.message;
    }
  });

  document.getElementById("setup-btn")?.addEventListener("click", backendModal);
  document.getElementById("preview-btn")?.addEventListener("click", () => {
    sessionStorage.setItem("sn_preview", "1");
    onAuthenticated();
  });
}

/* Shown after the user opens the password-recovery email link.
   onDone() is called after the password was changed; onCancel() signs out. */
export function renderResetPassword(view, { onDone, onCancel }) {
  view.innerHTML = shell(`
    <h2 style="font-size:18px;margin:0 0 6px;text-align:center">Set a new password</h2>
    <p class="small muted" style="text-align:center;margin:0 0 16px">Choose a new password for your account.</p>
    <form id="reset-form" novalidate>
      <div class="field"><label for="rp-pass">New password</label>
        <input class="input" id="rp-pass" type="password" autocomplete="new-password" placeholder="At least 8 characters" /></div>
      <div class="field"><label for="rp-pass2">Confirm new password</label>
        <input class="input" id="rp-pass2" type="password" autocomplete="new-password" placeholder="Repeat the password" /></div>
      <p class="err-text" id="rp-err" role="alert" style="min-height:18px"></p>
      <button class="btn btn--primary btn--block" id="rp-submit" type="submit">Update password</button>
    </form>
    <div class="btn-row" style="margin-top:10px">
      <button class="btn btn--ghost btn--sm" id="rp-cancel" style="flex:1" type="button">Cancel</button>
    </div>
  `);

  const errEl = document.getElementById("rp-err");
  const submitBtn = document.getElementById("rp-submit");
  document.getElementById("rp-pass").focus();

  document.getElementById("reset-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    errEl.textContent = "";
    const p1 = document.getElementById("rp-pass").value;
    const p2 = document.getElementById("rp-pass2").value;
    if (p1.length < 8) { errEl.textContent = "Password must be at least 8 characters."; return; }
    if (p1 !== p2) { errEl.textContent = "The two passwords do not match."; return; }
    submitBtn.disabled = true;
    submitBtn.textContent = "Updating…";
    try {
      await DB.updatePassword(p1);
      toast("Password updated.", "ok");
      onDone();
    } catch (err) {
      errEl.textContent = err.message;
      submitBtn.disabled = false;
      submitBtn.textContent = "Update password";
    }
  });

  document.getElementById("rp-cancel").addEventListener("click", onCancel);
}

export function resetAuthState() {
  state.mode = "signin";
}

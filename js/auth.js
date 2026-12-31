
import * as DB from "./db.js";
import { icon, esc, toast } from "./ui.js";
import { isConfigured } from "./config.js";
import { backendModal } from "./screens.js";

let mode = "login";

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
        <a href="#/privacy" style="color:inherit">Privacy</a> ·
        <a href="#/terms" style="color:inherit">Terms</a>
      </p>
    </div>`;
}

export function renderAuth(view, onAuthenticated) {
  const configured = isConfigured();

  const heading = mode === "login"
    ? "Welcome back"
    : mode === "signup"
    ? "Create your account"
    : "Reset password";

  view.innerHTML = shell(`
    ${configured ? "" : `<div class="notice">Backend not connected. Please connect Supabase.</div>`}

    <h3 style="text-align:center;margin:20px 0">${heading}</h3>
    ${mode === "signup" ? `
  <div class="field">
    <label>Student Name</label>
    <input id="auth-name" type="text"
      placeholder="Enter your full name"
      autocomplete="name"/>
  </div>
` : ""}
    <div class="field">
      <label>Email address</label>
      <input id="auth-email" type="email" placeholder="Enter your email" autocomplete="email"/>
    </div>

    ${mode !== "reset" ? `
      <div class="field">
        <label>Password</label>
        <input id="auth-password" type="password" placeholder="Enter password"
          autocomplete="${mode === "login" ? "current-password" : "new-password"}"/>
      </div>
    ` : ""}

    <p class="err-text" id="auth-err" style="min-height:20px"></p>

    <button class="btn btn--primary btn--block" id="auth-submit" ${configured ? "" : "disabled"}>
      ${mode === "login" ? "Sign in" : mode === "signup" ? "Create account" : "Send reset link"}
    </button>

    <div style="text-align:center;margin-top:16px">
      ${mode === "login" ? `
        <button class="btn btn--ghost btn--sm" id="forgot-btn">Forgot password?</button>
        <p class="auth-foot">Don't have an account?
          <button class="btn btn--ghost btn--sm" id="signup-btn">Create account</button>
        </p>
      ` : `
        <button class="btn btn--ghost btn--sm" id="login-btn">
          Back to sign in
        </button>
      `}
    </div>

    ${configured ? "" : `
      <button class="btn btn--gold btn--block" id="setup-btn" style="margin-top:12px">
        Connect backend
      </button>
    `}

    <p class="auth-foot">By continuing you agree to our
      <a href="#/terms">Terms</a> and <a href="#/privacy">Privacy Policy</a>.
    </p>
  `);

  const email = document.getElementById("auth-email");
  const name = document.getElementById("auth-name");
  const password = document.getElementById("auth-password");
  const err = document.getElementById("auth-err");
  const submit = document.getElementById("auth-submit");

  async function handleSubmit() {
    err.textContent = "";
    const emailValue = email.value.trim();
    const nameValue = name?.value.trim() || "";

if (mode === "signup" && !nameValue) {
  err.textContent = "Enter your student name.";
  return;
}
    const passwordValue = password?.value || "";

    if (!emailValue) {
      err.textContent = "Enter your email address.";
      return;
    }

    if (mode !== "reset" && !passwordValue) {
      err.textContent = "Enter your password.";
      return;
    }

    submit.disabled = true;
    submit.textContent = "Please wait…";

    try {
      if (mode === "login") {
        await DB.signInWithEmail(emailValue, passwordValue);
        toast("Welcome back to Starnotes!", "ok");
        onAuthenticated();

      } else if (mode === "signup") {
        const result = await DB.signUpWithEmail(emailValue, passwordValue, nameValue);

        if (result?.session) {
          toast("Account created successfully!", "ok");
          onAuthenticated();
        } else {
          toast("Account created. Check your email to confirm it.", "ok");
          mode = "login";
          renderAuth(view, onAuthenticated);
        }

      } else {
        await DB.resetPassword(emailValue);
        toast("Password reset link sent to your email.", "ok");
        mode = "login";
        renderAuth(view, onAuthenticated);
      }
    } catch (e) {
      err.textContent = e.message || "Something went wrong.";
      submit.disabled = false;
      submit.textContent = mode === "login" ? "Sign in" :
        mode === "signup" ? "Create account" : "Send reset link";
    }
  }

  submit?.addEventListener("click", handleSubmit);

  [email, password].filter(Boolean).forEach(el => {
    el.addEventListener("keydown", e => {
      if (e.key === "Enter") handleSubmit();
    });
  });

  document.getElementById("signup-btn")?.addEventListener("click", () => {
    mode = "signup";
    renderAuth(view, onAuthenticated);
  });

  document.getElementById("forgot-btn")?.addEventListener("click", () => {
    mode = "reset";
    renderAuth(view, onAuthenticated);
  });

  document.getElementById("login-btn")?.addEventListener("click", () => {
    mode = "login";
    renderAuth(view, onAuthenticated);
  });

  document.getElementById("setup-btn")?.addEventListener("click", backendModal);
}

export function resetAuthState() {
  mode = "login";
}

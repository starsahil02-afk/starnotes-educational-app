/* ============================================================
   STARNOTES · phone authentication (real SMS OTP)
   ============================================================ */

import * as DB from "./db.js";
import { icon, esc, toast } from "./ui.js";
import { isConfigured } from "./config.js";
import { backendModal } from "./screens.js";

const state = {
  step: "phone",
  e164: "",
  display: "",
  cooldown: 0,
  timer: null,
};

function clearTimer() {
  if (state.timer) clearInterval(state.timer);
  state.timer = null;
}

function startCooldown(secs = 45) {
  state.cooldown = secs;
  clearTimer();
  state.timer = setInterval(() => {
    state.cooldown -= 1;
    const btn = document.getElementById("resend-btn");
    if (btn) {
      if (state.cooldown > 0) {
        btn.textContent = `Resend in ${state.cooldown}s`;
        btn.disabled = true;
      } else {
        btn.textContent = "Resend OTP";
        btn.disabled = false;
        clearTimer();
      }
    }
    if (state.cooldown <= 0) clearTimer();
  }, 1000);
}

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
  clearTimer();

  const configured = isConfigured();

  if (state.step === "otp") {
    view.innerHTML = shell(`
      <div class="notice" style="margin-bottom:16px">${icon("phone")}
        <div>We sent a 6-digit code to <b>${esc(state.display)}</b>. It expires in a few minutes.</div>
      </div>
      <div class="field">
        <label>Enter OTP</label>
        <div class="otp-inputs" id="otp-inputs">
          ${Array.from({ length: 6 }).map((_, i) => `<input inputmode="numeric" maxlength="1" data-otp="${i}" aria-label="Digit ${i + 1}" />`).join("")}
        </div>
      </div>
      <p class="err-text" id="auth-err" style="min-height:18px"></p>
      <button class="btn btn--primary btn--block" id="verify-btn">Verify &amp; continue</button>
      <div style="display:flex;gap:10px;margin-top:10px">
        <button class="btn btn--ghost btn--sm" id="back-btn" style="flex:1">Change number</button>
        <button class="btn btn--ghost btn--sm" id="resend-btn" style="flex:1" disabled>Resend in ${state.cooldown}s</button>
      </div>
    `);

    const inputs = Array.from(view.querySelectorAll("[data-otp]"));
    inputs[0]?.focus();
    inputs.forEach((el, i) => {
      el.addEventListener("input", () => {
        el.value = el.value.replace(/\D/g, "").slice(0, 1);
        if (el.value && i < inputs.length - 1) inputs[i + 1].focus();
        if (inputs.every((x) => x.value)) submitOtp();
      });
      el.addEventListener("keydown", (e) => {
        if (e.key === "Backspace" && !el.value && i > 0) inputs[i - 1].focus();
      });
      el.addEventListener("paste", (e) => {
        const text = (e.clipboardData || window.clipboardData).getData("text").replace(/\D/g, "").slice(0, 6);
        if (!text) return;
        e.preventDefault();
        text.split("").forEach((d, k) => { if (inputs[k]) inputs[k].value = d; });
        if (inputs.every((x) => x.value)) submitOtp();
      });
    });

    if (state.cooldown > 0) startCooldown(state.cooldown);

    async function submitOtp() {
      const code = inputs.map((x) => x.value).join("");
      if (code.length !== 6) return;
      const btn = document.getElementById("verify-btn");
      const err = document.getElementById("auth-err");
      btn.disabled = true;
      btn.textContent = "Verifying…";
      err.textContent = "";
      try {
        await DB.verifyOtp(state.e164, code);
        toast("Verified. Welcome to Starnotes.", "ok");
        state.step = "phone";
        onAuthenticated();
      } catch (e) {
        err.textContent = e.message;
        btn.disabled = false;
        btn.textContent = "Verify & continue";
        inputs.forEach((x) => (x.value = ""));
        inputs[0].focus();
      }
    }

    document.getElementById("verify-btn").onclick = submitOtp;
    document.getElementById("back-btn").onclick = () => {
      state.step = "phone";
      renderAuth(view, onAuthenticated);
    };
    document.getElementById("resend-btn").onclick = async (e) => {
      const btn = e.currentTarget;
      btn.disabled = true;
      try {
        await DB.sendOtp(state.e164);
        toast("New OTP sent.", "ok");
        startCooldown(45);
      } catch (err) {
        toast(err.message, "err");
        btn.disabled = false;
      }
    };
    return;
  }

  /* ---------------- phone step ---------------- */
  view.innerHTML = shell(`
    ${configured ? "" : `<div class="notice" style="margin-bottom:16px">${icon("shield")}
      <div><b>Backend not connected.</b> Real OTP sign-in needs your Supabase project. Connect it to enable
      accounts, or preview the interface below.</div></div>`}
    <div class="field">
      <label>Mobile number</label>
      <div class="phone-input">
        <span>+91</span>
        <input id="phone" type="tel" inputmode="numeric" maxlength="10" placeholder="98765 43210" autocomplete="tel-national" />
      </div>
      <p class="hint">We will send a one-time password by SMS to verify this number.</p>
    </div>
    <p class="err-text" id="auth-err" style="min-height:18px"></p>
    <button class="btn btn--primary btn--block" id="send-btn" ${configured ? "" : "disabled"}>Send OTP</button>
    ${configured ? "" : `<div class="btn-row" style="margin-top:10px">
      <button class="btn btn--ghost btn--sm" id="setup-btn" style="flex:1">Connect backend</button>
      <button class="btn btn--gold btn--sm" id="preview-btn" style="flex:1">Preview app</button>
    </div>`}
    <p class="auth-foot">By continuing you agree to our
      <a href="#/terms">Terms</a> and <a href="#/privacy">Privacy Policy</a>.<br/>
      Your number is used only for sign-in and account recovery.</p>
  `);

  const phoneEl = document.getElementById("phone");
  const errEl = document.getElementById("auth-err");
  const sendBtn = document.getElementById("send-btn");

  phoneEl?.addEventListener("input", () => {
    phoneEl.value = phoneEl.value.replace(/\D/g, "").slice(0, 10);
    errEl.textContent = "";
  });
  phoneEl?.addEventListener("keydown", (e) => { if (e.key === "Enter") sendBtn?.click(); });

  sendBtn?.addEventListener("click", async () => {
    const digits = (phoneEl.value || "").replace(/\D/g, "");
    if (!/^[6-9]\d{9}$/.test(digits)) {
      errEl.textContent = "Enter a valid 10-digit Indian mobile number.";
      return;
    }
    sendBtn.disabled = true;
    sendBtn.textContent = "Sending…";
    try {
      state.e164 = "+91" + digits;
      state.display = "+91 " + digits.slice(0, 5) + " " + digits.slice(5);
      await DB.sendOtp(state.e164);
      state.step = "otp";
      state.cooldown = 45;
      renderAuth(view, onAuthenticated);
      toast("OTP sent to your mobile.", "ok");
    } catch (e) {
      errEl.textContent = e.message;
      sendBtn.disabled = false;
      sendBtn.textContent = "Send OTP";
    }
  });

  document.getElementById("setup-btn")?.addEventListener("click", backendModal);
  document.getElementById("preview-btn")?.addEventListener("click", () => {
    sessionStorage.setItem("sn_preview", "1");
    onAuthenticated();
  });
}

export function resetAuthState() {
  clearTimer();
  state.step = "phone";
  state.e164 = "";
}

(function () {
  const LS_KEY = "europe_trip_pw";
  const b64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));

  async function decrypt(password) {
    const E = window.ENC;
    const enc = new TextEncoder();
    const base = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveKey"]);
    const key = await crypto.subtle.deriveKey(
      { name: "PBKDF2", salt: b64(E.salt), iterations: E.iter, hash: "SHA-256" },
      base, { name: "AES-GCM", length: 256 }, false, ["decrypt"]
    );
    const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv: b64(E.iv) }, key, b64(E.ct));
    return JSON.parse(new TextDecoder().decode(pt));
  }

  function boot(payload) {
    window.DATA = payload.DATA;
    window.SHEET_ID = payload.SHEET_ID;
    const g = document.getElementById("gate");
    if (g) g.remove();
    document.getElementById("app").style.display = "";
    document.getElementById("tabbar").style.display = "";
    const s = document.createElement("script");
    s.src = "app.js?v=46";
    document.body.appendChild(s);
  }

  async function tryUnlock(password, remember, onErr) {
    try {
      const payload = await decrypt(password);
      if (remember) { try { localStorage.setItem(LS_KEY, password); } catch (e) {} }
      boot(payload);
      return true;
    } catch (e) {
      if (onErr) onErr();
      return false;
    }
  }

  function showGate() {
    const wrap = document.createElement("div");
    wrap.id = "gate";
    wrap.innerHTML = `
      <div class="eu-gate-card">
        <div class="eu-gate-banner">
          <div class="eu-gate-atlas" aria-hidden="true"></div>
          <div class="eu-gate-meta">
            <span>EUROPA 27</span>
            <span>2027.01.29 — 03.04</span>
          </div>
          <h1 class="eu-gate-title">歐洲冬旅手札</h1>
          <p class="eu-gate-route">倫敦 · 巴塞隆納 · 巴黎 · 中歐五城（34 天方案 C）</p>
        </div>
        <div class="eu-gate-body">
          <label class="eu-gate-label" for="gate-pw">
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>
            <span>通行密碼</span>
          </label>
          <input id="gate-pw" type="password" inputmode="numeric" autocomplete="current-password" placeholder="請輸入 8 碼通行密碼" aria-describedby="gate-err" />
          <label class="eu-gate-remember">
            <input type="checkbox" id="gate-remember" checked />
            <span>記住這台裝置，下次自動開啟</span>
          </label>
          <button type="button" id="gate-go">解鎖手札</button>
          <div id="gate-err" class="eu-gate-err" role="alert"></div>
        </div>
      </div>`;
    document.body.appendChild(wrap);
    const pw = document.getElementById("gate-pw");
    const err = document.getElementById("gate-err");
    const go = document.getElementById("gate-go");
    const submit = async () => {
      if (go.disabled) return;
      err.textContent = "";
      go.disabled = true;
      go.textContent = "解密中…";
      await tryUnlock(pw.value.trim(), document.getElementById("gate-remember").checked, () => {
        err.textContent = "密碼不正確，請重新輸入";
        go.disabled = false;
        go.textContent = "解鎖手札";
        pw.value = "";
        pw.focus();
      });
    };
    go.addEventListener("click", submit);
    pw.addEventListener("keydown", e => { if (e.key === "Enter") submit(); });
  }

  window.forgetDevice = function () {
    try { localStorage.removeItem(LS_KEY); } catch (e) {}
    location.reload();
  };

  window.addEventListener("DOMContentLoaded", async () => {
    document.getElementById("app").style.display = "none";
    document.getElementById("tabbar").style.display = "none";
    const saved = (() => { try { return localStorage.getItem(LS_KEY) || localStorage.getItem("trip_pw"); } catch (e) { return null; } })();
    if (saved) {
      const ok = await tryUnlock(saved, false, null);
      if (ok) return;
      try { localStorage.removeItem(LS_KEY); } catch (e) {}
    }
    showGate();
  });
})();

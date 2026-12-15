(function () {
  const LS_KEY = "europe_trip_pw";
  const b64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));

  const GATE_SVGS = {
    lon: `<svg viewBox="0 0 36 36" fill="none"><rect x="7" y="9" width="22" height="19" rx="5" fill="#E0485A" stroke="#3B2D28" stroke-width="2"/><path d="M7 18H29" stroke="#3B2D28" stroke-width="2"/><rect x="10" y="12" width="6" height="4" rx="1" fill="#FFF9F2"/><rect x="20" y="12" width="6" height="4" rx="1" fill="#FFF9F2"/><rect x="10" y="20.5" width="7" height="4" rx="1" fill="#FFF9F2"/><circle cx="12.5" cy="28.5" r="3" fill="#3B2D28"/><circle cx="23.5" cy="28.5" r="3" fill="#3B2D28"/></svg>`,
    bcn: `<svg viewBox="0 0 36 36" fill="none"><circle cx="18" cy="18" r="9" fill="#FF9F43" stroke="#3B2D28" stroke-width="2"/><path d="M18 4V7M18 29V32M4 18H7M29 18H32M8.1 8.1L10.2 10.2M25.8 25.8L27.9 27.9M27.9 8.1L25.8 10.2M10.2 25.8L8.1 27.9" stroke="#F26B3A" stroke-width="2.4" stroke-linecap="round"/><circle cx="15" cy="16.5" r="1.3" fill="#3B2D28"/><circle cx="21" cy="16.5" r="1.3" fill="#3B2D28"/><path d="M15.5 20.5C16.5 21.8 19.5 21.8 20.5 20.5" stroke="#3B2D28" stroke-width="1.8" stroke-linecap="round"/></svg>`,
    par: `<svg viewBox="0 0 36 36" fill="none"><path d="M18 5L14.5 20L10 30H15L16.5 25H19.5L21 30H26L21.5 20L18 5Z" fill="#5B66E2" stroke="#3B2D28" stroke-width="2" stroke-linejoin="round"/><path d="M14 19H22M15.5 13.5H20.5" stroke="#FFF9F2" stroke-width="2" stroke-linecap="round"/><path d="M27 8L28 10.5L30.5 11.5L28 12.5L27 15L26 12.5L23.5 11.5L26 10.5L27 8Z" fill="#FF9F43"/></svg>`,
    ce: `<svg viewBox="0 0 36 36" fill="none"><path d="M6 27H30M9 27V16L13.5 11.5L18 16V27M18 27V14.5L23 9.5L28 14.5V27" fill="#A7DFCF" stroke="#3B2D28" stroke-width="2" stroke-linejoin="round"/><path d="M12.5 27V21H15.5V27M21.5 27V20H24.5V27" fill="#FFF9F2" stroke="#3B2D28" stroke-width="1.6"/></svg>`,
    plane: `<svg viewBox="0 0 36 36" fill="none"><path d="M8 21L28 10L23 27L16.5 22L13 25V20.5L24 13L13.5 19.5L8 21Z" fill="#FF7B54" stroke="#3B2D28" stroke-width="2" stroke-linejoin="round"/></svg>`,
    sparkle: `<svg class="i-svg" viewBox="0 0 20 20" fill="none"><path d="M10 2L11.8 7.5L17.5 9.2L11.8 11L10 16.5L8.2 11L2.5 9.2L8.2 7.5L10 2Z" fill="#FF9F43"/><circle cx="16" cy="4" r="1.5" fill="#FF7B54"/></svg>`,
    key: `<svg class="i-svg" viewBox="0 0 20 20" fill="none"><circle cx="7.5" cy="10" r="4.5" fill="#FFE29A" stroke="currentColor" stroke-width="1.8"/><path d="M12 10H18M15.5 10V13M18 10V13.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>`,
    heart: `<svg class="i-svg" viewBox="0 0 20 20" fill="none"><path d="M10 16.5C10 16.5 3.5 12.2 3.5 7.5C3.5 5.2 5.3 3.5 7.5 3.5C8.8 3.5 9.6 4.2 10 5C10.4 4.2 11.2 3.5 12.5 3.5C14.7 3.5 16.5 5.2 16.5 7.5C16.5 12.2 10 16.5 10 16.5Z" fill="#FF7B54" stroke="currentColor" stroke-width="1.5"/></svg>`
  };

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
    s.src = "app.js?v=45";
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
      <div class="gate-card">
        <div class="gate-cover">
          <div class="gate-floating-stickers" aria-hidden="true">
            <span class="g-stk s1">${GATE_SVGS.lon}</span>
            <span class="g-stk s2">${GATE_SVGS.bcn}</span>
            <span class="g-stk s3">${GATE_SVGS.par}</span>
            <span class="g-stk s4">${GATE_SVGS.ce}</span>
          </div>
          <span class="eyebrow">${GATE_SVGS.sparkle} EUROPE WINTER TRIP 2027 ${GATE_SVGS.sparkle}</span>
          <div>
            <h2>倫敦的紅巴士、<br>巴塞陽光、巴黎與中歐雪景</h2>
            <p>2027.01.29 — 03.04（+2 人中歐方案 C 續行）</p>
          </div>
        </div>
        <div class="gate-form">
          <div class="gate-kick">LONDON · BARCELONA · PARIS · CENTRAL EUROPE</div>
          <h1 class="gate-title">我們的歐洲冒險手冊 ${GATE_SVGS.heart}</h1>
          <div class="gate-sub">機票、高鐵、14 晚公寓與私房美食都打包好囉！輸入通關密語打開手札吧～</div>
          <label class="gate-label" for="gate-pw">${GATE_SVGS.key} 通關密語</label>
          <input id="gate-pw" type="password" autocomplete="current-password" placeholder="輸入 8 碼通行密碼" aria-describedby="gate-err" />
          <label class="gate-remember"><input type="checkbox" id="gate-remember" checked /> 記住這支手機，下次直接打開</label>
          <button id="gate-go"><span>出發！打開歐洲旅行手札</span> ${GATE_SVGS.sparkle}</button>
          <div id="gate-err" class="gate-err" role="alert"></div>
        </div>
      </div>`;
    document.body.appendChild(wrap);
    const pw = document.getElementById("gate-pw");
    const err = document.getElementById("gate-err");
    const go = document.getElementById("gate-go");
    const submit = async () => {
      if (go.disabled) return;
      err.textContent = "";
      go.disabled = true; go.innerHTML = `<span>正在打開百寶箱…</span> ${GATE_SVGS.sparkle}`;
      const ok = await tryUnlock(pw.value.trim(), document.getElementById("gate-remember").checked, () => {
        err.textContent = "密碼好像不對喔，再試一次吧！";
        go.disabled = false; go.innerHTML = `<span>出發！打開歐洲旅行手札</span> ${GATE_SVGS.sparkle}`;
        pw.value = ""; pw.focus();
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

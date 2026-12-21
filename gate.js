(function () {
  const LS_KEY = "europe_trip_pw";
  const b64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));

  function buildEuropeSkyline() {
    const seq = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join("");
    const g = (x, y, d, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})">${d}</g>`;
    const P = d => `<path d="${d}"/>`;
    const C = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}"/>`;
    const fine = d => `<g stroke-width="1.05" fill="none">${d}</g>`;
    const fade = (o, d) => `<g opacity="${o}">${d}</g>`;
    const gold = "#E5C68D";
    const navy = "#143451";
    const bright = "#F6DFB2";
    const fill = (c, d) => `<g fill="${c}" stroke="none">${d}</g>`;
    const shade = (x, y, w, h, col = gold) => fill(col, P(`M${x} ${y}h${w}v${h}h-${w}Z`));
    const rep = (n, x, y, dx, d) => seq(n, i => g(x + i * dx, y, d));
    const twin = (x, d) => g(-x, 0, d) + g(x, 0, d);
    const bars = (n, x, y, dx, h) => fine(rep(n, x, y, dx, P(`M0 0v${h}`)));
    const cornice = (x, y, w) => P(`M${x} ${y}h${w}v4h-${w}Z`);
    const arch = (w, h) => P(`M0 0v-${h}a${w / 2} ${w / 2} 0 0 1 ${w} 0V0`);
    const hatch = (x, y, m) => fade(0.55, fine(rep(m, x, y, 4, P("M0 0l5 -8"))));
    const cross = P("M0 0v-15m-5 5H5");
    const rw = (x, y, m, dx = 6) => rep(m, x, y, dx, shade(0, 0, 2.4, 5.5));

    // Faint European townhouse silhouette extending smoothly edge-to-edge (-120..840)
    const terrace = seq(40, i => {
      const h = 15 + ((i * 31) % 26);
      const x = -120 + i * 24;
      return g(x, 190 - h, P(`M0 ${h}V0H24V${h}M0 0L5 -8H19L24 0ZM6 -8V-13H9V-8`) + hatch(1, 0, 4) + rw(4, 5, 3) + (h > 22 ? rw(4, 15, 3) : "") + cornice(0, 1, 24));
    });
    const bgCity = fade(0.24, terrace);

    // 1. London — Westminster & Big Ben
    const clock = P("M-18 0V-104H18V0ZM-21 -104L-14 -118H14L21 -104ZM-12 -118V-133H12V-118ZM-15 -133L-6 -148L0 -173L6 -148L15 -133ZM0 -173V-184M-19 -67H19M-21 -63H21M-20 -59H20M-19 -28H19M-19 -24H19")
      + fade(0.28, shade(8, -59, 10, 59) + fill(gold, P("M0 -173L6 -147L15 -133H0Z")))
      + bars(6, -10, -131, 4, 12) + hatch(-15, -106, 7) + bars(6, -13, -55, 5, 24) + bars(6, -13, -21, 5, 19)
      + fill(bright, C(0, -85, 14.2))
      + `<g stroke="${navy}" fill="none" stroke-width="2.1">${P("M-7 -91L0 -85L9 -92")}${seq(12, i => `<path transform="rotate(${i * 30} 0 -85)" d="M0 -98v2"/>`)}</g>`
      + twin(17, P("M-2 -103L0 -116L2 -103Z"));
    const west = P("M0 0V-35H142V0Z") + rep(8, 6, -26, 17, P("M-3 26V-9L0 -22L3 -9V26Z")) + cornice(0, -32, 140) + cornice(0, -11, 140) + bars(24, 4, -25, 5.8, 12) + rw(0, -7, 23) + g(85, 0, clock);

    // 2. Barcelona — Sagrada Familia
    const sagrada = seq(7, i => {
      const j = [0, 6, 1, 5, 2, 4, 3][i];
      const h = 154 - 12 * Math.abs(j - 3) - (j % 2 === 0 ? 9 : 0);
      return g((j - 3) * 17, 0, P("M-13 0Q-10 -125 0 -149Q10 -125 13 0Z") + fade(0.36, fill(gold, P("M1 -146Q9 -113 12 0H4Z"))) + g(0, -148, cross) + C(0, -146, 3) + cornice(-6, -119, 12) + cornice(-9, -95, 18) + cornice(-11, -68, 22) + bars(2, -2, -113, 4, 14) + bars(3, -4, -89, 4, 17) + bars(4, -6, -62, 4, 18) + fine(P("M0 -139V-124")), h / 154);
    }) + P("M-65 0V-30Q-51 -39 -48 -59Q-43 -39 -32 -32Q-12 -53 0 -89Q12 -53 32 -32Q43 -39 48 -59Q51 -39 65 -30V0Z") + C(0, -45, 9)
      + fine(rep(3, -30, 0, 20, arch(20, 16)) + P("M-9 -45H9M0 -54V-36M-7 -52L7 -38M7 -52L-7 -38M-35 0V-23Q-6 -46 0 -80Q6 -46 35 -23V0"))
      + twin(48, g(-8, 0, fine(arch(16, 17)) + C(8, -34, 4))) + fade(0.35, bars(3, -28, -16, 20, 16) + bars(3, -12, -16, 20, 16)) + twin(46, g(0, -57, cross)) + g(0, -88, cross);

    // 3. Paris — Eiffel Tower
    const towerSide = P("M-77 0Q-23 -57 -6 -162H-1Q-11 -63 -47 0Z")
      + fine(P("M-55 -25L-47 -24L-55 -13L-63 -12L-52 -3M-41 -64L-24 -58L-51 -31M-47 -40L-31 -66M-20 -109L-10 -100L-27 -89L-16 -79L-34 -70M-11 -140L-4 -132L-15 -126L-7 -118L-21 -110"))
      + hatch(-59, -17, 3);
    const eiffel = towerSide + `<g transform="scale(-1 1)">${towerSide}</g>`
      + P("M-51 0Q0 -60 51 0L43 -25H-43ZM-6 -161H6V-171H-6ZM0 -171V-188M-9 -164H9M-11 -159H11")
      + fade(0.42, fill(gold, P("M-49 0Q0 -58 49 0Q0 -70 -49 0Z"))) + cornice(-55, -31, 110) + cornice(-36, -71, 72)
      + bars(19, -52, -31, 5.8, 4) + bars(13, -34, -71, 5.7, 4)
      + fine(P("M-20 -68L20 -32M20 -68L-20 -32M-13 -85L6 -107M13 -85L-6 -107M-21 -84H21"));

    // 4. Central Europe — Budapest Parliament Dome & Spires
    const needle = P("M-7 0V-53L-9 -55L-5 -61L0 -96L5 -61L9 -55L7 -53V0ZM0 -96V-105M-7 -50H7M-7 -32H7M-5 -60H5") + bars(3, -4, -46, 4, 12) + bars(2, -2, -29, 4, 24) + C(0, -93, 1.8);
    const dome = P("M-33 0V-75H33V0ZM-36 -75C-35 -105 -15 -106 -5 -120V-128H5V-120C15 -106 35 -105 36 -75ZM0 -128V-141M-5 -137H5")
      + fine(twin(0, P("M0 -120V-75")) + P("M-22 -75Q-21 -100 0 -120Q21 -100 22 -75M-11 -75Q-11 -103 0 -120Q11 -103 11 -75"))
      + cornice(-38, -75, 76) + fine(rep(8, -32, -51, 8, arch(8, 13)))
      + P("M-46 0L-46 -26L0 -61L46 -26V0ZM-30 0L-30 -23L0 -43L30 -23V0Z") + C(0, -29, 5) + fine(rep(5, -25, 0, 10, arch(10, 9)));
    const hungary = P("M-111 0V-32L-93 -50H93L111 -32V0Z") + hatch(-95, -37, 45) + cornice(-110, -32, 220) + fine(rep(24, -108, 0, 9, arch(9, 17))) + twin(84, g(0, 0, needle, 0.78)) + twin(55, needle) + dome + twin(34, g(0, 0, needle, 0.63));
    const spire = P("M0 0V-27H16V0ZM0 -27L8 -54L16 -27ZM8 -54V-62") + bars(3, 4, -23, 4, 13);

    const art = bgCity + g(294, 191, spire) + g(0, 191, west) + g(223, 191, sagrada) + g(404, 191, eiffel) + g(608, 191, hungary);
    return `<svg viewBox="-120 0 960 193" preserveAspectRatio="xMidYMax slice" stroke="${gold}" stroke-width="1.75" fill="${navy}" stroke-linejoin="round" stroke-linecap="round">${art}${P("M-120 192H840")}</svg>`;
  }

  async function decrypt(password) {
    const raw = window.ENC;
    const slots = raw && Array.isArray(raw.slots) ? raw.slots : [raw];
    const enc = new TextEncoder();
    const base = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveKey"]);
    for (let i = 0; i < slots.length; i++) {
      const E = slots[i];
      if (!E || !E.salt || !E.iv || !E.ct) continue;
      try {
        const key = await crypto.subtle.deriveKey(
          { name: "PBKDF2", salt: b64(E.salt), iterations: E.iter, hash: "SHA-256" },
          base, { name: "AES-GCM", length: 256 }, false, ["decrypt"]
        );
        const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv: b64(E.iv) }, key, b64(E.ct));
        return JSON.parse(new TextDecoder().decode(pt));
      } catch (_) {}
    }
    throw new Error("Invalid password");
  }

  function boot(payload) {
    window.DATA = payload.DATA;
    window.SHEET_ID = payload.SHEET_ID || "";
    window.TRIP_ACCESS = payload.ACCESS || (payload.DATA && payload.DATA.guestMode ? "guest" : "full");
    const g = document.getElementById("gate");
    const appEl = document.getElementById("app");
    const tabEl = document.getElementById("tabbar");
    appEl.style.display = "";
    tabEl.style.display = "";
    const s = document.createElement("script");
    s.src = "app.js?v=74";
    s.onload = function () {
      const f = document.createElement("script");
      f.src = "flex-ui.js?v=74";
      document.body.appendChild(f);
    };
    document.body.appendChild(s);

    if (g) {
      const reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (reduced) {
        g.remove();
      } else {
        g.classList.add("leaving");
        setTimeout(() => g.remove(), 220);
      }
    }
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
        <header class="eu-gate-banner">
          <div class="eu-gate-atlas" aria-hidden="true"></div>
          <div class="eu-gate-date">2027.01.29 — 03.04</div>
          <h1 class="eu-gate-title">歐洲冬旅手札</h1>
          <p class="eu-gate-route">倫敦 · 巴塞隆納 · 巴黎 · 中歐四城</p>
          <div class="eu-gate-sky" aria-hidden="true">${buildEuropeSkyline()}</div>
        </header>
        <form id="gate-form" class="eu-gate-body" novalidate>
          <label class="eu-gate-label" for="gate-pw">通行密碼（8 碼）</label>
          <div class="eu-gate-field" id="gate-field">
            <input id="gate-pw" type="password" inputmode="numeric" autocomplete="current-password" placeholder="請輸入密碼" aria-describedby="gate-err" aria-invalid="false" />
            <button type="button" id="gate-eye" class="eu-gate-eye" aria-label="顯示密碼" aria-pressed="false">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M1.5 12S5 5 12 5s10.5 7 10.5 7-3.5 7-10.5 7S1.5 12 1.5 12Z"/>
                <circle cx="12" cy="12" r="3"/>
                <path id="gate-eye-slash" d="M3 3l18 18" hidden/>
              </svg>
            </button>
          </div>
          <div id="gate-err" class="eu-gate-err" role="alert" aria-live="polite" hidden></div>
          <label class="eu-gate-remember">
            <input type="checkbox" id="gate-remember" checked />
            <span>在此裝置自動開啟手札</span>
          </label>
          <button type="submit" id="gate-go">解鎖手札</button>
        </form>
      </div>`;
    document.body.appendChild(wrap);

    const form = document.getElementById("gate-form");
    const fieldWrap = document.getElementById("gate-field");
    const pw = document.getElementById("gate-pw");
    const eye = document.getElementById("gate-eye");
    const eyeSlash = document.getElementById("gate-eye-slash");
    const err = document.getElementById("gate-err");
    const go = document.getElementById("gate-go");

    const setErr = msg => {
      err.textContent = msg || "";
      err.hidden = !msg;
      pw.setAttribute("aria-invalid", String(!!msg));
      fieldWrap.classList.toggle("invalid", !!msg);
    };

    eye.addEventListener("click", () => {
      const reveal = pw.type === "password";
      pw.type = reveal ? "text" : "password";
      eye.setAttribute("aria-pressed", String(reveal));
      eye.setAttribute("aria-label", reveal ? "隱藏密碼" : "顯示密碼");
      if (eyeSlash) eyeSlash.hidden = !reveal;
      pw.focus({ preventScroll: true });
    });

    pw.addEventListener("input", () => {
      if (!err.hidden) setErr("");
    });

    form.addEventListener("submit", async e => {
      e.preventDefault();
      if (go.disabled) return;
      const val = pw.value.trim();
      if (val.length < 8) {
        setErr("請輸入完整的 8 碼通行密碼");
        pw.focus();
        return;
      }
      setErr("");
      go.disabled = true;
      go.textContent = "解鎖中…";
      await tryUnlock(val, document.getElementById("gate-remember").checked, () => {
        setErr("密碼不正確，請再試一次");
        go.disabled = false;
        go.textContent = "解鎖手札";
        pw.value = "";
        pw.focus();
      });
    });
  }

  window.forgetDevice = function () {
    try { localStorage.removeItem(LS_KEY); localStorage.removeItem("trip_pw"); } catch (e) {}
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

/* 歐洲冬旅手札｜第二階段原生彈性行程、雨天抽籤、單點替換與跨日交換引擎 */
(function () {
  const FLEX_KEY = "eu_flex_v1";
  const WEEK_ZH_TO_EN = { "週日": "Sun", "週一": "Mon", "週二": "Tue", "週三": "Wed", "週四": "Thu", "週五": "Fri", "週六": "Sat" };
  const stripEmoji = s => String(s == null ? "" : s)
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{2300}-\u{23FF}\uFE0F]/gu, "")
    .replace(/\s{2,}/g, " ")
    .trim();
  const LOTTERY_FILTERS = [
    { id: "all", label: "全部驚喜" },
    { id: "indoor", label: "室內躲雨" },
    { id: "cafe", label: "咖啡甜點" },
    { id: "photo", label: "隱藏拍點" },
    { id: "free", label: "免費入場" }
  ];
  const GAP_OPTIONS = [
    { min: 0, label: "不限" },
    { min: 30, label: "30 分" },
    { min: 60, label: "60 分" },
    { min: 90, label: "90 分" }
  ];

  let flexState = loadFlexState();
  let lotteryState = { cat: "all", maxMin: 0, current: null, recent: [], animate: false, emptyReason: "" };
  let swapState = { dayA: "", dayB: "" };
  let replaceTarget = { dayLabel: "", evIdx: -1 };
  let focusCloseOnRender = false;

  function defaultState() {
    return { daySwaps: [], replacements: {}, skipped: {}, added: {}, order: {}, history: [] };
  }
  function loadFlexState() {
    try {
      const raw = localStorage.getItem(FLEX_KEY);
      if (!raw) return defaultState();
      const parsed = JSON.parse(raw);
      return Object.assign(defaultState(), parsed || {});
    } catch (e) { return defaultState(); }
  }
  function saveFlexState() {
    try { localStorage.setItem(FLEX_KEY, JSON.stringify(flexState)); } catch (e) {}
  }
  function pushHistory(label) {
    const snap = JSON.stringify({
      daySwaps: flexState.daySwaps,
      replacements: flexState.replacements,
      skipped: flexState.skipped,
      added: flexState.added,
      order: flexState.order || {}
    });
    flexState.history.push({ label, snap });
    if (flexState.history.length > 20) flexState.history.shift();
  }

  function normDayCode(lbl) {
    const m = String(lbl || "").match(/^D0*(\d+)$/i);
    return m ? "D" + parseInt(m[1], 10) : String(lbl || "");
  }
  function padDayCode(lbl) {
    const m = String(lbl || "").match(/^D0*(\d+)$/i);
    return m ? "D" + String(parseInt(m[1], 10)).padStart(2, "0") : String(lbl || "");
  }
  function baseDaysRaw() {
    const west = (DATA.days || []).slice(0, 14);
    const ce = (DATA.centralEurope && DATA.centralEurope.days) ? DATA.centralEurope.days : (DATA.days || []).slice(14);
    return [...west, ...ce];
  }
  function findRawDay(lbl) {
    const code = normDayCode(lbl);
    return baseDaysRaw().find(d => normDayCode(d.label) === code) || null;
  }

  function resolveSwappedSourceLabel(slotLabel) {
    let cur = normDayCode(slotLabel);
    for (const sw of (flexState.daySwaps || [])) {
      const a = normDayCode(sw.a), b = normDayCode(sw.b);
      if (cur === a) cur = b;
      else if (cur === b) cur = a;
    }
    return cur;
  }

  window.getEffectiveDay = function (rawDay) {
    if (!rawDay) return rawDay;
    if (rawDay._isEffective) return rawDay;
    const slotCode = normDayCode(rawDay.label);
    const srcCode = resolveSwappedSourceLabel(slotCode);
    const isSwapped = srcCode !== slotCode;
    const srcDay = isSwapped ? (findRawDay(srcCode) || rawDay) : rawDay;

    const copyDay = Object.assign({}, rawDay);
    if (isSwapped) {
      copyDay.city = srcDay.city;
      copyDay.cityClass = srcDay.cityClass;
      copyDay.title = srcDay.title;
      copyDay.img = srcDay.img;
      copyDay.rain = srcDay.rain;
      copyDay.note = srcDay.note;
      copyDay._swappedFrom = srcDay.label;
    }

    const repMap = flexState.replacements[slotCode] || {};
    const skipMap = flexState.skipped[slotCode] || {};
    const baseEvs = (srcDay.events || []).map((ev, i) => {
      if (skipMap[i]) return null;
      if (repMap[i]) {
        const alt = repMap[i];
        return {
          time: ev.time,
          title: `【替換】${stripEmoji(alt.name)}`,
          nameLocal: alt.nameLocal || stripEmoji(alt.name),
          nameEn: alt.nameLocal || stripEmoji(alt.name),
          localAddr: alt.city || "",
          desc: `${stripEmoji(alt.shortCopy || "")}${alt.hours ? `（營業時間：${stripEmoji(alt.hours)}）` : ""}`,
          mapq: alt.nameLocal ? `${alt.nameLocal}, ${alt.city}` : `${stripEmoji(alt.name)}, ${alt.city}`,
          cost: alt.costLocal > 0 ? `預估約 ${alt.costCurr} ${alt.costLocal}` : "免費",
          warn: `已將原站「${ev.title}」暫換為備案，可隨時一鍵恢復原行程。`,
          lat: alt.lat || ev.lat,
          lng: alt.lng || ev.lng,
          _origTitle: ev.title,
          _origIdx: i,
          _flexKey: "o-" + i,
          _replaced: true
        };
      }
      return Object.assign({}, ev, { _origIdx: i, _flexKey: "o-" + i });
    }).filter(Boolean);

    const addedList = (flexState.added[slotCode] || []).map((ad, idx) => {
      const uid = ad._addId || ("a-" + idx + "-" + String(ad.id || idx).replace(/[^a-zA-Z0-9_-]/g, ""));
      return {
        time: "彈性加入",
        title: `【抽籤驚喜】${stripEmoji(ad.name)}`,
        nameLocal: ad.nameLocal || stripEmoji(ad.name),
        nameEn: ad.nameLocal || stripEmoji(ad.name),
        localAddr: ad.city || "",
        desc: `${stripEmoji(ad.shortCopy || "")}${ad.hours ? `｜開放：${stripEmoji(ad.hours)}` : ""}`,
        mapq: ad.nameLocal ? `${ad.nameLocal}, ${ad.city}` : `${stripEmoji(ad.name)}, ${ad.city}`,
        cost: ad.costLocal > 0 ? `約 ${ad.costCurr} ${ad.costLocal} · 停留 ${ad.min || 45} 分` : `免費 · 停留 ${ad.min || 45} 分`,
        warn: "從雨天／空檔抽籤加入之彈性行程，可調整順序或隨時移除。",
        lat: ad.lat,
        lng: ad.lng,
        _flexKey: uid,
        _addId: uid,
        _added: true
      };
    });

    let allEvents = [...baseEvs, ...addedList];
    const ord = (flexState.order && flexState.order[slotCode]) || [];
    if (ord.length) {
      const byKey = new Map(allEvents.map(e => [e._flexKey, e]));
      const sorted = [];
      ord.forEach(k => {
        if (byKey.has(k)) { sorted.push(byKey.get(k)); byKey.delete(k); }
      });
      byKey.forEach(e => sorted.push(e));
      allEvents = sorted;
    }

    copyDay.events = allEvents;
    copyDay._hasFlexMods = isSwapped || Object.keys(repMap).length > 0 || Object.keys(skipMap).length > 0 || addedList.length > 0 || ord.length > 0;
    copyDay._isEffective = true;
    return copyDay;
  };

  window.isFlexEventLocked = function (dayLabel, ev) {
    if (!ev) return false;
    if (ev._replaced || ev._added) return false;
    const t = String(ev.title || "");
    if (/已出票|已購票|已買票|起飛|抵達希斯洛|入住|退房|辦理入住|專車接送|BR088|OS\s*362|CI\s*68|VY7605|TGV|EN\s*10476/i.test(t)) return true;
    const locks = (DATA.research && DATA.research.flexibleMeta && DATA.research.flexibleMeta.lockedItems) || [];
    const dPad = padDayCode(dayLabel);
    return locks.some(lk => lk.flag === "LOCKED" && lk.day === dPad && (t.includes(lk.title) || String(ev.short || "").includes(lk.title)));
  };

  window.flexDayBannerHTML = function (day) {
    if (!day || !day._hasFlexMods) return "";
    const code = normDayCode(day.label);
    const swapTxt = day._swappedFrom ? `已與 ${day._swappedFrom} 對調` : "已暫時調整當日行程";
    return `
      <div class="fx-mod-banner">
        <span>${ICO.sparkle} <b>${esc(swapTxt)}</b>（僅存於本機）</span>
        <div class="fx-mod-acts">
          ${flexState.history.length ? `<button type="button" class="fx-mini-btn" onclick="flexUndo()">復原</button>` : ""}
          <button type="button" class="fx-mini-btn" onclick="flexResetDay('${esc(code)}')">恢復本日</button>
        </div>
      </div>`;
  };

  window.flexUndo = function () {
    const prev = flexState.history.pop();
    if (!prev) return;
    const obj = JSON.parse(prev.snap);
    flexState.daySwaps = obj.daySwaps;
    flexState.replacements = obj.replacements;
    flexState.skipped = obj.skipped;
    flexState.added = obj.added;
    flexState.order = obj.order || {};
    saveFlexState();
    renderPlan();
    toast("已復原：" + prev.label);
  };
  window.flexResetDay = function (dayCode) {
    pushHistory(`恢復 ${dayCode}`);
    const code = normDayCode(dayCode);
    flexState.daySwaps = (flexState.daySwaps || []).filter(sw => normDayCode(sw.a) !== code && normDayCode(sw.b) !== code);
    delete flexState.replacements[code];
    delete flexState.skipped[code];
    delete flexState.added[code];
    if (flexState.order) delete flexState.order[code];
    window._flexKeepOpenKey = null;
    saveFlexState();
    renderPlan();
    if (activePanel === "swap") renderSwap();
    toast(`已恢復 ${code} 原始行程`);
  };
  window.flexMoveStop = function (dayCode, flexKey, delta) {
    const code = normDayCode(dayCode);
    const raw = findRawDay(code);
    if (!raw) return;
    const eff = getEffectiveDay(raw);
    const keys = (eff.events || []).map(e => e._flexKey);
    const idx = keys.indexOf(flexKey);
    const target = idx + delta;
    if (idx < 0 || target < 0 || target >= keys.length) return;
    pushHistory("調整行程順序");
    const next = [...keys];
    const [moved] = next.splice(idx, 1);
    next.splice(target, 0, moved);
    flexState.order = flexState.order || {};
    flexState.order[code] = next;
    saveFlexState();
    window._flexKeepOpenKey = flexKey;
    renderPlan();
  };
  window.flexRemoveAdded = function (dayCode, flexKey) {
    const code = normDayCode(dayCode);
    pushHistory("移除彈性站點");
    const list = flexState.added[code] || [];
    flexState.added[code] = list.filter((ad, idx) => {
      const uid = ad._addId || ("a-" + idx + "-" + String(ad.id || idx).replace(/[^a-zA-Z0-9_-]/g, ""));
      return uid !== flexKey;
    });
    if (!flexState.added[code].length) delete flexState.added[code];
    if (flexState.order && Array.isArray(flexState.order[code])) {
      flexState.order[code] = flexState.order[code].filter(k => k !== flexKey);
      if (!flexState.order[code].length) delete flexState.order[code];
    }
    saveFlexState();
    renderPlan();
    toast("已移除此彈性站點");
  };
  window.flexRestoreStop = function (dayCode, origIdx) {
    const code = normDayCode(dayCode);
    pushHistory("恢復原站");
    if (flexState.replacements[code]) {
      delete flexState.replacements[code][origIdx];
      if (!Object.keys(flexState.replacements[code]).length) delete flexState.replacements[code];
    }
    saveFlexState();
    window._flexKeepOpenKey = "o-" + origIdx;
    renderPlan();
    toast("已恢復此站原行程");
  };
  window.flexResetAll = function () {
    pushHistory("全部恢復原行程");
    flexState = Object.assign(defaultState(), { history: flexState.history });
    saveFlexState();
    renderPlan();
    if (activePanel === "swap") renderSwap();
    toast("已全部恢復為原始 34 天行程");
  };

  /* ===== Helper to find hotel center coords ===== */
  function cityCenterForDay(day) {
    const h = hotelOrDraftForDay(day);
    if (h && typeof h.lat === "number" && typeof h.lng === "number") return { lat: h.lat, lng: h.lng };
    const fc = (DATA.foodCenters || []).find(x => x.city === day.cityClass);
    return fc ? { lat: fc.lat, lng: fc.lng } : { lat: 51.5074, lng: -0.1278 };
  }
  function altSpotsForDay(day) {
    if (!day) return [];
    const spots = (DATA.research && DATA.research.flexibleMeta && DATA.research.flexibleMeta.spots) || {};
    const targetCode = day.cityClass === "night" ? "bud" : day.cityClass;
    const dayCity = String(day.city || "");
    return Object.values(spots).filter(sp => {
      if (!sp.isAlt || sp.cityCode !== targetCode) return false;
      if (sp.city === "牛津" && !/牛津/.test(dayCity)) return false;
      if (sp.city === "蒙特塞拉特" && !/聖山|蒙特塞拉特/.test(dayCity)) return false;
      if (sp.city === "聖米歇爾山" && !/近郊|聖米歇爾山/.test(dayCity)) return false;
      if (sp.city === "國王湖" && !/國王湖/.test(dayCity)) return false;
      return true;
    });
  }
  function isOpenOnWeekday(sp, weekZh) {
    const en = WEEK_ZH_TO_EN[weekZh];
    if (!en || !Array.isArray(sp.closedDays) || !sp.closedDays.length) return true;
    return !sp.closedDays.includes(en);
  }

  /* ===== 1. 雨天／空檔抽籤抽屜 (#lotterysheet) ===== */
  function ensureLotterySheet() {
    let s = document.getElementById("lotterysheet");
    if (s) return s;
    s = document.createElement("div");
    s.id = "lotterysheet";
    s.hidden = true;
    document.body.appendChild(s);
    s.addEventListener("click", e => { if (e.target === s) closePanel(); });
    return s;
  }
  window.openLottery = function () {
    ensureLotterySheet();
    lotteryState.emptyReason = "";
    lotteryState.animate = false;
    focusCloseOnRender = true;
    openPanel("lottery", renderLottery);
  };
  window.setLotteryCat = c => { lotteryState.cat = c; lotteryState.emptyReason = ""; renderLottery(); };
  window.setLotteryGap = m => { lotteryState.maxMin = m; lotteryState.emptyReason = ""; renderLottery(); };

  function filterLotteryCandidates(day, strictGap = true) {
    const eff = getEffectiveDay(day);
    const alts = altSpotsForDay(eff);
    const addedNames = new Set((eff.events || []).map(e => e.title.replace(/^【[^】]+】/, "")));
    return alts.filter(sp => {
      if (addedNames.has(sp.name)) return false;
      if (!isOpenOnWeekday(sp, eff.week)) return false;
      if (sp.needsRsv) return false;
      if (strictGap && lotteryState.maxMin > 0 && (sp.min || 45) > lotteryState.maxMin) return false;
      const cats = (sp.lotteryCats || []).join(" ") + " " + (sp.cat || "");
      if (lotteryState.cat === "indoor") return sp.io === "indoor";
      if (lotteryState.cat === "cafe") return /咖啡|甜點|午茶|Bakery|Cafe/i.test(cats);
      if (lotteryState.cat === "photo") return /拍|機位|街|景|秘/i.test(cats) || sp.recommend >= 5;
      if (lotteryState.cat === "free") return (sp.costLocal || 0) === 0;
      return true;
    });
  }

  window.drawLottery = function (relaxGap = false) {
    const day = getEffectiveDay(activeDay());
    if (relaxGap) lotteryState.maxMin = 0;
    let pool = filterLotteryCandidates(day, true);
    if (!pool.length) {
      lotteryState.current = null;
      lotteryState.emptyReason = lotteryState.maxMin > 0
        ? `在 ${lotteryState.maxMin} 分鐘內且當日（${day.week}）有開門、免預約的候選地點不足。`
        : `目前條件下沒有符合 ${cleanUiText(day.city)}（${day.week}）免預約且未公休的備案。`;
      renderLottery();
      return;
    }
    const fresh = pool.filter(sp => !lotteryState.recent.includes(sp.id));
    const pickPool = fresh.length ? fresh : pool;
    const chosen = pickPool[Math.floor(Math.random() * pickPool.length)];
    lotteryState.recent.push(chosen.id);
    if (lotteryState.recent.length > 6) lotteryState.recent.shift();
    lotteryState.current = chosen;
    lotteryState.animate = true;
    lotteryState.emptyReason = "";
    renderLottery();
  };

  window.addLotteryToDay = function () {
    const sp = lotteryState.current;
    if (!sp) return;
    const day = activeDay();
    const code = normDayCode(day.label);
    pushHistory(`加入 ${stripEmoji(sp.name)}`);
    const uid = "a-" + Date.now() + "-" + Math.random().toString(36).slice(2, 6);
    const entry = Object.assign({}, sp, { _addId: uid });
    flexState.added[code] = flexState.added[code] || [];
    flexState.added[code].push(entry);
    flexState.order = flexState.order || {};
    if (Array.isArray(flexState.order[code]) && flexState.order[code].length) {
      flexState.order[code].push(uid);
    }
    window._flexKeepOpenKey = uid;
    saveFlexState();
    closePanel();
    renderPlan();
    toast(`已將「${stripEmoji(sp.name)}」加入 ${day.label} 行程`);
  };

  window.speakLotterySpot = function () {
    const sp = lotteryState.current;
    if (!sp || typeof window.speakLocalText !== "function") return;
    const day = activeDay();
    const langMap = { lon: "en-GB", bcn: "es-ES", par: "fr-FR", vie: "de-AT", szg: "de-AT", bud: "hu-HU", night: "hu-HU", prg: "cs-CZ", tpe: "en-US" };
    const code = sp.cityCode || (day && day.cityClass) || "lon";
    window.speakLocalText(sp.nameLocal || stripEmoji(sp.name), langMap[code] || "en-GB", 0.85);
  };
  window.openShowCardFromLottery = function () {
    const sp = lotteryState.current;
    if (!sp || typeof window.openShowCard !== "function") return;
    const day = activeDay();
    window.openShowCard({
      titleZh: stripEmoji(sp.name),
      nameLocal: sp.nameLocal || stripEmoji(sp.name),
      nameEn: sp.nameLocal || "",
      localAddr: sp.city || "",
      mapq: sp.nameLocal ? `${sp.nameLocal}, ${sp.city}` : `${stripEmoji(sp.name)}, ${sp.city}`,
      cityClass: sp.cityCode || (day && day.cityClass) || "lon"
    });
  };

  function renderLotteryCard(sp, day) {
    const center = cityCenterForDay(day);
    const hasGps = typeof sp.lat === "number" && typeof sp.lng === "number";
    const distTxt = hasGps ? fmtDist(haversineM(center.lat, center.lng, sp.lat, sp.lng)) : "依地址導航";
    const feeTxt = (sp.costLocal || 0) > 0 ? `${sp.costCurr} ${sp.costLocal}` : "免費入場";
    const navHref = sp.gmapsUrl || (hasGps ? `https://www.google.com/maps/dir/?api=1&destination=${sp.lat},${sp.lng}` : mapUrl(`${sp.name} ${sp.city}`));
    const animCls = lotteryState.animate ? "animating" : "";
    lotteryState.animate = false;

    const spName = stripEmoji(sp.name);
    const spLocal = String(sp.nameLocal || "").trim();
    const spCopy = stripEmoji(sp.shortCopy || "");
    const spHours = stripEmoji(sp.hours || "");
    const spCat = stripEmoji(sp.cat || "");
    const md = day.date.slice(5).replace("-", "/");

    return `
      <div class="fx-result-card ${animCls}">
        <div class="fx-rc-top">
          <span>${esc(sp.city)} · ${esc(spCat || "精選備案")}</span>
          <span style="color:var(--ink-faint);font-weight:600">${esc(day.label)} (${esc(md)})</span>
        </div>
        <h3 class="fx-pc-title">${esc(spName)}</h3>
        ${spLocal ? `<div class="eu-ev-local-row" style="margin-bottom:8px">
          <button type="button" class="fx-pc-local" style="margin-bottom:0" onclick="openShowCardFromLottery()"><span class="fx-pc-local-txt">${esc(spLocal)}</span><span class="eu-ev-local-cue">給對方看</span></button>
          <button type="button" class="eu-ev-speak" onclick="speakLotterySpot()" aria-label="朗讀外文地名發音">發音</button>
        </div>` : ""}
        <p class="fx-pc-quote">${esc(spCopy || "臨時想換個節奏時的暖心好選擇。")}</p>
        <div class="fx-pills">
          <span class="fx-pill ok">${sp.io === "indoor" ? "室內遮雨" : "戶外散步"}</span>
          <span class="fx-pill gold">${esc(feeTxt)}</span>
          <span class="fx-pill">建議 ${esc(String(sp.min || 45))} 分</span>
          <span class="fx-pill">${esc(distTxt)}</span>
        </div>
        <div class="fx-rc-hours">營業：${esc(spHours || "請現場確認營業")}（當日免預約）</div>
      </div>
      <div class="btnrow" style="margin-top:10px">
        <button type="button" class="abtn" onclick="drawLottery()"><span>再抽一個</span></button>
        <a class="abtn" target="_blank" rel="noopener" href="${esc(navHref)}"><span>Google 導航 ↗</span></a>
        <button type="button" class="abtn primary" onclick="addLotteryToDay()"><span>加入今天行程</span></button>
      </div>`;
  }

  function renderLottery() {
    const s = document.getElementById("lotterysheet");
    if (!s || s.hidden) return;
    const day = getEffectiveDay(activeDay());
    const pool = filterLotteryCandidates(day, true);
    const md = day.date.slice(5).replace("-", "/");

    const catChips = LOTTERY_FILTERS.map(c =>
      `<button type="button" class="chip ${lotteryState.cat === c.id ? "on" : ""}" onclick="setLotteryCat('${c.id}')">${esc(c.label)}</button>`
    ).join("");
    const gapChips = GAP_OPTIONS.map(g =>
      `<button type="button" class="chip ${lotteryState.maxMin === g.min ? "on" : ""}" onclick="setLotteryGap(${g.min})">${esc(g.label)}</button>`
    ).join("");

    let bodyHtml = "";
    if (lotteryState.emptyReason) {
      bodyHtml = `
        <div class="fx-idle-card">
          <h3>暫無完全符合的候選地點</h3>
          <p>${esc(lotteryState.emptyReason)}</p>
          <button type="button" class="abtn primary" onclick="setLotteryCat('all');drawLottery(true)"><span>放寬時間與分類再試</span></button>
        </div>`;
    } else if (lotteryState.current && pool.some(x => x.id === lotteryState.current.id)) {
      bodyHtml = renderLotteryCard(lotteryState.current, day);
    } else {
      bodyHtml = `
        <div class="fx-idle-card">
          <h3>${esc(cleanUiText(day.city))} · ${pool.length} 個符合條件的驚喜去處</h3>
          <p>已自動過濾 ${day.week} 公休與須預約景點；抽中僅提供參考，點「加入今天行程」才會暫存至本日時間軸。</p>
          <button type="button" class="abtn primary" onclick="drawLottery()"><span>抽一個推薦</span></button>
        </div>`;
    }

    s.innerHTML = `
      <div class="fs-panel" role="dialog" aria-modal="true" aria-label="雨天與空檔抽籤">
        <div class="fs-head">
          <div>
            <span class="eyebrow">RAIN &amp; SERENDIPITY · ${esc(day.label)} (${esc(md)})</span>
            <div class="fs-title">雨天／空檔旅行驚喜籤</div>
          </div>
          <button class="fs-close" onclick="closePanel()" aria-label="關閉">${ICO.close}</button>
        </div>
        <div class="fs-list" style="padding-top:4px">
          <div style="margin-bottom:8px">
            <span style="font-size:12.5px;color:var(--ink-soft)">目前城市：<b>${esc(cleanUiText(day.city))}</b>（${esc(day.week)}）</span>
          </div>
          <div class="fs-chip-label">想逛什麼</div>
          <div class="fs-chips sub-chips">${catChips}</div>
          <div class="fs-chip-label">手邊空檔時間</div>
          <div class="fs-chips sub-chips">${gapChips}</div>
          <div class="fx-stage">${bodyHtml}</div>
        </div>
      </div>`;
    if (focusCloseOnRender) {
      focusCloseOnRender = false;
      const c = s.querySelector(".fs-close");
      if (c) c.focus({ preventScroll: true });
    }
  }

  /* ===== 2. 跨日行程交換抽屜 (#swapsheet) ===== */
  function ensureSwapSheet() {
    let s = document.getElementById("swapsheet");
    if (s) return s;
    s = document.createElement("div");
    s.id = "swapsheet";
    s.hidden = true;
    document.body.appendChild(s);
    s.addEventListener("click", e => { if (e.target === s) closePanel(); });
    return s;
  }
  window.openSwap = function () {
    ensureSwapSheet();
    const cur = normDayCode(activeDay().label);
    const pairs = (DATA.research && DATA.research.flexibleMeta && DATA.research.flexibleMeta.crossDaySwaps) || [];
    const rel = pairs.find(p => normDayCode(p.dayA) === cur || normDayCode(p.dayB) === cur);
    if (rel) {
      swapState.dayA = normDayCode(rel.dayA);
      swapState.dayB = normDayCode(rel.dayB);
    } else {
      swapState.dayA = cur;
      const list = activeDays();
      const idx = list.findIndex(d => normDayCode(d.label) === cur);
      swapState.dayB = normDayCode((list[idx + 1] || list[Math.max(0, idx - 1)]).label);
    }
    focusCloseOnRender = true;
    openPanel("swap", renderSwap);
  };
  window.setSwapPair = (a, b) => { swapState.dayA = normDayCode(a); swapState.dayB = normDayCode(b); renderSwap(); };
  window.onSwapSelectChange = () => {
    const a = document.getElementById("fx-swap-a"), b = document.getElementById("fx-swap-b");
    if (a && b) { swapState.dayA = a.value; swapState.dayB = b.value; renderSwap(); }
  };

  function evaluateSwap(dayACode, dayBCode) {
    const a = normDayCode(dayACode), b = normDayCode(dayBCode);
    if (a === b) return { feasible: false, blockers: ["請選擇兩個不同的日期"], warnings: [], unconfirmed: [], sameHotel: true };
    const pairs = (DATA.research && DATA.research.flexibleMeta && DATA.research.flexibleMeta.crossDaySwaps) || [];
    const hit = pairs.find(p => (normDayCode(p.dayA) === a && normDayCode(p.dayB) === b) || (normDayCode(p.dayA) === b && normDayCode(p.dayB) === a));
    if (hit) {
      return {
        feasible: hit.feasible,
        blockers: hit.blockers || [],
        warnings: hit.warnings || [],
        unconfirmed: hit.unconfirmed || [],
        sameHotel: hit.sameHotelBase,
        note: hit.recommendedUse || hit.title
      };
    }
    const rawA = findRawDay(a), rawB = findRawDay(b);
    const hA = hotelOrDraftForDay(rawA), hB = hotelOrDraftForDay(rawB);
    const sameHotel = !!(hA && hB && hA.name === hB.name);
    const blockers = [];
    if (!sameHotel) blockers.push(`兩日住宿或城市節點不同（${hA ? hA.city : a} vs ${hB ? hB.city : b}），不可直接對調`);
    const lockA = (rawA.events || []).filter(e => isFlexEventLocked(a, e)).map(e => e.title);
    const lockB = (rawB.events || []).filter(e => isFlexEventLocked(b, e)).map(e => e.title);
    if (lockA.length) blockers.push(`${a} 含已鎖定訂單／交通：${lockA.slice(0, 2).join("、")}`);
    if (lockB.length) blockers.push(`${b} 含已鎖定訂單／交通：${lockB.slice(0, 2).join("、")}`);
    return {
      feasible: blockers.length === 0,
      blockers,
      warnings: blockers.length ? [] : ["未在預設互換表內，請先確認兩日門票時段與餐廳公休日"],
      unconfirmed: ["當日現場預約與餐廳營業時間請人工再次核對"],
      sameHotel
    };
  }

  window.confirmSwap = function () {
    const evRes = evaluateSwap(swapState.dayA, swapState.dayB);
    if (!evRes.feasible) return;
    pushHistory(`對調 ${swapState.dayA} ⇄ ${swapState.dayB}`);
    flexState.daySwaps.push({ a: swapState.dayA, b: swapState.dayB });
    saveFlexState();
    closePanel();
    renderPlan();
    toast(`已對調 ${swapState.dayA} ⇄ ${swapState.dayB}（可隨時恢復原行程）`);
  };

  function renderSwap() {
    const s = document.getElementById("swapsheet");
    if (!s || s.hidden) return;
    const list = activeDays();
    const cur = normDayCode(activeDay().label);
    const pairs = (DATA.research && DATA.research.flexibleMeta && DATA.research.flexibleMeta.crossDaySwaps) || [];

    const optsA = list.map(d => {
      const c = normDayCode(d.label);
      return `<option value="${esc(c)}" ${c === swapState.dayA ? "selected" : ""}>${esc(d.label)} ${esc(d.date.slice(5))} · ${esc(cleanUiText(d.city))}</option>`;
    }).join("");
    const optsB = list.map(d => {
      const c = normDayCode(d.label);
      return `<option value="${esc(c)}" ${c === swapState.dayB ? "selected" : ""}>${esc(d.label)} ${esc(d.date.slice(5))} · ${esc(cleanUiText(d.city))}</option>`;
    }).join("");

    const check = evaluateSwap(swapState.dayA, swapState.dayB);
    const checksHtml = [
      check.sameHotel ? `<div class="fx-check-item ok">✓ 同住宿基地，不影響已訂飯店入住與退房</div>` : "",
      ...check.blockers.map(b => `<div class="fx-check-item block">✕ 不可互換：${esc(stripEmoji(b))}</div>`),
      ...(check.feasible && !check.blockers.length ? [`<div class="fx-check-item ok">✓ 無已鎖定機票／夜車衝突，可執行對調預覽</div>`] : []),
      ...check.warnings.map(w => `<div class="fx-check-item warn">留意：${esc(stripEmoji(w))}</div>`),
      ...check.unconfirmed.map(u => `<div class="fx-check-item">待確認：${esc(stripEmoji(u))}</div>`)
    ].filter(Boolean).join("");

    // Show top recommended pairs (prioritizing current day or feasible pairs like D17<->D18)
    const sortedPairs = [...pairs].sort((x, y) => {
      const xr = (normDayCode(x.dayA) === cur || normDayCode(x.dayB) === cur) ? 1 : 0;
      const yr = (normDayCode(y.dayA) === cur || normDayCode(y.dayB) === cur) ? 1 : 0;
      if (xr !== yr) return yr - xr;
      return (y.feasible ? 1 : 0) - (x.feasible ? 1 : 0);
    }).slice(0, 6);

    const pairCards = sortedPairs.map(p => {
      const a = normDayCode(p.dayA), b = normDayCode(p.dayB);
      const isOn = (a === swapState.dayA && b === swapState.dayB) || (b === swapState.dayA && a === swapState.dayB);
      return `
        <button type="button" class="fx-pair-card ${isOn ? "on" : ""}" onclick="setSwapPair('${esc(a)}','${esc(b)}')">
          <div class="fx-pair-top">
            <span>${esc(a)} ${esc(p.cityA)} ⇄ ${esc(b)} ${esc(p.cityB)}</span>
            <span class="badge ${p.feasible ? "gold" : ""}" style="${p.feasible ? "background:var(--green-soft);color:var(--green)" : "background:var(--red-soft);color:var(--red)"}">${p.feasible ? "可互換" : "鎖定"}</span>
          </div>
          <div class="fx-pair-sub">${esc(stripEmoji(p.recommendedUse || p.title))}</div>
        </button>`;
    }).join("");

    const hasAnyMod = (flexState.daySwaps || []).length > 0 || Object.keys(flexState.replacements).length > 0 || Object.keys(flexState.skipped).length > 0 || Object.keys(flexState.added).length > 0 || Object.keys(flexState.order || {}).length > 0;

    s.innerHTML = `
      <div class="fs-panel" role="dialog" aria-modal="true" aria-label="跨日行程交換">
        <div class="fs-head">
          <div>
            <span class="eyebrow">WEATHER &amp; PACE SWAP</span>
            <div class="fs-title">跨日行程互換檢查</div>
          </div>
          <button class="fs-close" onclick="closePanel()" aria-label="關閉">${ICO.close}</button>
        </div>
        <div class="fs-list" style="padding-top:4px">
          <div class="fx-swap-box">
            <div class="fx-swap-row">
              <select id="fx-swap-a" class="fx-swap-sel" aria-label="選擇日期 A" onchange="onSwapSelectChange()">${optsA}</select>
              <span style="font-weight:800;color:var(--navy)">⇄</span>
              <select id="fx-swap-b" class="fx-swap-sel" aria-label="選擇日期 B" onchange="onSwapSelectChange()">${optsB}</select>
            </div>
            <div class="fx-check-list">${checksHtml}</div>
            <div class="btnrow">
              ${hasAnyMod ? `<button type="button" class="abtn" onclick="flexResetAll()"><span>恢復全部原行程</span></button>` : ""}
              <button type="button" class="abtn primary" ${check.feasible ? "" : "disabled style='opacity:0.45;cursor:not-allowed'"} onclick="confirmSwap()"><span>確認對調兩日行程</span></button>
            </div>
          </div>
          <div class="fs-chip-label" style="margin-top:6px">同住宿圈常見對調組合（點擊帶入檢查）</div>
          <div>${pairCards}</div>
        </div>
      </div>`;
    if (focusCloseOnRender) {
      focusCloseOnRender = false;
      const c = s.querySelector(".fs-close");
      if (c) c.focus({ preventScroll: true });
    }
  }

  /* ===== 3. 單點替換／略過抽屜 (#replacesheet) ===== */
  function ensureReplaceSheet() {
    let s = document.getElementById("replacesheet");
    if (s) return s;
    s = document.createElement("div");
    s.id = "replacesheet";
    s.hidden = true;
    document.body.appendChild(s);
    s.addEventListener("click", e => { if (e.target === s) closePanel(); });
    return s;
  }
  window.openReplace = function (dayLabel, evIdx) {
    ensureReplaceSheet();
    replaceTarget = { dayLabel: normDayCode(dayLabel), evIdx };
    focusCloseOnRender = true;
    openPanel("replace", renderReplace);
  };
  window.applyReplacement = function (spotId) {
    const spots = (DATA.research && DATA.research.flexibleMeta && DATA.research.flexibleMeta.spots) || {};
    const sp = spots[spotId];
    if (!sp) return;
    pushHistory(`替換為 ${sp.name}`);
    const code = replaceTarget.dayLabel;
    flexState.replacements[code] = flexState.replacements[code] || {};
    flexState.replacements[code][replaceTarget.evIdx] = sp;
    saveFlexState();
    closePanel();
    renderPlan();
    toast(`已替換為「${sp.name}」`);
  };
  window.skipCurrentStop = function () {
    const code = replaceTarget.dayLabel;
    pushHistory(`略過 ${code} 第 ${replaceTarget.evIdx + 1} 站`);
    flexState.skipped[code] = flexState.skipped[code] || {};
    flexState.skipped[code][replaceTarget.evIdx] = true;
    saveFlexState();
    closePanel();
    renderPlan();
    toast("已暫時略過此站（可隨時復原）");
  };

  function renderReplace() {
    const s = document.getElementById("replacesheet");
    if (!s || s.hidden) return;
    const day = getEffectiveDay(activeDay());
    const ev = (day.events || [])[replaceTarget.evIdx];
    if (!ev) { closePanel(); return; }
    const refLat = typeof ev.lat === "number" ? ev.lat : cityCenterForDay(day).lat;
    const refLng = typeof ev.lng === "number" ? ev.lng : cityCenterForDay(day).lng;
    const alts = altSpotsForDay(day)
      .filter(sp => isOpenOnWeekday(sp, day.week))
      .map(sp => {
        const d = (typeof sp.lat === "number" && typeof sp.lng === "number") ? haversineM(refLat, refLng, sp.lat, sp.lng) : null;
        return Object.assign({}, sp, { _dist: d });
      })
      .sort((a, b) => (a._dist == null ? 9e9 : a._dist) - (b._dist == null ? 9e9 : b._dist))
      .slice(0, 5);

    const cards = alts.map(sp => `
      <div class="fcard">
        <div class="fc-top">
          <span class="fc-name">${esc(stripEmoji(sp.name))}</span>
          <span class="fc-dist">${sp._dist != null ? fmtDist(sp._dist) : "同城市備案"}</span>
        </div>
        ${sp.nameLocal ? `<div class="fx-rep-local">${esc(sp.nameLocal)}</div>` : ""}
        <div class="fc-type">
          <span class="badge ${day.cityClass}">${esc(stripEmoji(sp.cat || "替代備案"))}</span>
          <span class="badge gold">${sp.io === "indoor" ? "室內" : "戶外"} · ${esc(String(sp.min || 45))} 分</span>
        </div>
        <div class="fc-dishes" style="margin-top:6px">${esc(stripEmoji(sp.shortCopy || ""))}</div>
        <div class="btnrow">
          <button type="button" class="abtn primary" onclick="applyReplacement('${esc(sp.id)}')"><span>換成這個</span></button>
        </div>
      </div>`).join("");

    s.innerHTML = `
      <div class="fs-panel" role="dialog" aria-modal="true" aria-label="替換或略過此站">
        <div class="fs-head">
          <div>
            <span class="eyebrow">REPLACE STOP · ${esc(ev.time)}</span>
            <div class="fs-title">${esc(ev.title)}</div>
          </div>
          <button class="fs-close" onclick="closePanel()" aria-label="關閉">${ICO.close}</button>
        </div>
        <div class="fs-list" style="padding-top:4px">
          <div class="fs-center">${ICO.bulb} 依此站位置推薦順路備案（已過濾 ${esc(day.week)} 公休項目），原始行程永久保留。</div>
          ${cards || '<div class="card">這個城市暫無額外單點替換備案，可改用「雨天／空檔抽籤」或暫時略過。</div>'}
          <div class="btnrow" style="margin-top:12px">
            <button type="button" class="abtn" onclick="openLottery()"><span>抽一個驚喜</span></button>
            <button type="button" class="abtn" style="color:var(--red);border-color:var(--red)" onclick="skipCurrentStop()"><span>略過這站</span></button>
          </div>
        </div>
      </div>`;
    if (focusCloseOnRender) {
      focusCloseOnRender = false;
      const c = s.querySelector(".fs-close");
      if (c) c.focus({ preventScroll: true });
    }
  }
  if (document.querySelector("#page-plan.active") && typeof renderPlan === "function") {
    renderPlan();
  }
})();

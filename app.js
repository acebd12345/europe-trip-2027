/* ===== helpers ===== */
const $ = s => document.querySelector(s);
const esc = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const isGuestMode = () => !!(window.TRIP_ACCESS === "guest" || (typeof DATA !== "undefined" && DATA && DATA.guestMode));

/* ===== 深淺色主題管理（預設跟隨系統 + 手動切換）===== */
const THEME_KEY = "eu_theme";
const SKY_USED_KEY = "eu_sky_used";
const SKY_PREVIEW_VARS = [
  "--paper", "--card", "--ink", "--ink-soft", "--line",
  "--sky-top", "--sky-mid", "--sky-glow", "--sky-dusk", "--sky-halo",
  "--sky-bldg-fill", "--sky-cloud-color",
  "--sky-stars-hi", "--sky-stars-lo", "--sky-stars-xs",
  "--sky-clouds", "--sky-birds",
  "--sky-lights", "--sky-lights-a", "--sky-lights-b", "--sky-lights-c",
  "--sky-water", "--sky-dusk-water", "--eu-sky-on",
  "--sun-core", "--sun-ray", "--sun-highlight",
  "--sky-lon", "--sky-bcn", "--sky-par", "--sky-vie", "--sky-szg",
  "--sky-bud", "--sky-night", "--sky-prg", "--sky-tpe"
];
let skyCtrl = null;
function clearSkyPreviewStyles() {
  const s = document.documentElement.style;
  for (let i = 0; i < SKY_PREVIEW_VARS.length; i++) s.removeProperty(SKY_PREVIEW_VARS[i]);
}
const themeMql = typeof window !== "undefined" && window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;
const sysDark = () => !!(themeMql && themeMql.matches);
function getThemePref() {
  try {
    const v = localStorage.getItem(THEME_KEY);
    return v === "dark" || v === "light" ? v : "auto";
  } catch (e) { return "auto"; }
}
function syncThemeBtn() {
  const btn = document.getElementById("theme-toggle");
  if (!btn) return;
  const isDark = document.documentElement.dataset.theme === "dark";
  const label = isDark ? "切換為淺色模式" : "切換為深色模式";
  btn.setAttribute("aria-pressed", String(isDark));
  btn.setAttribute("aria-label", label);
  btn.setAttribute("title", label);
  btn.innerHTML = isDark
    ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2.5 12h2M19.5 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/></svg>'
    : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.2 14.5A8.2 8.2 0 0 1 9.5 3.8a8.5 8.5 0 1 0 10.7 10.7Z"/></svg>';
}
function applyTheme(pref = getThemePref()) {
  clearSkyPreviewStyles();
  const eff = pref === "dark" ? "dark" : pref === "light" ? "light" : (sysDark() ? "dark" : "light");
  document.documentElement.dataset.theme = eff;
  document.documentElement.dataset.themePref = pref;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", eff === "dark" ? "#0B1520" : "#F7F4EE");
  syncThemeBtn();
  if (skyCtrl && typeof skyCtrl.syncFromState === "function") skyCtrl.syncFromState();
}
function commitTheme(next, opts = {}) {
  const sys = sysDark() ? "dark" : "light";
  const pref = next === sys ? "auto" : next;
  try {
    if (pref === "auto") localStorage.removeItem(THEME_KEY);
    else localStorage.setItem(THEME_KEY, pref);
  } catch (e) {}
  applyTheme(pref);
  if (!opts.silent && typeof toast === "function") {
    toast(next === "dark"
      ? (pref === "auto" ? "已切換深色模式（跟隨系統）" : "已切換深色模式")
      : (pref === "auto" ? "已切換淺色模式（跟隨系統）" : "已切換淺色模式"));
  }
}
window.toggleTheme = function () {
  const cur = document.documentElement.dataset.theme === "dark" ? "dark" : "light";
  commitTheme(cur === "dark" ? "light" : "dark", { silent: false });
};
if (themeMql) {
  const onSysThemeChange = () => { if (getThemePref() === "auto") applyTheme("auto"); };
  if (themeMql.addEventListener) themeMql.addEventListener("change", onSysThemeChange);
  else if (themeMql.addListener) themeMql.addListener(onSysThemeChange);
}
applyTheme();

function tripTimeZone(now = new Date()) {
  const ms = now.getTime();
  if (ms < Date.parse("2027-01-29T13:15:00Z")) return "Asia/Taipei";   // 出發前（台北時間）
  if (ms < Date.parse("2027-02-03T10:00:00Z")) return "Europe/London"; // D1–D4 倫敦＆D5 早晨離英（UTC+0）
  if (ms < Date.parse("2027-03-03T09:30:00Z")) return "Europe/Paris";  // D5 巴塞–D33 布拉格歐陸段（CET UTC+1）
  return "Asia/Taipei";                                                // D34 抵台與返國後（台北時間）
}
function tripNow(now = new Date()) {
  if (typeof location !== "undefined" && location.search) {
    const sim = new URLSearchParams(location.search).get("sim");
    const m = sim && sim.match(/^(\d{4}-\d{2}-\d{2})(?:[T _](\d{1,2}):(\d{2}))?/);
    if (m) {
      const h = m[2] != null ? Math.min(23, Math.max(0, parseInt(m[2], 10))) : 10;
      const min = m[3] != null ? Math.min(59, Math.max(0, parseInt(m[3], 10))) : 30;
      return { date: m[1], mins: h * 60 + min, tz: "SIM", isSim: true };
    }
  }
  const tz = tripTimeZone(now);
  const p = new Intl.DateTimeFormat("en-CA", {
    timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23"
  }).formatToParts(now);
  const g = t => p.find(x => x.type === t).value;
  const h = parseInt(g("hour"), 10) % 24;
  const m = parseInt(g("minute"), 10);
  return { date: `${g("year")}-${g("month")}-${g("day")}`, mins: h * 60 + m, tz };
}
const toMins = hm => {
  const m = String(hm || "").match(/(\d{1,2}):(\d{2})/);
  if (!m) return 9999;
  return parseInt(m[1], 10) * 60 + parseInt(m[2], 10);
};

function tripPhase() {
  const { date } = tripNow();
  const start = DATA.trip.departDate || DATA.trip.start;
  const finalEnd = DATA.trip.ceEnd || DATA.trip.end;
  if (date < start) return "before";
  if (date > finalEnd) return "after";
  return "during";
}
function daysUntil() {
  const { date } = tripNow();
  const start = DATA.trip.departDate || DATA.trip.start;
  return Math.round((new Date(start + "T00:00:00") - new Date(date + "T00:00:00")) / 86400000);
}
function allTripDays() {
  const west = (DATA.days || []).slice(0, 14);
  const ce = (DATA.centralEurope && DATA.centralEurope.days) ? DATA.centralEurope.days : (DATA.days || []).slice(14);
  return [...west, ...ce];
}
function todayDayIndex() {
  const { date } = tripNow();
  if (date === "2027-01-29") return 0;
  return allTripDays().findIndex(d => d.date === date);
}

const mapUrl = q => "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(q);

/* ===== 手繪感 Kawaii Duotone SVG 圖示與城市貼紙庫 ===== */
const svgi = (body, vb = "0 0 24 24", cls = "i-svg") => `<svg class="${cls}" viewBox="${vb}" fill="none" aria-hidden="true">${body}</svg>`;

const ICO = {
  // 三城專屬手繪貼紙 (倫敦雙層紅巴士 / 巴塞馬賽克暖陽 / 巴黎鐵塔與星光 / 台北小窩)
  lon: svgi(`<rect x="5" y="6" width="14" height="13" rx="3.5" fill="#E0485A" stroke="#3B2D28" stroke-width="1.8"/><path d="M5 12.5H19" stroke="#3B2D28" stroke-width="1.7"/><rect x="7.2" y="8" width="4" height="2.8" rx="0.8" fill="#FFF9F2"/><rect x="12.8" y="8" width="4" height="2.8" rx="0.8" fill="#FFF9F2"/><rect x="7.2" y="14.2" width="5" height="2.8" rx="0.8" fill="#FFF9F2"/><circle cx="8.5" cy="19.5" r="2.1" fill="#3B2D28"/><circle cx="15.5" cy="19.5" r="2.1" fill="#3B2D28"/>`),
  bcn: svgi(`<circle cx="12" cy="12" r="6" fill="#FF9F43" stroke="#3B2D28" stroke-width="1.8"/><path d="M12 2.5V4.8M12 19.2V21.5M2.5 12H4.8M19.2 12H21.5M5.3 5.3L6.9 6.9M17.1 17.1L18.7 18.7M18.7 5.3L17.1 6.9M6.9 17.1L5.3 18.7" stroke="#F26B3A" stroke-width="2" stroke-linecap="round"/><circle cx="10" cy="11.2" r="0.9" fill="#3B2D28"/><circle cx="14" cy="11.2" r="0.9" fill="#3B2D28"/><path d="M10.3 13.8C11 14.7 13 14.7 13.7 13.8" stroke="#3B2D28" stroke-width="1.5" stroke-linecap="round"/>`),
  par: svgi(`<path d="M12 3L9.5 13.5L6.5 20.5H10L11 17H13L14 20.5H17.5L14.5 13.5L12 3Z" fill="#5B66E2" stroke="#3B2D28" stroke-width="1.8" stroke-linejoin="round"/><path d="M9 13H15M10.2 9H13.8" stroke="#FFF9F2" stroke-width="1.6" stroke-linecap="round"/><path d="M18.5 4.5L19.2 6.3L21 7L19.2 7.7L18.5 9.5L17.8 7.7L16 7L17.8 6.3L18.5 4.5Z" fill="#FF9F43"/>`),
  ce: svgi(`<path d="M4 18.5H20M6 18.5V10.5L9 7.5L12 10.5V18.5M12 18.5V9.5L15.5 6L19 9.5V18.5" fill="#A7DFCF" stroke="#3B2D28" stroke-width="1.7" stroke-linejoin="round"/><path d="M8.5 18.5V14.5H10.5V18.5M14.5 18.5V14H16.5V18.5" fill="#FFF9F2" stroke="#3B2D28" stroke-width="1.4"/><circle cx="7.5" cy="5.5" r="1.4" fill="#FF9F43"/>`),
  bud: svgi(`<path d="M4 18H20M6.5 18V11.5H9L12 7L15 11.5H17.5V18" fill="#A7DFCF" stroke="#3B2D28" stroke-width="1.7" stroke-linejoin="round"/><path d="M12 4.5V7M9 18V14M15 18V14" stroke="#3B2D28" stroke-width="1.5" stroke-linecap="round"/><path d="M5 20.5C7 19.6 9 19.6 11 20.5C13 21.4 15 21.4 17 20.5C18 20.1 19 20 20 20.3" stroke="#6CB4DC" stroke-width="1.8" stroke-linecap="round"/>`),
  vie: svgi(`<path d="M4.5 17.5L6.5 8.5L10 12L12 6.5L14 12L17.5 8.5L19.5 17.5H4.5Z" fill="#FFE29A" stroke="#3B2D28" stroke-width="1.7" stroke-linejoin="round"/><path d="M5.5 19.5H18.5" stroke="#FF9F43" stroke-width="2" stroke-linecap="round"/><circle cx="12" cy="13.5" r="1.3" fill="#E0485A"/>`),
  szg: svgi(`<path d="M3.5 17L8.5 8.5L12.5 14L15.5 9.5L20.5 17H3.5Z" fill="#B6D8F7" stroke="#3B2D28" stroke-width="1.7" stroke-linejoin="round"/><path d="M7.2 10.7L8.5 8.5L9.8 10.7L8.5 10.2L7.2 10.7Z" fill="#FFFFFF"/><path d="M4 20C7 19 10 21 13 20C16 19 18 20.5 20 20" stroke="#6CB4DC" stroke-width="1.8" stroke-linecap="round"/>`),
  prg: svgi(`<path d="M3.5 18.5H20.5M6 18.5V13.5C6 12.1 7.1 11 8.5 11C9.9 11 11 12.1 11 13.5V18.5M13 18.5V13.5C13 12.1 14.1 11 15.5 11C16.9 11 18 12.1 18 13.5V18.5" fill="#F2BFC9" stroke="#3B2D28" stroke-width="1.6" stroke-linejoin="round"/><path d="M7 9.5L8.5 5.5L10 9.5M14 9.5L15.5 5.5L17 9.5" fill="#B9465D" stroke="#3B2D28" stroke-width="1.5" stroke-linejoin="round"/>`),
  spa: svgi(`<path d="M4.5 16.5C6.5 15.2 8.5 15.2 10.5 16.5C12.5 17.8 14.5 17.8 16.5 16.5C17.8 15.7 19 15.7 20 16.3" stroke="#1E7A66" stroke-width="1.9" stroke-linecap="round"/><path d="M4.5 19.5C6.5 18.2 8.5 18.2 10.5 19.5C12.5 20.8 14.5 20.8 16.5 19.5C17.8 18.7 19 18.7 20 19.3" stroke="#68B9D8" stroke-width="1.8" stroke-linecap="round"/><path d="M8.5 12C8.5 10.2 10 9.6 10 8M12 12C12 10 13.5 9.2 13.5 7.2M15.5 12C15.5 10.2 17 9.6 17 8" stroke="#FF7B54" stroke-width="1.8" stroke-linecap="round"/>`),
  tpe: svgi(`<path d="M4 11.5L12 4.5L20 11.5V19C20 20.1 19.1 21 18 21H6C4.9 21 4 20.1 4 19V11.5Z" fill="#FFE29A" stroke="#3B2D28" stroke-width="1.8" stroke-linejoin="round"/><path d="M12 12.5C11.2 11.6 9.8 11.8 9.8 13C9.8 14.2 12 15.6 12 15.6C12 15.6 14.2 14.2 14.2 13C14.2 11.8 12.8 11.6 12 12.5Z" fill="#E0485A"/>`),

  // 活動時間軸與通用分類 SVG
  plane: svgi(`<path d="M4 14L20 6.5L16.5 19.5L11.5 15.5L9 18V14.2L17 9L9.2 13.5L4 14Z" fill="#FF8559" stroke="#3B2D28" stroke-width="1.7" stroke-linejoin="round"/>`),
  train: svgi(`<rect x="5" y="3.5" width="14" height="14" rx="3.5" fill="#EEF0FF" stroke="#3B2D28" stroke-width="1.8"/><path d="M5 10.5H19" stroke="#3B2D28" stroke-width="1.7"/><rect x="7.5" y="6" width="9" height="3" rx="1" fill="#5B66E2"/><circle cx="8.5" cy="14" r="1.2" fill="#FF7B54"/><circle cx="15.5" cy="14" r="1.2" fill="#FF7B54"/><path d="M8 17.5L6 20.5M16 17.5L18 20.5" stroke="#3B2D28" stroke-width="1.8" stroke-linecap="round"/>`),
  bed: svgi(`<path d="M3.5 11V18.5M20.5 13V18.5M3.5 15.5H20.5" stroke="#3B2D28" stroke-width="1.8" stroke-linecap="round"/><rect x="6" y="10.5" width="14.5" height="5" rx="2" fill="#FFE4D6" stroke="#3B2D28" stroke-width="1.7"/><rect x="5.5" y="8.5" width="4.5" height="3" rx="1.2" fill="#FFF9F2" stroke="#3B2D28" stroke-width="1.5"/>`),
  castle: svgi(`<path d="M5 20V11L8 8L11 11V20M13 20V11L16 8L19 11V20" fill="#FFE6EB" stroke="#3B2D28" stroke-width="1.7" stroke-linejoin="round"/><path d="M9 20V7L12 3.5L15 7V20" fill="#FFF0E5" stroke="#3B2D28" stroke-width="1.8" stroke-linejoin="round"/><path d="M3.5 20H20.5" stroke="#3B2D28" stroke-width="1.8" stroke-linecap="round"/><path d="M10.5 20V16.5C10.5 15.7 11.2 15 12 15C12.8 15 13.5 15.7 13.5 16.5V20" fill="#FF7B54" stroke="#3B2D28" stroke-width="1.5"/>`),
  coffee: svgi(`<path d="M5 9.5H16V14.5C16 17.5 13.5 19.5 10.5 19.5C7.5 19.5 5 17.5 5 14.5V9.5Z" fill="#FFE8D6" stroke="#3B2D28" stroke-width="1.8" stroke-linejoin="round"/><path d="M16 11H18C19.1 11 20 11.9 20 13C20 14.1 19.1 15 18 15H16" stroke="#3B2D28" stroke-width="1.8"/><path d="M8.5 4.5C8.5 5.8 9.5 6.2 9.5 7.5M12.5 4.5C12.5 5.8 13.5 6.2 13.5 7.5" stroke="#FF7B54" stroke-width="1.7" stroke-linecap="round"/>`),
  food: svgi(`<circle cx="12" cy="12" r="7.5" fill="#FFF0E5" stroke="#3B2D28" stroke-width="1.8"/><circle cx="12" cy="12" r="4.2" fill="#FF9F43" stroke="#3B2D28" stroke-width="1.4"/><path d="M3 7V12M3 9.5H4.5M21 7V17" stroke="#3B2D28" stroke-width="1.7" stroke-linecap="round"/>`),
  bag: svgi(`<path d="M6 8.5H18L19 19.5C19.1 20.3 18.4 21 17.5 21H6.5C5.6 21 4.9 20.3 5 19.5L6 8.5Z" fill="#FFE6EB" stroke="#3B2D28" stroke-width="1.8" stroke-linejoin="round"/><path d="M9 8.5V6.5C9 4.8 10.3 3.5 12 3.5C13.7 3.5 15 4.8 15 6.5V8.5" stroke="#3B2D28" stroke-width="1.8" stroke-linecap="round"/><path d="M12 12.8C11.3 12 10 12.2 10 13.2C10 14.2 12 15.5 12 15.5C12 15.5 14 14.2 14 13.2C14 12.2 12.7 12 12 12.8Z" fill="#E0485A"/>`),
  cart: svgi(`<path d="M3.5 5H6L7.8 14.5C8 15.4 8.8 16 9.7 16H17.5C18.4 16 19.2 15.4 19.4 14.5L20.8 8H6.8" fill="#FFE29A" stroke="#3B2D28" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><circle cx="9.8" cy="19.5" r="1.7" fill="#FF7B54" stroke="#3B2D28" stroke-width="1.5"/><circle cx="16.8" cy="19.5" r="1.7" fill="#FF7B54" stroke="#3B2D28" stroke-width="1.5"/>`),
  art: svgi(`<path d="M12 4C7.5 4 4 7.4 4 11.8C4 16.2 7.6 19.8 12 19.8C13.4 19.8 14.5 18.8 14.5 17.5C14.5 16.8 14.1 16.3 14.1 15.7C14.1 15 14.7 14.5 15.5 14.5H17C19.2 14.5 20.8 12.7 20.8 10.4C20.8 6.8 16.8 4 12 4Z" fill="#FFF1DF" stroke="#3B2D28" stroke-width="1.8"/><circle cx="8.5" cy="10" r="1.4" fill="#E0485A"/><circle cx="12" cy="8" r="1.4" fill="#5B66E2"/><circle cx="15.5" cy="9.8" r="1.4" fill="#2A8C6A"/><circle cx="9.2" cy="14" r="1.4" fill="#FF9F43"/>`),
  church: svgi(`<path d="M7 20.5V10L12 4.5L17 10V20.5H7Z" fill="#FFF0E5" stroke="#3B2D28" stroke-width="1.8" stroke-linejoin="round"/><path d="M12 2.5V5M10.8 3.5H13.2" stroke="#3B2D28" stroke-width="1.7" stroke-linecap="round"/><circle cx="12" cy="11.5" r="2.3" fill="#FF9F43" stroke="#3B2D28" stroke-width="1.4"/><path d="M10.2 20.5V16.5C10.2 15.5 11 14.8 12 14.8C13 14.8 13.8 15.5 13.8 16.5V20.5" fill="#5B66E2" stroke="#3B2D28" stroke-width="1.4"/>`),
  crown: svgi(`<path d="M4.5 17.5L3.5 8.5L8.8 12L12 6.5L15.2 12L20.5 8.5L19.5 17.5H4.5Z" fill="#FFE29A" stroke="#3B2D28" stroke-width="1.8" stroke-linejoin="round"/><circle cx="12" cy="13.5" r="1.3" fill="#E0485A"/><circle cx="8" cy="14.2" r="1" fill="#5B66E2"/><circle cx="16" cy="14.2" r="1" fill="#5B66E2"/>`),
  camera: svgi(`<rect x="3.5" y="7" width="17" height="12.5" rx="3.2" fill="#EEF0FF" stroke="#3B2D28" stroke-width="1.8"/><path d="M8.5 7L9.8 4.8H14.2L15.5 7" fill="#FFE29A" stroke="#3B2D28" stroke-width="1.7" stroke-linejoin="round"/><circle cx="12" cy="13.2" r="3.4" fill="#FF8559" stroke="#3B2D28" stroke-width="1.7"/><circle cx="17.2" cy="10" r="1" fill="#3B2D28"/>`),

  // 介面小圖示 SVG
  sparkle: svgi(`<path d="M12 2.5L14.2 8.8L20.5 11L14.2 13.2L12 19.5L9.8 13.2L3.5 11L9.8 8.8L12 2.5Z" fill="#FF9F43" stroke="#3B2D28" stroke-width="1.4" stroke-linejoin="round"/><circle cx="18.5" cy="5" r="1.6" fill="#FF7B54"/>`),
  heart: svgi(`<path d="M12 19.5C12 19.5 4 14.5 4 8.8C4 6.1 6.1 4 8.8 4C10.4 4 11.5 4.9 12 5.9C12.5 4.9 13.6 4 15.2 4C17.9 4 20 6.1 20 8.8C20 14.5 12 19.5 12 19.5Z" fill="#FF7B54" stroke="#3B2D28" stroke-width="1.7" stroke-linejoin="round"/>`),
  star: svgi(`<path d="M12 3L14.6 8.5L20.6 9.3L16.2 13.5L17.3 19.5L12 16.6L6.7 19.5L7.8 13.5L3.4 9.3L9.4 8.5L12 3Z" fill="#FFE29A" stroke="#3B2D28" stroke-width="1.7" stroke-linejoin="round"/>`),
  flower: svgi(`<circle cx="12" cy="7" r="3.2" fill="#FFB5C2" stroke="#3B2D28" stroke-width="1.4"/><circle cx="16.8" cy="10.5" r="3.2" fill="#FFB5C2" stroke="#3B2D28" stroke-width="1.4"/><circle cx="15" cy="16" r="3.2" fill="#FFB5C2" stroke="#3B2D28" stroke-width="1.4"/><circle cx="9" cy="16" r="3.2" fill="#FFB5C2" stroke="#3B2D28" stroke-width="1.4"/><circle cx="7.2" cy="10.5" r="3.2" fill="#FFB5C2" stroke="#3B2D28" stroke-width="1.4"/><circle cx="12" cy="12" r="2.8" fill="#FFE29A" stroke="#3B2D28" stroke-width="1.4"/>`),
  bow: svgi(`<path d="M12 12L5.5 7.5C4.2 6.6 3 7.6 3.3 9.2L4.2 13.5C4.5 15 6 15.6 7.2 14.8L12 12ZM12 12L18.5 7.5C19.8 6.6 21 7.6 20.7 9.2L19.8 13.5C19.5 15 18 15.6 16.8 14.8L12 12Z" fill="#FF7B54" stroke="#3B2D28" stroke-width="1.7" stroke-linejoin="round"/><circle cx="12" cy="12" r="2.3" fill="#FFE29A" stroke="#3B2D28" stroke-width="1.6"/>`),
  pin: svgi(`<path d="M12 21C12 21 6 15.2 6 10.2C6 6.8 8.7 4 12 4C15.3 4 18 6.8 18 10.2C18 15.2 12 21 12 21Z" fill="#FF8559" stroke="#3B2D28" stroke-width="1.8" stroke-linejoin="round"/><circle cx="12" cy="10" r="2.5" fill="#FFF9F2" stroke="#3B2D28" stroke-width="1.4"/>`),
  map: svgi(`<path d="M3.5 6.5L9 4.5L15 6.5L20.5 4.5V17.5L15 19.5L9 17.5L3.5 19.5V6.5Z" fill="#E6F7F0" stroke="#3B2D28" stroke-width="1.8" stroke-linejoin="round"/><path d="M9 4.5V17.5M15 6.5V19.5" stroke="#3B2D28" stroke-width="1.6"/>`),
  copy: svgi(`<rect x="8" y="7" width="11" height="13" rx="2.5" fill="#FFF0E5" stroke="#3B2D28" stroke-width="1.8"/><path d="M16 7V5.5C16 4.4 15.1 3.5 14 3.5H6.5C5.4 3.5 4.5 4.4 4.5 5.5V15C4.5 16.1 5.4 17 6.5 17H8" stroke="#3B2D28" stroke-width="1.8" stroke-linecap="round"/><path d="M11 11.5H16M11 15H14.5" stroke="#3B2D28" stroke-width="1.6" stroke-linecap="round"/>`),
  home: svgi(`<path d="M4.5 11.5L12 4.5L19.5 11.5V19C19.5 20.1 18.6 21 17.5 21H6.5C5.4 21 4.5 20.1 4.5 19V11.5Z" fill="#FFE8D6" stroke="#3B2D28" stroke-width="1.8" stroke-linejoin="round"/><path d="M9.5 21V15H14.5V21" fill="#FF8559" stroke="#3B2D28" stroke-width="1.6"/>`),
  ticket: svgi(`<path d="M3.5 8.5C3.5 7.4 4.4 6.5 5.5 6.5H18.5C19.6 6.5 20.5 7.4 20.5 8.5V10.5C19.4 10.5 18.5 11.4 18.5 12.5C18.5 13.6 19.4 14.5 20.5 14.5V16.5C20.5 17.6 19.6 18.5 18.5 18.5H5.5C4.4 18.5 3.5 17.6 3.5 16.5V14.5C4.6 14.5 5.5 13.6 5.5 12.5C5.5 11.4 4.6 10.5 3.5 10.5V8.5Z" fill="#FFE29A" stroke="#3B2D28" stroke-width="1.8" stroke-linejoin="round"/><path d="M14.5 7V18" stroke="#3B2D28" stroke-width="1.6" stroke-dasharray="2 2"/>`),
  cal: svgi(`<rect x="4" y="5.5" width="16" height="15" rx="3" fill="#FFF0E5" stroke="#3B2D28" stroke-width="1.8"/><path d="M4 10H20M8.5 3.5V6.5M15.5 3.5V6.5" stroke="#3B2D28" stroke-width="1.8" stroke-linecap="round"/><circle cx="9" cy="14" r="1.3" fill="#FF7B54"/><circle cx="15" cy="14" r="1.3" fill="#5B66E2"/>`),
  bulb: svgi(`<path d="M9 17H15M10 20H14M12 3.5C8.7 3.5 6 6.2 6 9.5C6 11.7 7.3 13.5 9 14.5V17H15V14.5C16.7 13.5 18 11.7 18 9.5C18 6.2 15.3 3.5 12 3.5Z" fill="#FFE29A" stroke="#3B2D28" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`),
  umbrella: svgi(`<path d="M3.5 12C3.5 7.3 7.3 3.5 12 3.5C16.7 3.5 20.5 7.3 20.5 12H3.5Z" fill="#90E0EF" stroke="#3B2D28" stroke-width="1.8" stroke-linejoin="round"/><path d="M12 12V18C12 19.4 10.9 20.5 9.5 20.5C8.3 20.5 7.5 19.7 7.5 18.6" stroke="#3B2D28" stroke-width="1.8" stroke-linecap="round"/>`),
  coin: svgi(`<circle cx="12" cy="12" r="8" fill="#FFE29A" stroke="#3B2D28" stroke-width="1.8"/><path d="M14 9.5C13.5 8.8 12.6 8.5 11.6 8.5C9.8 8.5 8.5 9.8 8.5 12C8.5 14.2 9.8 15.5 11.6 15.5C12.6 15.5 13.5 15.1 14 14.4M7.5 11H12.5M7.5 13H12.5" stroke="#3B2D28" stroke-width="1.6" stroke-linecap="round"/>`),
  clock: svgi(`<circle cx="12" cy="12.5" r="8" fill="#FFF0E5" stroke="#3B2D28" stroke-width="1.8"/><path d="M12 8.5V12.5L14.8 14.2" stroke="#E0485A" stroke-width="1.8" stroke-linecap="round"/>`),
  lock: svgi(`<rect x="5.5" y="10.5" width="13" height="9.5" rx="2.8" fill="#FFE29A" stroke="#3B2D28" stroke-width="1.8"/><path d="M8.5 10.5V7.5C8.5 5.6 10.1 4 12 4C13.9 4 15.5 5.6 15.5 7.5V10.5" stroke="#3B2D28" stroke-width="1.8" stroke-linecap="round"/><circle cx="12" cy="15" r="1.4" fill="#3B2D28"/>`),
  shield: svgi(`<path d="M12 3.5L19 6.5V12C19 16.5 15.8 19.6 12 21C8.2 19.6 5 16.5 5 12V6.5L12 3.5Z" fill="#FFE6EB" stroke="#3B2D28" stroke-width="1.8" stroke-linejoin="round"/><path d="M9.2 12.2L11.2 14.2L15.2 10.2" stroke="#E0485A" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`),
  alert: svgi(`<path d="M12 4L20.5 19H3.5L12 4Z" fill="#FFE29A" stroke="#3B2D28" stroke-width="1.8" stroke-linejoin="round"/><path d="M12 10V13.8" stroke="#E0485A" stroke-width="2" stroke-linecap="round"/><circle cx="12" cy="16.5" r="1.1" fill="#E0485A"/>`),
  phone: svgi(`<path d="M6.5 4.5H9.5L11 8.5L8.8 10.2C9.8 12.2 11.5 13.8 13.5 14.8L15.2 12.6L19.2 14.1V17.1C19.2 18.4 18.1 19.5 16.8 19.5C9.8 19.1 4.6 13.8 4.2 6.8C4.2 5.5 5.2 4.5 6.5 4.5Z" fill="#FFE6EB" stroke="#3B2D28" stroke-width="1.8" stroke-linejoin="round"/>`),
  speaker: svgi(`<path d="M11 5L6 9H2.5v6H6l5 4V5z" fill="#FFE29A" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.2 6a8.5 8.5 0 0 1 0 12" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>`),
  toilet: svgi(`<circle cx="8.5" cy="6.5" r="2" fill="#5B66E2" stroke="#3B2D28" stroke-width="1.5"/><path d="M6 10.5H11L10.2 18.5H6.8L6 10.5Z" fill="#EEF0FF" stroke="#3B2D28" stroke-width="1.5" stroke-linejoin="round"/><circle cx="16" cy="6.5" r="2" fill="#E0485A" stroke="#3B2D28" stroke-width="1.5"/><path d="M13.2 10.5H18.8L19.5 15.5H17.5V18.5H14.5V15.5H12.5L13.2 10.5Z" fill="#FFE6EB" stroke="#3B2D28" stroke-width="1.5" stroke-linejoin="round"/>`),
  fortune: svgi(`<circle cx="12" cy="11" r="7" fill="#EEF0FF" stroke="#3B2D28" stroke-width="1.8"/><path d="M7.5 17.5H16.5L18 20.5H6L7.5 17.5Z" fill="#FFE29A" stroke="#3B2D28" stroke-width="1.7" stroke-linejoin="round"/><path d="M12 6.5L13 9.2L15.7 10.2L13 11.2L12 13.9L11 11.2L8.3 10.2L11 9.2L12 6.5Z" fill="#FF7B54"/>`),
  check: svgi(`<path d="M5 12.5L9.8 17.2L19 7.5" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>`),
  refresh: svgi(`<path d="M4.5 11C5 7.2 8.2 4.5 12 4.5C15.2 4.5 18 6.5 19 9.5M19.5 5.5V9.5H15.5M19.5 13C19 16.8 15.8 19.5 12 19.5C8.8 19.5 6 17.5 5 14.5M4.5 18.5V14.5H8.5" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>`),
  plus: svgi(`<path d="M12 5V19M5 12H19" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>`),
  close: svgi(`<path d="M6.5 6.5L17.5 17.5M17.5 6.5L6.5 17.5" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>`),
  moon: svgi(`<path d="M17.5 14.8C16.2 15.4 14.8 15.6 13.2 15.3C9.6 14.6 7.2 11.1 7.9 7.5C8.2 6.1 8.9 4.8 9.9 3.9C6.2 4.5 3.5 7.7 3.5 11.6C3.5 16 7.1 19.5 11.5 19.5C14.8 19.5 17.6 17.5 18.8 14.6C18.4 14.7 17.9 14.7 17.5 14.8Z" fill="#FFE29A" stroke="#3B2D28" stroke-width="1.8" stroke-linejoin="round"/>`),
  uk: svgi(`<rect x="2.5" y="5" width="19" height="14" rx="3" fill="#2B50AA" stroke="#3B2D28" stroke-width="1.6"/><path d="M3.5 6L20.5 18M20.5 6L3.5 18" stroke="#FFFFFF" stroke-width="2"/><path d="M12 5V19M2.5 12H21.5" stroke="#FFFFFF" stroke-width="3.2"/><path d="M12 5V19M2.5 12H21.5" stroke="#E0485A" stroke-width="1.8"/>`),
  es: svgi(`<rect x="2.5" y="5" width="19" height="14" rx="3" fill="#E0485A" stroke="#3B2D28" stroke-width="1.6"/><rect x="3.3" y="8.8" width="17.4" height="6.4" fill="#FFD166"/>`),
  fr: svgi(`<rect x="2.5" y="5" width="19" height="14" rx="3" fill="#FFFFFF" stroke="#3B2D28" stroke-width="1.6"/><path d="M3.3 6.5C3.3 5.9 3.8 5.5 4.4 5.5H9V18.5H4.4C3.8 18.5 3.3 18.1 3.3 17.5V6.5Z" fill="#3B5BDB"/><path d="M15 5.5H19.6C20.2 5.5 20.7 5.9 20.7 6.5V17.5C20.7 18.1 20.2 18.5 19.6 18.5H15V5.5Z" fill="#E0485A"/>`),
  eu: svgi(`<rect x="2.5" y="5" width="19" height="14" rx="3" fill="#2B50AA" stroke="#3B2D28" stroke-width="1.6"/><circle cx="12" cy="12" r="4" stroke="#FFD166" stroke-width="1.6" stroke-dasharray="1.5 2.5"/>`)
};

/* ===== 可愛 SVG 灑花粒子特效 ===== */
const SPARKLE_SVGS = [ICO.sparkle, ICO.heart, ICO.star, ICO.flower, ICO.bow, ICO.lon, ICO.bcn, ICO.par, ICO.bud, ICO.vie, ICO.szg, ICO.prg];
function popSparkles(x, y) {
  if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const cx = x || window.innerWidth / 2;
  const cy = y || window.innerHeight / 2;
  for (let i = 0; i < 8; i++) {
    const sp = document.createElement("span");
    sp.className = "sparkle-particle";
    sp.innerHTML = SPARKLE_SVGS[i % SPARKLE_SVGS.length];
    const angle = (Math.PI * 2 * i) / 8 + (Math.random() - 0.5) * 0.5;
    const dist = 45 + Math.random() * 55;
    sp.style.left = cx + "px";
    sp.style.top = cy + "px";
    sp.style.setProperty("--tx", Math.round(Math.cos(angle) * dist) + "px");
    sp.style.setProperty("--ty", Math.round(Math.sin(angle) * dist - 20) + "px");
    sp.style.setProperty("--rot", Math.round((Math.random() - 0.5) * 90) + "deg");
    document.body.appendChild(sp);
    setTimeout(() => sp.remove(), 900);
  }
}
window.popSparkles = popSparkles;

/* ===== 城市貼紙與活動圖示自動配對 ===== */
const CITY_ICO = { lon: ICO.lon, bcn: ICO.bcn, par: ICO.par, ce: ICO.ce, bud: ICO.bud, vie: ICO.vie, szg: ICO.szg, prg: ICO.prg, ck: ICO.prg, night: ICO.train, tpe: ICO.tpe };
function eventIcon(title) {
  const t = String(title || "");
  if (/飛機|起飛|航班|CX|VY|BR088|搭機|返抵|機場|PRG|BUD/.test(t)) return ICO.plane;
  if (/TGV|高鐵|火車|Thameslink|RER|地鐵|Railjet|ÖBB|ČD|電車|100E|巴士|渡船/.test(t)) return ICO.train;
  if (/入住|退房|休息|打包|寄放行李|補眠|公寓|住宿/.test(t)) return ICO.bed;
  if (/溫泉|浴場/.test(t)) return ICO.spa;
  if (/迪士尼|Disneyland|夜間秀/.test(t)) return ICO.castle;
  if (/咖啡|早午餐|四隻貓|花神|吉拿棒|早餐|紐約咖啡|羅浮|帝國/.test(t)) return ICO.coffee;
  if (/午餐|晚餐|烤肉|Padella|Tapas|海鮮|食堂|可麗餅|市場|燉牛肉|炸肉排|豬腳|Goulash|Lángos|Lokál|Menza/.test(t)) return ICO.food;
  if (/百貨|購物|退稅|採買|Soho|Liberty|伴手禮|超市|BILLA|Aldi|Lidl|EUROSPAR|Interspar|Hofer/.test(t)) return ICO.bag;
  if (/博物館|美術館|奧賽|大英|MQ/.test(t)) return ICO.art;
  if (/聖家堂|教堂|聖母院|西敏寺|聖心堂|修道院|聖山|聖史蒂芬|聖伊什特萬|馬加什/.test(t)) return ICO.church;
  if (/倫敦塔|白金漢宮|大笨鐘|凱旋門|國會|皇宮|城堡|要塞|美泉宮|美景宮|漁人堡|高堡/.test(t)) return ICO.crown;
  if (/奎爾公園|公園|海灘|舊港|漫步|觀景|花園|大道|廣場|大橋|鏈橋|湖畔|河畔|哈修塔特|老街|胡同/.test(t)) return ICO.camera;
  return ICO.sparkle;
}

function phraseBadgeFlag(badge) {
  const b = String(badge || "");
  if (b.includes("英")) return ICO.uk;
  if (b.includes("西")) return ICO.es;
  if (b.includes("法")) return ICO.fr;
  return ICO.shield;
}

/* ===== 歐洲小確幸抽籤庫 ===== */
const FORTUNES = [
  { ico: ICO.par, tag: "巴黎可頌大吉", text: "今天走進巴黎任何一家麵包店，剛出爐的可頌都是最酥脆的第一盤！記得先微笑說聲 Bonjour～" },
  { ico: ICO.lon, tag: "倫敦皇家特大吉", text: "地鐵進站剛好車來、刷 Apple Pay 秒過閘門，連白金漢宮的松鼠都會主動跑來跟你合照！" },
  { ico: ICO.bcn, tag: "高第馬賽克彩運", text: "陽光穿過聖家堂彩繪玻璃灑在身上的瞬間，2027 一整年的好運都被點亮了！" },
  { ico: ICO.food, tag: "Tapas 美食滿分", text: "今天點的蒜香蝦、鵝肝小漢堡與墨魚燉飯零踩雷，Cava 氣泡酒乾杯幸福感爆表！" },
  { ico: ICO.train, tag: "TGV 頭等艙順風", text: "12 號車廂下層四人對坐桌位超寬敞，窗外南法風景像電影一樣，行李安穩、一路好眠！" },
  { ico: ICO.bag, tag: "退稅秒過超順吉", text: "百貨血拼尺碼通通有貨，機場 Pablo 退稅機台一刷秒過綠燈免排隊！" },
  { ico: ICO.castle, tag: "迪士尼魔法大吉", text: "熱門設施排隊比預期快一半，夜間城堡無人機煙火秀看到最完美的 C 位視角！" }
];
let fortuneIdx = Math.floor(Math.random() * FORTUNES.length);
window.drawFortune = function (ev) {
  fortuneIdx = (fortuneIdx + 1) % FORTUNES.length;
  if (ev && ev.clientX) popSparkles(ev.clientX, ev.clientY);
  const el = document.getElementById("fortune-box");
  if (el) {
    const f = FORTUNES[fortuneIdx];
    el.innerHTML = `<div class="ft-head"><span>${ICO.fortune} 歐洲旅途小確幸抽籤</span><span class="ft-tag">${f.ico} ${esc(f.tag)} ${ICO.refresh}</span></div><div class="ft-body">${esc(f.text)}</div>`;
  }
};

let toastTimer;
function toast(msg) {
  const t = $("#toast");
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("show"), 1900);
}
function copyText(text, msg) {
  const done = () => toast(msg || "已複製好囉！");
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(done).catch(() => fallbackCopy(text, done));
  } else fallbackCopy(text, done);
}
function fallbackCopy(text, done) {
  const ta = document.createElement("textarea");
  ta.value = text; ta.style.position = "absolute"; ta.style.left = "-9999px";
  document.body.appendChild(ta); ta.select();
  try { document.execCommand("copy"); done(); } catch (e) { toast("複製失敗，請長按手動複製"); }
  document.body.removeChild(ta);
}
window.copyAddr = (i) => {
  copyText(DATA.hotels[i].addrEn, "已複製外文地址");
};
window.copyTxt = (t) => copyText(t, "地點名稱已複製！");

const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
};

function isChkDone(it) {
  return store.get("eu_chk_" + it.id, !!it.defaultDone);
}

/* ===== event status (done / now / next) ===== */
function dayStatuses(day) {
  const { date, mins } = tripNow();
  if (date !== day.date) return day.events.map(() => "");
  let nowIdx = -1;
  day.events.forEach((ev, i) => { if (toMins(ev.time) <= mins) nowIdx = i; });
  return day.events.map((ev, i) => i < nowIdx ? "done" : i === nowIdx ? "now" : i === nowIdx + 1 ? "next" : "");
}

/* ===== HOME ===== */
function hotelForNight(date) {
  if (date < "2027-01-30" || date >= "2027-02-13") return null;
  if (date <= "2027-02-02") return DATA.hotels[0]; // 倫敦 (4晚)
  if (date <= "2027-02-07") return DATA.hotels[1]; // 巴塞隆納 (5晚)
  return DATA.hotels[2];                           // 巴黎 (5晚)
}

function hotelMartsHTML(h, openDefault = false) {
  if (!h || !h.supermarkets || !h.supermarkets.length) return "";
  const items = h.supermarkets.map((m, idx) => `
    <div class="mart-item">
      <div class="mi-top">
        <span class="mi-name">${ICO.cart} ${esc(m.name)}</span>
        <span class="mi-walk">${esc(m.walk)}</span>
      </div>
      <div class="mi-badges">
        <span class="badge ${h.cityClass}">${esc(m.type)}</span>
        <span class="mi-hours">${ICO.clock} ${esc(m.hours)}</span>
      </div>
      <div class="mi-best"><b>${ICO.heart} 好買推薦：</b>${esc(m.best)}</div>
      <div class="mi-addr">${ICO.pin} ${esc(m.addr)}</div>
      <div class="mi-actions">
        <a class="abtn primary sm-btn" target="_blank" rel="noopener" href="${mapUrl(m.mapq || m.addr)}">${ICO.map} <span>導航去這家</span></a>
        <button class="abtn sm-btn" type="button" data-place="${esc(m.addr)}">${ICO.copy} <span>複製地址</span></button>
      </div>
    </div>`).join("");
  return `
    <details class="mart-details" ${openDefault ? "open" : ""}>
      <summary><span>周邊超市（共 ${h.supermarkets.length} 間）</span><span class="eu-caret">▾</span></summary>
      <div class="mart-list">${items}</div>
    </details>`;
}

function hotelBlockHTML(h, opts = {}) {
  const i = DATA.hotels.indexOf(h);
  const guest = isGuestMode();
  const label = opts.label || (guest ? "住宿區域參考" : "今晚住宿");
  return `<div class="hotelblock${opts.flat ? " flat" : ""}">
    <div class="hb-label">${esc(label)}</div>
    <div class="hb-name">${esc(h.name)}</div>
    <div class="hb-addr">${esc(h.addrZh)}${h.addrEn ? `<br><span class="hb-en">${ICO.pin} ${esc(h.addrEn)}</span>` : ""}</div>
    <div class="btnrow">
      ${(!guest && h.addrEn) ? `<button class="abtn primary" onclick="copyAddr(${i})">${ICO.copy} <span>複製外文地址</span></button>` : ""}
      <a class="abtn${guest ? " primary" : ""}" target="_blank" rel="noopener" href="${mapUrl(h.mapq)}">${ICO.map} <span>${guest ? "查看區域地圖" : "Google 導航"}</span></a>
    </div>
    ${hotelMartsHTML(h, false)}
  </div>`;
}

function fmtClock(mins) {
  return String(Math.floor(mins / 60)).padStart(2, "0") + ":" + String(mins % 60).padStart(2, "0");
}

function parseChecklistMeta(text, todayDate) {
  const raw = String(text || "");
  const splitIdx = raw.indexOf(" — ");
  const head = (splitIdx >= 0 ? raw.slice(0, splitIdx) : raw).trim();
  const detail = splitIdx >= 0 ? raw.slice(splitIdx + 3).trim() : "";
  let title = head;
  let who = "";
  let extra = "";
  let due = "";
  const pm = head.match(/（([^（）]+)）$/);
  if (pm) {
    const parts = pm[1].split("·").map(s => s.trim()).filter(Boolean);
    who = parts[0] || "";
    const rest = parts.slice(1).join(" · ");
    const dm = rest.match(/(\d{4}-\d{2}-\d{2})/);
    if (dm) due = dm[1];
    else extra = rest;
    title = head.slice(0, pm.index).trim();
  }
  let diffDays = Infinity;
  let urgency = "none";
  let dueLabel = "";
  if (due && todayDate) {
    diffDays = Math.round((new Date(due + "T00:00:00") - new Date(todayDate + "T00:00:00")) / 86400000);
    if (diffDays < 0) { urgency = "overdue"; dueLabel = "已逾期"; }
    else if (diffDays === 0) { urgency = "today"; dueLabel = "今天"; }
    else if (diffDays <= 7) { urgency = "soon"; dueLabel = `${diffDays} 天內`; }
    else { urgency = "later"; dueLabel = due.slice(5).replace("-", "/"); }
  }
  return { title, detail, who, extra, due, diffDays, urgency, dueLabel };
}

function warnKind(txt) {
  const s = String(txt || "");
  const isHard = /停業|關閉|必訂|開搶|預約|門票|排隊|防偷|扒手|詐騙|嚴禁|提前|護照|海關|安檢|退稅|轉機|搭車|船班|夜車|寄放|截止|最後入場|休館|公休|務必|現金|逾時|不可/.test(s);
  const isPhoto = /拍照|機位|光線|順光|逆光|日落|日出|藍調|打卡|構圖|夜景|婚紗|小紅書|側拍|倒影/.test(s);
  if (isPhoto && !isHard) return "photo";
  if (isHard || /注意/.test(s)) return "alert";
  return "tip";
}

window.toggleHomeChk = function(id) {
  const it = DATA.checklist.flatMap(g => g.items).find(x => x.id === id);
  const cur = store.get("eu_chk_" + id, it ? !!it.defaultDone : false);
  store.set("eu_chk_" + id, !cur);
  renderHome();
  if (typeof renderList === "function") renderList();
};

function renderHome() {
  const phase = tripPhase();
  const { date, mins, isSim } = tripNow();

  let statusHtml = `<div class="eu-offline-bar" id="offline-note" hidden><span class="eu-offline-dot"></span><span id="offline-text"></span></div>`;
  if (isSim) {
    statusHtml = `<div class="eu-sim-bar"><span>預覽模式 · ${esc(date)} ${fmtClock(mins)}</span><a href="${esc((location.pathname || "./") + location.hash)}">回到真實時間</a></div>` + statusHtml;
  }
  let countHtml = "";
  let bodyHtml = "";

  if (phase === "before") {
    const n = daysUntil();
    countHtml = `<div class="eu-count">距離出發 <b>${n} 天</b></div>`;
    const all = DATA.checklist.flatMap(g => g.items);
    const done = all.filter(isChkDone).length;
    const rem = Math.max(0, all.length - done);
    const pct = all.length ? Math.round((done / all.length) * 100) : 0;
    const rankUrgency = u => u === "overdue" ? 0 : u === "today" ? 1 : u === "soon" ? 2 : u === "later" ? 3 : 4;
    const undone = all
      .filter(it => !isChkDone(it))
      .map((it, idx) => ({ it, idx, m: parseChecklistMeta(it.text, date) }))
      .sort((a, b) => {
        const ra = rankUrgency(a.m.urgency), rb = rankUrgency(b.m.urgency);
        if (ra !== rb) return ra - rb;
        if (a.m.due && b.m.due && a.m.due !== b.m.due) return a.m.due.localeCompare(b.m.due);
        return a.idx - b.idx;
      })
      .slice(0, 3);

    bodyHtml = `
      <div class="eu-ticket" role="region" aria-label="去程航班登機證">
        <div class="eu-flight">
          <div class="eu-atlas" aria-hidden="true"></div>
          <div class="eu-ticket-top">
            <span>2027.01.29 · 週五</span>
            <span>CX479 → CX255</span>
          </div>
          <div class="eu-ports">
            <div class="eu-port">
              <div class="eu-code">TPE</div>
              <div class="eu-city">桃園</div>
              <div class="eu-time">21:15</div>
            </div>
            <div class="eu-arc">
              <div class="eu-arc-line"><span>香港轉機</span></div>
              <div class="eu-arc-meta">轉機 60 分鐘</div>
            </div>
            <div class="eu-port eu-port-r">
              <div class="eu-code">LHR</div>
              <div class="eu-city">倫敦希斯洛</div>
              <div class="eu-time">06:50<sup>+1</sup></div>
            </div>
          </div>
          <div class="eu-ticket-foot">
            <span>4 人同行</span>
            <span>國泰航空 · 1 次轉機</span>
          </div>
        </div>
        <div class="eu-stub">
          <div class="eu-barcode" aria-hidden="true"></div>
          <span class="eu-stub-pill">已出票</span>
        </div>
      </div>

      <section class="eu-home-card" aria-label="行前準備">
        <div class="eu-card-head">
          <h2>行前準備</h2>
          <span><b>${done}</b> / ${all.length}</span>
        </div>
        <div class="eu-prog"><div style="width:${pct}%"></div></div>
        ${undone.length
          ? `<div class="eu-task-list">${undone.map(({ it, m }) => {
              const dueTxt = m.dueLabel ? (m.urgency === "overdue" ? `${m.dueLabel} · ${m.due.slice(5).replace("-", "/")}` : m.dueLabel) : m.extra;
              return `<button type="button" class="eu-task-row" onclick="toggleHomeChk('${esc(it.id)}')" aria-pressed="false">
                <span class="eu-box" aria-hidden="true"></span>
                <span class="eu-task-txt">
                  <strong>${esc(m.title)}</strong>
                  ${(m.who || dueTxt) ? `<small class="eu-task-meta">${m.who ? `<span>${esc(m.who)}</span>` : ""}${dueTxt ? `<span class="eu-due-tag ${m.urgency}">${esc(dueTxt)}</span>` : ""}</small>` : ""}
                </span>
              </button>`;
            }).join("")}</div>`
          : `<div class="eu-done-msg">所有行前項目皆已完成</div>`
        }
        <button type="button" class="eu-card-link" onclick="go('list', 0)">
          <span>查看完整清單${rem ? `（尚餘 ${rem} 項）` : ""}</span>
          <span class="eu-chev">›</span>
        </button>
      </section>

      <section class="eu-home-card" aria-label="重要提醒">
        <div class="eu-card-head">
          <h2>重要提醒</h2>
          <span>出發前必讀</span>
        </div>
        <div class="eu-remind-list">
          <a class="eu-remind-row" href="https://www.gov.uk/guidance/apply-for-an-electronic-travel-authorisation-eta" target="_blank" rel="noopener">
            <span class="eu-dot warn"></span>
            <span class="eu-remind-text"><b>英國 UK ETA 電子旅行授權</b><small>台灣護照赴英必備，請於官方 App 申請</small></span>
            <span class="eu-chev">›</span>
          </a>
          <button type="button" class="eu-remind-row" onclick="go('orders')">
            <span class="eu-dot"></span>
            <span class="eu-remind-text"><b>香港轉機 60 分鐘動線</b><small>桃園直掛行李至倫敦，下機依 Transfer 指標通行</small></span>
            <span class="eu-chev">›</span>
          </button>
          <button type="button" class="eu-remind-row" onclick="go('info')">
            <span class="eu-dot"></span>
            <span class="eu-remind-text"><b>申根 EES 入出境採集</b><small>巴塞隆納入境需按指紋與拍照，請預留通關時間</small></span>
            <span class="eu-chev">›</span>
          </button>
        </div>
      </section>`;
  } else if (phase === "during") {
    const di = Math.max(0, todayDayIndex());
    const day = allTripDays()[di] || DATA.days[0];
    const isCeDuring = isCeDay(day);
    const st = dayStatuses(day);
    const nowI = st.indexOf("now"), nextI = st.indexOf("next");
    const isNightEn476 = (day.label === "D27" && mins >= 1170) || (day.label === "D28" && mins < 503);
    const hotel = isCeDuring ? null : hotelForNight(day.date);
    let nextEv = nextI >= 0 ? day.events[nextI] : null;
    let nowEv = nowI >= 0 ? day.events[nowI] : null;
    if (isNightEn476) {
      nowEv = { time: "19:30–08:23", title: "EN 10476 Metropol 豪華臥鋪行駛中（Budapest-Nyugati → Praha hl.n.）" };
      const prgArr = allTripDays().find(d => d.label === "D28");
      if (prgArr && prgArr.events && prgArr.events[0]) {
        nextEv = prgArr.events[0];
      }
    }

    countHtml = `<div class="eu-count">旅途中 <b>${fmtClock(mins)}</b></div>`;
    bodyHtml = `
      <div class="eu-live-bar">
        <div>
          <span class="eu-live-tag">${isNightEn476 ? "夜車跨國移動中" : (isCeDuring ? "中歐兩人續行" : "進行中行程")}</span>
          <div class="eu-live-day">${esc(day.label)} · ${esc(cleanUiText(day.city))}</div>
        </div>
        <div class="eu-live-clock">${day.date.slice(5).replace("-", "/")} ${esc(day.week)}</div>
      </div>

      <section class="eu-next-card" aria-label="下一站行程">
        ${nextEv ? `
          <div class="eu-next-eyebrow">${isNightEn476 ? "明早抵達" : "下一站"}</div>
          <div class="eu-next-title">${esc(nextEv.time)} ${esc(nextEv.title)}</div>
          <div class="eu-next-desc">${esc(nextEv.desc)}</div>
          ${nowEv ? `<div class="eu-now-line">目前進行：${esc(nowEv.time)} ${esc(nowEv.title)}</div>` : ""}
          <div class="eu-next-actions">
            ${nextEv.mapq ? `<a class="btn-green sm" target="_blank" rel="noopener" href="${mapUrl(nextEv.mapq)}">${ICO.map} Google 導航</a>` : ""}
            <button type="button" class="abtn" onclick="go('plan',${di})">${ICO.cal} <span>今日完整行程 ›</span></button>
          </div>`
        : `<div class="eu-next-title">今日行程已結束</div>
          <div class="eu-next-desc">可回住宿休息，或從行程頁確認明日出發時間。</div>
          <div class="eu-next-actions">
            <button type="button" class="abtn" onclick="go('plan',${di})">${ICO.cal} <span>查看今日明細 ›</span></button>
          </div>`}
      </section>

      ${isCeDuring ? ceStayDraftHTML(day) : (hotel ? hotelBlockHTML(hotel, {}) : "")}

      <div class="eu-rain-card">
        <b>雨天備案</b>
        <span>${esc(day.rain)}${(DATA.research && DATA.research.rainAlts && DATA.research.rainAlts[day.label] && DATA.research.rainAlts[day.label].length) ? `｜室內備選：${DATA.research.rainAlts[day.label].map(a => esc(typeof a === "string" ? a : a.name)).join("、")}` : ""}</span>
      </div>

      <button type="button" class="eu-card-link standalone" onclick="go('list', 2)">
        <span>出門前 30 秒檢查</span>
        <span class="eu-chev">›</span>
      </button>`;
  } else {
    countHtml = `<div class="eu-count">旅程完成 <b>34 天</b></div>`;
    bodyHtml = `
      <section class="eu-home-card" style="text-align:center;padding:28px 20px">
        <h2 style="font-family:var(--serif);font-size:19px;margin:0 0 8px;color:var(--ink)">歐洲 34 天旅程圓滿完成</h2>
        <p style="margin:0;color:var(--ink-soft);font-size:13.5px;line-height:1.6">2027.01.29 — 03.04 · 倫敦、巴塞隆納、巴黎與中歐四城（含 EN 10476 豪華夜車）完整紀錄已保留於各分頁。</p>
      </section>`;
  }

  const guestBarHtml = isGuestMode()
    ? `<div class="eu-guest-bar" role="status"><span>訪客模式 · 已隱藏個資、確切住宿與實付金額</span><button type="button" onclick="forgetDevice()">切換密碼</button></div>`
    : "";

  $("#page-home").innerHTML = `
    ${guestBarHtml}
    ${statusHtml}
    <div class="eu-intro">
      <div>
        <h1>歐洲冬旅</h1>
        <p class="eu-sub">2027.01.29 — 03.04 · 7 國</p>
      </div>
      <div class="eu-intro-right">
        ${countHtml}
        <button type="button" id="theme-toggle" class="eu-theme-btn" onclick="toggleTheme()" aria-label="切換深淺色模式"></button>
      </div>
    </div>
    ${bodyHtml}`;
  updateOfflineNote();
  syncThemeBtn();
}

function updateOfflineNote() {
  const el = $("#offline-note"); if (!el) return;
  const txt = $("#offline-text");
  if (navigator.onLine) {
    el.hidden = true;
    el.classList.remove("off");
    if (txt) txt.textContent = "";
  } else {
    el.hidden = false;
    el.classList.add("off");
    if (txt) txt.textContent = "目前離線中 · 顯示已存於裝置的行程內容";
  }
}

/* ===== PLAN & A+B DUAL-MODE DAILY MAP (IN HELPER DRAWER #mapsheet) ===== */
let selDay = 0;
const CE_CITY_LIST = ["bud", "vie", "szg", "prg", "night"];
const isCeDay = d => !!(d && (d.date >= "2027-02-13" || CE_CITY_LIST.includes(d.cityClass)));
const activeDays = () => allTripDays();
const activeSelIdx = () => {
  const list = activeDays();
  return Math.max(0, Math.min(selDay, list.length - 1));
};
const activeDay = () => activeDays()[activeSelIdx()];
function setActiveSelIdx(i) {
  const list = activeDays();
  selDay = Math.max(0, Math.min(i, list.length - 1));
}
function hotelOrDraftForDay(day) {
  if (!day) return null;
  if (CE_CITY_LIST.includes(day.cityClass) && DATA.centralEurope && DATA.centralEurope.hotelsDraft) {
    const lookupClass = day.cityClass === "night" ? "bud" : day.cityClass;
    const h = DATA.centralEurope.hotelsDraft.find(x => x.cityClass === lookupClass);
    const booked = !!(h && h.status && /已/.test(h.status));
    return h ? Object.assign({}, h, { name: h.name || (h.city + "｜" + h.zone), isDraft: !booked }) : null;
  }
  const h = hotelForNight(day.date) || DATA.hotels.find(x => x.cityClass === day.cityClass);
  return h ? Object.assign({}, h, { isDraft: false }) : null;
}
const isMapExcludedDay = d => !!(d && d.label === "D34");
const isAirportDepartDay = d => !!(d && d.label === "D33");
const dayTopicHint = d => d ? `${d.city || ""} ${d.title || ""}` : "";
const mapTargetDay = (day, daysList) => {
  const base = (day && day.label === "D34") ? (daysList.find(d => d.label === "D33") || day) : day;
  if (!base) return base;
  return (typeof getEffectiveDay === "function" && !base._isEffective) ? getEffectiveDay(base) : base;
};
const cleanUiText = s => String(s || "").replace(/\u{1F6CC}\s*/gu, "").trim();
let dayMapMode = "svg"; // "svg" (Mode A: True-Coordinate Geographic SVG) | "real" (Mode B: OpenStreetMap)
let realMapLayers = { route: true, marts: false, food: true, toilets: false };
let planExpandAll = false;
let leafletMap = null;
let leafletLoading = false;

// Real-world geographic polylines (lat, lng) for rivers, coastlines & avenues
const GEO_FEATURES = {
  lon: {
    riverName: "River Thames 泰晤士河",
    riverColor: "#BDE3F7",
    riverStroke: "#6CB4DC",
    river: [
      [51.4860, -0.1320], [51.4945, -0.1255], [51.5007, -0.1238], [51.5055, -0.1205],
      [51.5082, -0.1145], [51.5100, -0.1040], [51.5100, -0.0984], [51.5086, -0.0910],
      [51.5076, -0.0865], [51.5055, -0.0754], [51.5042, -0.0660]
    ]
  },
  bcn: {
    riverName: "Mediterranean 地中海海岸",
    riverColor: "#C5ECFA",
    riverStroke: "#68B9D8",
    river: [
      [41.3660, 2.1740], [41.3745, 2.1805], [41.3775, 2.1885], [41.3845, 2.1960], [41.3960, 2.2080]
    ],
    avenues: [
      { name: "Gran Via 格蘭維亞大道", pts: [[41.3710, 2.1420], [41.3752, 2.1490], [41.3888, 2.1700], [41.4030, 2.1910]] },
      { name: "Passeig de Gràcia", pts: [[41.3870, 2.1700], [41.3917, 2.1649], [41.3975, 2.1590], [41.4020, 2.1540]] },
      { name: "Av. Diagonal", pts: [[41.3910, 2.1400], [41.3975, 2.1590], [41.4035, 2.1744], [41.4100, 2.1920]] }
    ]
  },
  par: {
    riverName: "La Seine 塞納河",
    riverColor: "#CBE0FF",
    riverStroke: "#769CE8",
    river: [
      [48.8360, 2.2680], [48.8465, 2.2790], [48.8565, 2.2915], [48.8632, 2.3025],
      [48.8632, 2.3145], [48.8605, 2.3266], [48.8578, 2.3375], [48.8530, 2.3499],
      [48.8485, 2.3615], [48.8425, 2.3735]
    ]
  },
  bud: {
    riverName: "Duna 多瑙河",
    riverColor: "#BDEAE0",
    riverStroke: "#4CA390",
    river: [
      [47.5210, 19.0445], [47.5105, 19.0432], [47.5030, 19.0422],
      [47.4980, 19.0458], [47.4908, 19.0510], [47.4840, 19.0575], [47.4765, 19.0640]
    ]
  },
  vie: {
    riverName: "Donaukanal 多瑙運河",
    riverColor: "#D6ECF7",
    riverStroke: "#6CB4DC",
    river: [
      [48.2250, 16.3650], [48.2185, 16.3730], [48.2120, 16.3820], [48.2060, 16.3890]
    ],
    avenues: [
      { name: "Ringstraße 環城大道", pts: [[48.2165, 16.3655], [48.2100, 16.3585], [48.2030, 16.3690], [48.2060, 16.3785], [48.2125, 16.3805]] }
    ]
  },
  szg: {
    riverName: "Salzach 薩爾斯河",
    riverColor: "#C5E4FA",
    riverStroke: "#5899D2",
    river: [
      [47.8135, 13.0315], [47.8072, 13.0385], [47.8022, 13.0448], [47.7960, 13.0505]
    ]
  },
  prg: {
    riverName: "Vltava 伏爾塔瓦河",
    riverColor: "#C5E6F9",
    riverStroke: "#5E9ED4",
    river: [
      [50.0620, 14.4140], [50.0725, 14.4135], [50.0815, 14.4125],
      [50.0865, 14.4105], [50.0915, 14.4150], [50.0942, 14.4265]
    ]
  },
  night: {
    riverName: "Duna 多瑙河（EN 10476 出發端）",
    riverColor: "#BDEAE0",
    riverStroke: "#4CA390",
    river: [
      [47.5210, 19.0445], [47.5105, 19.0432], [47.5030, 19.0422],
      [47.4980, 19.0458], [47.4908, 19.0510], [47.4840, 19.0575], [47.4765, 19.0640]
    ]
  }
};

function googleFullRouteUrl(day) {
  const daysList = activeDays();
  const targetDay = mapTargetDay(day, daysList);
  const hotel = hotelOrDraftForDay(targetDay);
  const part = partitionDayStops(targetDay, hotel);
  const sourceEvs = (part.local && part.local.length)
    ? part.local.map(x => x.ev)
    : (targetDay.events || []).filter(e => !e.lat || e.lat > 35);
  const pts = sourceEvs.map(e => e.mapq || e.short || e.title).filter(Boolean);
  if (!pts.length) return mapUrl(targetDay.city);
  if (pts.length === 1) return mapUrl(pts[0]);
  const origin = encodeURIComponent(pts[0]);
  const dest = encodeURIComponent(pts[pts.length - 1]);
  const middle = pts.slice(1, -1).slice(0, 8).map(encodeURIComponent).join("|");
  return `https://www.google.com/maps/dir/?api=1&origin=${origin}&destination=${dest}${middle ? "&waypoints=" + middle : ""}&travelmode=transit`;
}

function shortMartName(name) {
  return String(name || "").split("（")[0].replace(/大型生鮮超市|大型旗艦超市|大型兩層樓超市|大型超市|家樂福便利超市|精品便利超市|有機超市|超市/g, "").trim() || name.slice(0, 10);
}
function shortMartWalk(w) {
  const p = String(w || "").split("·")[0].replace(/步行約?|約/g, "").trim();
  const m = p.match(/\d+(?:–\d+)?\s*分(?:鐘)?/);
  if (m) return m[0].replace(/鐘$/, "");
  return /直達|直結|對面|站內|樓下/.test(p) ? "站旁" : p.slice(0, 6);
}

// Separate local cluster stops from long-haul transit stops (>8.5km from primary cluster), and completely exclude Taiwan airport (lat < 35)
function partitionDayStops(day, hotel) {
  const daysList = activeDays();
  const targetDay = mapTargetDay(day, daysList);
  // Filter out Taiwan airport (lat < 35) so first/last flight days only show European destination/departure
  const all = (targetDay.events || [])
    .map((ev, idx) => ({ ev, idx }))
    .filter(x => x.ev.lat && x.ev.lng && x.ev.lat > 35);
  if (!all.length) return { local: [], transit: [] };

  // On airport departure day (D33), keep all European city + airport stops on the main map
  if (isAirportDepartDay(targetDay)) {
    return { local: all, transit: [] };
  }

  // Determine cluster center: anchor on excursion cluster for day-trip days (supports swapped days cleanly)
  const hint = dayTopicHint(targetDay);
  let anchorLat = hotel ? hotel.lat : all[all.length - 1].ev.lat;
  let anchorLng = hotel ? hotel.lng : all[all.length - 1].ev.lng;

  if (/牛津/.test(hint)) { anchorLat = 51.7528; anchorLng = -1.2568; }
  else if (/聖山|蒙特塞拉特/.test(hint)) { anchorLat = 41.5925; anchorLng = 1.8390; }
  else if (/聖米歇爾山/.test(hint) || (targetDay.cityClass === "par" && /近郊/.test(hint))) { anchorLat = 48.6358; anchorLng = -1.5112; }
  else if (/迪士尼/.test(hint)) { anchorLat = 48.8712; anchorLng = 2.7785; }
  else if (/哈修塔特/.test(hint)) { anchorLat = 47.5635; anchorLng = 13.6525; }
  else if (/國王湖/.test(hint)) { anchorLat = 47.5665; anchorLng = 12.9810; }

  const local = [];
  const transit = [];
  all.forEach(item => {
    // On London LGW -> Barcelona BCN flight day, keep BCN stops in focus
    if (targetDay.cityClass === "bcn" && item.ev.lat > 48) {
      transit.push(item);
      return;
    }
    const d = haversineM(anchorLat, anchorLng, item.ev.lat, item.ev.lng);
    if (d <= 8500) local.push(item);
    else transit.push(item);
  });

  if (!local.length) return { local: all, transit: [] };
  return { local, transit, anchorLat, anchorLng };
}

function renderGeoSvgMap(day, hotel, focusHotelOnly = false) {
  const W = 680, H = 440;
  const daysList = activeDays();
  const targetDay = mapTargetDay(day, daysList);
  const targetHotel = hotel || hotelOrDraftForDay(targetDay);
  const { local, transit } = partitionDayStops(targetDay, targetHotel);
  const showHotel = targetHotel && targetHotel.lat && targetHotel.lng && (focusHotelOnly || !local.length || haversineM(local[0].ev.lat, local[0].ev.lng, targetHotel.lat, targetHotel.lng) <= 35000);
  const isWideSuburbDay = isAirportDepartDay(targetDay) && !focusHotelOnly;
  const isDark = document.documentElement.dataset.theme === "dark";

  const P = isDark ? {
    paper: "#0E1A26",
    grid: "#18293A",
    frame: "#2A4158",
    ink: "#F2ECE1",
    inkSoft: "#9FB0C2",
    labelFill: "#152434",
    labelStroke: "#31485F",
    riverFill: "#17324A",
    riverStroke: "#3C6C92",
    riverText: "#8EB8D8",
    aveFill: "#1A2D40",
    transitBg: "#1A2B3D",
    transitStroke: "#3B5269",
    transitText: "#E5C68D",
    hotelColor: "#D96859",
    hotelFill: "#2B181B",
    hotelText: "#F2B8B5",
    martFill: "#282217",
    martStroke: "#D4B475",
    martText: "#E5C68D",
    wpFill: "#27171B",
    wpStroke: "#D96859",
    wpText: "#F2B8B5",
    routeHalo: "#0E1A26",
    compassBg: "#142333",
    compassSouth: "#4B6178",
    scaleBg: "rgba(14, 26, 38, 0.90)"
  } : {
    paper: "#FAF6EE",
    grid: "#ECE3D3",
    frame: "#D2C4AF",
    ink: "#1C2E40",
    inkSoft: "#5B6876",
    labelFill: "#FFFFFF",
    labelStroke: "#C7BCAE",
    riverFill: "#D3E4EE",
    riverStroke: "#7FA3B8",
    riverText: "#486B80",
    aveFill: "#EAE0D0",
    transitBg: "#F5ECE0",
    transitStroke: "#D9C5A9",
    transitText: "#7A4F22",
    hotelColor: "#9E2F3A",
    hotelFill: "#FBECEE",
    hotelText: "#8B2430",
    martFill: "#FAF0D7",
    martStroke: "#B4822A",
    martText: "#6E4B10",
    wpFill: "#FFF5F6",
    wpStroke: "#B84754",
    wpText: "#8B2430",
    routeHalo: "#FAF6EE",
    compassBg: "#FAF6EE",
    compassSouth: "#B9AF9F",
    scaleBg: "rgba(250, 246, 238, 0.92)"
  };

  // Collect all geographic points to frame the true-scale bounding box
  const framePts = [];
  if (showHotel) framePts.push({ lat: targetHotel.lat, lng: targetHotel.lng });
  if (realMapLayers.marts && showHotel && targetHotel.supermarkets && !isWideSuburbDay) {
    targetHotel.supermarkets.forEach(m => { if (m.lat && m.lng) framePts.push({ lat: m.lat, lng: m.lng }); });
  }
  if (!focusHotelOnly || !framePts.length) {
    local.forEach(x => framePts.push({ lat: x.ev.lat, lng: x.ev.lng }));
  }
  if (!framePts.length && targetHotel) framePts.push({ lat: targetHotel.lat, lng: targetHotel.lng });

  const lats = framePts.map(p => p.lat);
  const lngs = framePts.map(p => p.lng);
  let minLat = Math.min(...lats), maxLat = Math.max(...lats);
  let minLng = Math.min(...lngs), maxLng = Math.max(...lngs);

  const centerLat = (minLat + maxLat) / 2;
  const centerLng = (minLng + maxLng) / 2;
  const cosLat = Math.cos((centerLat * Math.PI) / 180);

  let spanLat = Math.max(maxLat - minLat, 0.0036);
  let spanLng = Math.max(maxLng - minLng, 0.0036 / cosLat);

  const topPad = transit.length ? 82 : 52;
  const botPad = 56, sidePad = 68;
  const drawW = W - sidePad * 2;
  const drawH = H - topPad - botPad;

  const metersPerDegLat = 111320;
  const metersPerDegLng = 111320 * cosLat;
  const widthM = spanLng * metersPerDegLng * 1.30;
  const heightM = spanLat * metersPerDegLat * 1.30;
  const pxPerMeter = Math.min(drawW / widthM, drawH / heightM);

  const midX = sidePad + drawW / 2;
  const midY = topPad + drawH / 2;

  function project(lat, lng) {
    const dxM = (lng - centerLng) * metersPerDegLng;
    const dyM = (lat - centerLat) * metersPerDegLat;
    return [
      Math.round((midX + dxM * pxPerMeter) * 10) / 10,
      Math.round((midY - dyM * pxPerMeter) * 10) / 10
    ];
  }
  function smoothPath(pts) {
    if (!pts.length) return "";
    if (pts.length === 1) return `M ${pts[0][0]} ${pts[0][1]}`;
    if (pts.length === 2) return `M ${pts[0][0]} ${pts[0][1]} L ${pts[1][0]} ${pts[1][1]}`;
    let d = `M ${pts[0][0]} ${pts[0][1]}`;
    for (let i = 1; i < pts.length - 1; i++) {
      const mx = Math.round(((pts[i][0] + pts[i + 1][0]) / 2) * 10) / 10;
      const my = Math.round(((pts[i][1] + pts[i + 1][1]) / 2) * 10) / 10;
      d += ` Q ${pts[i][0]} ${pts[i][1]} ${mx} ${my}`;
    }
    const last = pts[pts.length - 1];
    d += ` L ${last[0]} ${last[1]}`;
    return d;
  }

  // 1. Project true geographic river / lake / coastline / avenues
  let geoBg = "";
  const hint = dayTopicHint(targetDay);
  let feat = GEO_FEATURES[targetDay.cityClass];
  if (/哈修塔特/.test(hint)) {
    feat = {
      riverName: "Hallstätter See 哈修塔特湖",
      river: [[47.5730, 13.6550], [47.5655, 13.6525], [47.5620, 13.6520], [47.5565, 13.6560], [47.5515, 13.6615]]
    };
  } else if (/國王湖/.test(hint)) {
    feat = {
      riverName: "Königssee 國王湖",
      river: [[47.5920, 12.9890], [47.5750, 12.9830], [47.5580, 12.9760], [47.5420, 12.9710], [47.5260, 12.9790]]
    };
  } else if (/牛津/.test(hint)) {
    feat = {
      riverName: "River Thames & Cherwell",
      river: [[51.7600, -1.2460], [51.7520, -1.2480], [51.7460, -1.2530], [51.7450, -1.2620]]
    };
  } else if (/聖米歇爾山/.test(hint) || (targetDay.cityClass === "par" && /近郊/.test(hint))) {
    feat = {
      riverName: "Baie du Mont-Saint-Michel 聖米歇爾灣",
      river: [[48.6400, -1.5350], [48.6365, -1.5120], [48.6350, -1.4900]]
    };
  } else if (/聖山|蒙特塞拉特/.test(hint)) {
    feat = {
      ridgeName: "Montserrat 聖山稜線",
      ridge: [[41.6020, 1.8250], [41.5945, 1.8365], [41.5915, 1.8445], [41.5860, 1.8550]]
    };
  }

  if (feat && feat.river) {
    const rPts = feat.river.map(([la, ln]) => project(la, ln));
    const dStr = smoothPath(rPts);
    const vis = rPts.find(p => p[0] > 76 && p[0] < W - 96 && p[1] > topPad + 16 && p[1] < H - botPad - 16) || rPts[Math.floor(rPts.length / 2)];
    geoBg += `
      <path d="${dStr}" stroke="${P.riverFill}" stroke-width="24" stroke-linecap="round" stroke-linejoin="round" fill="none" opacity="0.82"/>
      <path d="${dStr}" stroke="${P.riverStroke}" stroke-width="1.4" stroke-dasharray="5 5" stroke-linecap="round" fill="none" opacity="0.85"/>
      ${vis ? `<text x="${vis[0]}" y="${vis[1] + 4}" text-anchor="middle" fill="${P.riverText}" font-size="10" font-weight="800" letter-spacing="0.04em" opacity="0.92">${esc(feat.riverName)}</text>` : ""}`;
  }
  if (feat && feat.ridge) {
    const rgPts = feat.ridge.map(([la, ln]) => project(la, ln));
    const dStr = smoothPath(rgPts);
    const vis = rgPts[Math.floor(rgPts.length / 2)];
    geoBg += `
      <path d="${dStr}" stroke="${P.aveFill}" stroke-width="14" stroke-linecap="round" fill="none" opacity="0.75"/>
      <path d="${dStr}" stroke="${P.inkSoft}" stroke-width="1.2" stroke-dasharray="3 5" stroke-linecap="round" fill="none" opacity="0.55"/>
      ${vis ? `<text x="${vis[0]}" y="${vis[1] - 10}" text-anchor="middle" fill="${P.inkSoft}" font-size="10" font-weight="700" opacity="0.9">${esc(feat.ridgeName)}</text>` : ""}`;
  }
  if (feat && feat.avenues) {
    feat.avenues.forEach(av => {
      const aPts = av.pts.map(([la, ln]) => project(la, ln));
      const dStr = smoothPath(aPts);
      geoBg += `<path d="${dStr}" stroke="${P.aveFill}" stroke-width="6.5" stroke-linecap="round" fill="none" opacity="0.8"/>`;
    });
  }

  // 2. Group local stops within 42m (or 450m on wide airport route)
  const mergeRadiusM = isWideSuburbDay ? 450 : 42;
  const stopGroups = [];
  const routePolyPts = [];
  local.forEach(({ ev, idx }) => {
    if (/聖保羅.*千禧橋/.test(ev.title || "")) {
      [
        { lat: 51.5095, lng: -0.0985, label: "千禧橋", move: "過橋往南岸" },
        { lat: 51.5055, lng: -0.0905, label: "Borough Market", move: "河岸步行" },
        { lat: 51.5079, lng: -0.0877, label: "倫敦橋", move: "步行過橋" }
      ].forEach(wp => {
        const [wx, wy] = project(wp.lat, wp.lng);
        routePolyPts.push({ x: wx, y: wy, ev: { move: wp.move }, idx, isWp: true, wp });
      });
    }
    const [px, py] = project(ev.lat, ev.lng);
    routePolyPts.push({ x: px, y: py, ev, idx });
    const g = stopGroups.find(item => haversineM(item.lat, item.lng, ev.lat, ev.lng) < mergeRadiusM);
    if (g) {
      g.nums.push(idx + 1);
      g.evs.push({ ev, idx });
    } else {
      stopGroups.push({ lat: ev.lat, lng: ev.lng, x: px, y: py, nums: [idx + 1], evs: [{ ev, idx }] });
    }
  });

  // 3. Build editorial ink route polyline + directional chevrons (defer move pills until after stop labels)
  function estTextW(str, px = 10.5) {
    let w = 0;
    for (const ch of String(str || "")) {
      w += /[\u0000-\u007F]/.test(ch) ? px * 0.62 : px * 1.04;
    }
    return w;
  }
  const CITY_HEX = isDark
    ? { lon: "#E06D78", bcn: "#E58B5B", par: "#6E98D4", bud: "#4DB89E", vie: "#D9A952", szg: "#64A3D4", prg: "#D46E82", ck: "#D9756B", night: "#8EA4C8", tpe: "#8FB3D9" }
    : { lon: "#9E2F3A", bcn: "#B85A2B", par: "#2B4A78", bud: "#1F6858", vie: "#9A6B22", szg: "#2B5B7C", prg: "#8E3446", ck: "#8A312A", night: "#2B3F5E", tpe: "#143451" };
  const strokeColor = CITY_HEX[targetDay.cityClass] || "#2B4A78";
  let routeSvg = "";
  let segLabelsSvg = "";
  const segCandidates = [];
  if (realMapLayers.route && routePolyPts.length > 1 && !focusHotelOnly) {
    const dRoute = routePolyPts.map((p, i) => (i === 0 ? `M ${p.x} ${p.y}` : `L ${p.x} ${p.y}`)).join(" ");
    routeSvg = `
      <path d="${dRoute}" stroke="${P.routeHalo}" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
      <path d="${dRoute}" stroke="${strokeColor}" stroke-width="2.4" stroke-dasharray="6 5" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`;

    routePolyPts.forEach((p, i) => {
      if (i === 0) return;
      const prev = routePolyPts[i - 1];
      const dx = p.x - prev.x, dy = p.y - prev.y;
      const distPx = Math.hypot(dx, dy);
      if (distPx >= 32) {
        const ang = Math.atan2(dy, dx) * (180 / Math.PI);
        const t = distPx >= 72 ? 0.25 : 0.5;
        const ax = Math.round((prev.x + dx * t) * 10) / 10;
        const ay = Math.round((prev.y + dy * t) * 10) / 10;
        routeSvg += `<path d="M -3.5 -3.2 L 3.5 0 L -3.5 3.2" transform="translate(${ax}, ${ay}) rotate(${ang.toFixed(1)})" stroke="${strokeColor}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`;
      }
      if (distPx >= 72 && p.ev.move) {
        const mx = Math.round((prev.x + p.x) / 2);
        const my = Math.round((prev.y + p.y) / 2);
        const moveTxt = String(p.ev.move).slice(0, 10);
        const bw = Math.max(50, Math.ceil(estTextW(moveTxt, 9.5) + 16));
        segCandidates.push({ mx, my, moveTxt, bw });
      }
    });
  }

  // 4. Label collision-avoidance solver
  const occupiedBoxes = [
    { x1: W - 64, y1: 16, x2: W - 20, y2: 60 } // Compass rose
  ];
  function placeLabelBox(px, py, w, h, preferDir = 0) {
    const candidates = [
      { dx: 0, dy: -28 },
      { dx: 0, dy: 30 },
      { dx: w / 2 + 18, dy: 4 },
      { dx: -w / 2 - 18, dy: 4 },
      { dx: w / 2 + 14, dy: -22 },
      { dx: -w / 2 - 14, dy: -22 },
      { dx: w / 2 + 14, dy: 24 },
      { dx: -w / 2 - 14, dy: 24 },
      { dx: w / 2 + 24, dy: -16 },
      { dx: -w / 2 - 24, dy: -16 },
      { dx: w / 2 + 24, dy: 20 },
      { dx: -w / 2 - 24, dy: 20 },
      { dx: 0, dy: -48 },
      { dx: 0, dy: 50 }
    ];
    const ordered = [...candidates.slice(preferDir % candidates.length), ...candidates.slice(0, preferDir % candidates.length)];
    let best = ordered[0];
    let minPenalty = Infinity;

    for (const c of ordered) {
      const cx = px + c.dx;
      const cy = py + c.dy;
      const box = { x1: cx - w / 2 - 3, y1: cy - h / 2 - 2, x2: cx + w / 2 + 3, y2: cy + h / 2 + 2 };
      let penalty = 0;
      if (box.x1 < 14) penalty += (14 - box.x1) * 5;
      if (box.x2 > W - 14) penalty += (box.x2 - (W - 14)) * 5;
      if (box.y1 < topPad - 8) penalty += (topPad - 8 - box.y1) * 5;
      if (box.y2 > H - 40) penalty += (box.y2 - (H - 40)) * 5;
      for (const ob of occupiedBoxes) {
        const ox = Math.max(0, Math.min(box.x2, ob.x2) - Math.max(box.x1, ob.x1));
        const oy = Math.max(0, Math.min(box.y2, ob.y2) - Math.max(box.y1, ob.y1));
        if (ox > 0 && oy > 0) penalty += ox * oy * 10;
      }
      if (penalty < minPenalty) {
        minPenalty = penalty;
        best = c;
        if (penalty === 0) break;
      }
    }
    const finalX = Math.max(w / 2 + 14, Math.min(W - w / 2 - 14, Math.round(px + best.dx)));
    const finalY = Math.max(topPad - 2, Math.min(H - 42, Math.round(py + best.dy)));
    occupiedBoxes.push({ x1: finalX - w / 2 - 3, y1: finalY - h / 2 - 2, x2: finalX + w / 2 + 3, y2: finalY + h / 2 + 2 });
    return [finalX, finalY];
  }

  // Pre-reserve all pin badges, waypoint dots, hotel pin, and supermarket dots before placing any labels
  stopGroups.forEach(g => {
    const bwPin = g.nums.join("·").length > 2 ? 32 : 24;
    occupiedBoxes.push({ x1: g.x - bwPin / 2 - 5, y1: g.y - 16, x2: g.x + bwPin / 2 + 5, y2: g.y + 16 });
  });
  routePolyPts.filter(p => p.isWp).forEach(p => {
    occupiedBoxes.push({ x1: p.x - 11, y1: p.y - 11, x2: p.x + 11, y2: p.y + 11 });
  });
  if (showHotel) {
    const [hx, hy] = project(targetHotel.lat, targetHotel.lng);
    occupiedBoxes.push({ x1: hx - 18, y1: hy - 18, x2: hx + 18, y2: hy + 18 });
  }
  if (realMapLayers.marts && showHotel && targetHotel.supermarkets && !isWideSuburbDay) {
    targetHotel.supermarkets.forEach(m => {
      if (!m.lat || !m.lng) return;
      const [mx, my] = project(m.lat, m.lng);
      occupiedBoxes.push({ x1: mx - 13, y1: my - 13, x2: mx + 13, y2: my + 13 });
    });
  }

  // 5. Render Hotel Pin
  let hotelSvg = "";
  if (showHotel) {
    const [hx, hy] = project(targetHotel.lat, targetHotel.lng);
    const hText = targetHotel.isDraft ? "H 建議住區" : "H 今晚住宿";
    const hw = Math.max(78, Math.ceil(estTextW(hText, 10.2) + 18));
    const [hlx, hly] = placeLabelBox(hx, hy, hw, 20, 1);
    hotelSvg = `
      <g class="svg-map-node" onclick="zoomMapToHotel(event)">
        <line x1="${hx}" y1="${hy}" x2="${hlx}" y2="${hly}" stroke="${P.hotelColor}" stroke-width="1.2" stroke-dasharray="2 2"/>
        <circle cx="${hx}" cy="${hy}" r="12.5" fill="${P.hotelColor}" stroke="${P.paper}" stroke-width="2"/>
        <text x="${hx}" y="${hy + 4.2}" text-anchor="middle" fill="#FFFFFF" font-size="11.5" font-weight="800">H</text>
        <g transform="translate(${hlx}, ${hly})">
          <rect x="${-hw / 2}" y="-10" width="${hw}" height="20" rx="10" fill="${P.hotelFill}" stroke="${P.hotelColor}" stroke-width="1.1"/>
          <text x="0" y="3.8" text-anchor="middle" fill="${P.hotelText}" font-size="10.2" font-weight="800">${hText}</text>
        </g>
      </g>`;
  }

  // 6. Render Supermarkets
  let martsSvg = "";
  if (realMapLayers.marts && showHotel && targetHotel.supermarkets && !isWideSuburbDay) {
    targetHotel.supermarkets.forEach((m, mi) => {
      if (!m.lat || !m.lng) return;
      const [mx, my] = project(m.lat, m.lng);
      const sName = shortMartName(m.name);
      const walkMin = shortMartWalk(m.walk);
      const lbl = `${sName} (${walkMin})`;
      const mw = Math.max(76, Math.ceil(estTextW(lbl, 10) + 18));
      const [mlx, mly] = placeLabelBox(mx, my, mw, 19, (mi % 4) + 2);
      martsSvg += `
        <g class="svg-map-node" onclick="window.open('${mapUrl(m.mapq || m.addr)}','_blank')">
          <line x1="${mx}" y1="${my}" x2="${mlx}" y2="${mly}" stroke="${P.martStroke}" stroke-width="1.1" stroke-dasharray="2 2"/>
          <circle cx="${mx}" cy="${my}" r="8.5" fill="${P.martFill}" stroke="${P.martStroke}" stroke-width="1.4"/>
          <circle cx="${mx}" cy="${my}" r="3" fill="${P.martStroke}"/>
          <g transform="translate(${mlx}, ${mly})">
            <rect x="${-mw / 2}" y="-9.5" width="${mw}" height="19" rx="9.5" fill="${P.martFill}" stroke="${P.martStroke}" stroke-width="1.1"/>
            <text x="0" y="3.5" text-anchor="middle" fill="${P.martText}" font-size="10" font-weight="800">${esc(lbl)}</text>
          </g>
        </g>`;
    });
  }

  // 7. Render Stop Nodes
  let stopsSvg = "";
  if (realMapLayers.route && !focusHotelOnly) {
    stopGroups.forEach((g, gi) => {
      const numStr = g.nums.join("·");
      const firstEv = g.evs[0].ev;
      const firstIdx = g.evs[0].idx;
      const cleanTitle = String(firstEv.title || "").replace(/^【[^】]+】\s*/, "");
      const label = firstEv.short || cleanTitle.slice(0, 8);
      const timeShort = (firstEv.time || "").split("–")[0].trim();
      const fullLbl = (timeShort && !label.startsWith(timeShort)) ? `${timeShort} ${label}` : label;
      const lw = Math.max(84, Math.ceil(estTextW(fullLbl, 10.5) + 18));
      const [lx, ly] = placeLabelBox(g.x, g.y, lw, 22, gi % 4);
      const badgeW = numStr.length > 2 ? 32 : 24;
      stopsSvg += `
        <g class="svg-map-node" onclick="jumpToEventFromMap(${firstIdx}, event)" role="button" tabindex="0">
          <line x1="${g.x}" y1="${g.y}" x2="${lx}" y2="${ly}" stroke="${P.labelStroke}" stroke-width="1.2"/>
          <rect x="${g.x - badgeW / 2}" y="${g.y - 12}" width="${badgeW}" height="24" rx="12" fill="${strokeColor}" stroke="${P.paper}" stroke-width="2"/>
          <text x="${g.x}" y="${g.y + 4}" text-anchor="middle" fill="#FFFFFF" font-size="11" font-weight="800">${esc(numStr)}</text>
          <g transform="translate(${lx}, ${ly})">
            <rect x="${-lw / 2}" y="-11" width="${lw}" height="22" rx="11" fill="${P.labelFill}" stroke="${P.labelStroke}" stroke-width="1.2"/>
            <text x="0" y="3.8" text-anchor="middle" fill="${P.ink}" font-size="10.5" font-weight="700">${esc(fullLbl)}</text>
          </g>
        </g>`;
    });
    routePolyPts.filter(p => p.isWp).forEach((p, wi) => {
      const lbl = `${p.idx + 1}-${wi + 1} ${p.wp.label}`;
      const lw = Math.max(80, Math.ceil(estTextW(lbl, 10) + 18));
      const [lx, ly] = placeLabelBox(p.x, p.y, lw, 20, (wi + 1) % 4);
      stopsSvg += `
        <g class="svg-map-node" onclick="jumpToEventFromMap(${p.idx}, event)" role="button" tabindex="0">
          <line x1="${p.x}" y1="${p.y}" x2="${lx}" y2="${ly}" stroke="${P.wpStroke}" stroke-width="1.1" stroke-dasharray="2 2"/>
          <circle cx="${p.x}" cy="${p.y}" r="6.5" fill="${P.wpFill}" stroke="${P.wpStroke}" stroke-width="1.6"/>
          <circle cx="${p.x}" cy="${p.y}" r="2.5" fill="${P.wpStroke}"/>
          <g transform="translate(${lx}, ${ly})">
            <rect x="${-lw / 2}" y="-10" width="${lw}" height="20" rx="10" fill="${P.wpFill}" stroke="${P.wpStroke}" stroke-width="1"/>
            <text x="0" y="3.5" text-anchor="middle" fill="${P.wpText}" font-size="10" font-weight="700">${esc(lbl)}</text>
          </g>
        </g>`;
    });
  }

  // 7b. Render Segment Move Pills ONLY where completely clear of all occupied boxes
  segCandidates.forEach(({ mx, my, moveTxt, bw }) => {
    const box = { x1: mx - bw / 2 - 3, y1: my - 11, x2: mx + bw / 2 + 3, y2: my + 11 };
    if (box.x1 < 14 || box.x2 > W - 14 || box.y1 < topPad - 4 || box.y2 > H - 40) return;
    const collides = occupiedBoxes.some(ob =>
      Math.max(0, Math.min(box.x2, ob.x2) - Math.max(box.x1, ob.x1)) > 0 &&
      Math.max(0, Math.min(box.y2, ob.y2) - Math.max(box.y1, ob.y1)) > 0
    );
    if (collides) return;
    occupiedBoxes.push(box);
    segLabelsSvg += `
      <g transform="translate(${mx}, ${my})">
        <rect x="${-bw / 2}" y="-9" width="${bw}" height="18" rx="9" fill="${P.paper}" stroke="${P.frame}" stroke-width="1"/>
        <text x="0" y="3.2" text-anchor="middle" fill="${P.inkSoft}" font-size="9.5" font-weight="700">${esc(moveTxt)}</text>
      </g>`;
  });

  // 8. Top Transit Banner
  let transitBanner = "";
  if (transit.length) {
    const tStr = transit.map(t => `(${t.idx + 1}) ${t.ev.short || String(t.ev.title || "").slice(0, 8)}`).join(" · ");
    const fullBanner = `跨城移動：${tStr} › 下方為市區比例動線`;
    const clipped = fullBanner.length > 44 ? fullBanner.slice(0, 43) + "…" : fullBanner;
    transitBanner = `
      <g transform="translate(18, 16)">
        <rect x="0" y="0" width="${W - 102}" height="28" rx="14" fill="${P.transitBg}" stroke="${P.transitStroke}" stroke-width="1"/>
        <text x="12" y="18" fill="${P.transitText}" font-size="10.8" font-weight="700">${esc(clipped)}</text>
      </g>`;
  }

  // 9. Editorial Compass Rose & Metric Scale Bar
  const rawScaleM = 90 / pxPerMeter;
  const niceScales = [50, 100, 200, 300, 500, 1000, 2000, 3000, 5000, 10000];
  const scaleM = niceScales.reduce((a, b) => Math.abs(b - rawScaleM) < Math.abs(a - rawScaleM) ? b : a, 200);
  const scalePx = Math.round(scaleM * pxPerMeter);
  const scaleTxt = scaleM >= 1000 ? (scaleM / 1000) + " km" : scaleM + " m";

  const compassAndScale = `
    <g transform="translate(${W - 42}, 38)" aria-label="指北針">
      <circle cx="0" cy="0" r="18" fill="${P.compassBg}" stroke="${P.frame}" stroke-width="1.2"/>
      <polygon points="0,-12 -4,1 0,-2 4,1" fill="${P.hotelColor}"/>
      <polygon points="0,12 -3.5,1 0,3.5 3.5,1" fill="${P.compassSouth}"/>
      <text x="0" y="-13.5" text-anchor="middle" fill="${P.ink}" font-size="8.5" font-weight="800" letter-spacing="0.06em">N</text>
    </g>
    <g transform="translate(${W - scalePx - 28}, ${H - 22})" aria-label="真實比例尺">
      <rect x="-8" y="-14" width="${scalePx + 16}" height="21" rx="7" fill="${P.scaleBg}" stroke="${P.frame}" stroke-width="0.9"/>
      <line x1="0" y1="2" x2="${scalePx}" y2="2" stroke="${P.ink}" stroke-width="1.6"/>
      <line x1="0" y1="-2" x2="0" y2="5" stroke="${P.ink}" stroke-width="1.6"/>
      <line x1="${scalePx}" y1="-2" x2="${scalePx}" y2="5" stroke="${P.ink}" stroke-width="1.6"/>
      <text x="${scalePx / 2}" y="-3" text-anchor="middle" fill="${P.inkSoft}" font-size="9.5" font-weight="700">比例尺 ${scaleTxt}</text>
    </g>`;

  const clipId = `map-clip-${esc(targetDay.date)}-${isDark ? "d" : "l"}`;
  const gridId = `kgrid-${esc(targetDay.date)}-${isDark ? "d" : "l"}`;

  return `
    <div class="svg-map-wrap">
      <svg class="kawaii-map-svg journal-map-svg" viewBox="0 0 ${W} ${H}" fill="none" aria-label="${esc(targetDay.label)} 手繪動線地圖">
        <defs>
          <pattern id="${gridId}" width="28" height="28" patternUnits="userSpaceOnUse">
            <path d="M 28 0 L 0 0 0 28" fill="none" stroke="${P.grid}" stroke-width="0.9"/>
          </pattern>
          <clipPath id="${clipId}">
            <rect x="9" y="9" width="${W - 18}" height="${H - 18}" rx="12"/>
          </clipPath>
        </defs>
        <rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="18" fill="${P.paper}" stroke="${P.frame}" stroke-width="1.2"/>
        <g clip-path="url(#${clipId})">
          <rect x="9" y="9" width="${W - 18}" height="${H - 18}" fill="url(#${gridId})"/>
          ${geoBg}
        </g>
        <rect x="9" y="9" width="${W - 18}" height="${H - 18}" rx="12" fill="none" stroke="${P.frame}" stroke-width="0.8" opacity="0.85"/>
        ${routeSvg}
        ${segLabelsSvg}
        ${martsSvg}
        ${hotelSvg}
        ${stopsSvg}
        ${transitBanner}
        ${compassAndScale}
        <g transform="translate(20, ${H - 18})">
          <text x="0" y="0" fill="${P.inkSoft}" font-size="10" font-weight="700">上北下南 · 依真實 GPS 經緯度等比例繪製</text>
        </g>
      </svg>
      <div class="svg-map-hint">點地圖上的編號圓點可直接跳轉至對應行程卡片；有調整當日順序或加入彈性站點時會即時同步路線。</div>
    </div>`;
}

function ensureLeafletLoaded(cb) {
  if (window.L) { cb(); return; }
  if (!document.getElementById("leaflet-css")) {
    const link = document.createElement("link");
    link.id = "leaflet-css";
    link.rel = "stylesheet";
    link.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
    document.head.appendChild(link);
  }
  if (leafletLoading) {
    const check = setInterval(() => { if (window.L) { clearInterval(check); cb(); } }, 100);
    return;
  }
  leafletLoading = true;
  const s = document.createElement("script");
  s.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";
  s.onload = () => { leafletLoading = false; cb(); };
  s.onerror = () => {
    leafletLoading = false;
    const box = document.getElementById("day-realmap");
    if (box) box.innerHTML = `<div class="rm-loading">目前處於離線狀態，無法載入外部街景圖磚，請切換回「手繪方位圖（離線）」。</div>`;
  };
  document.body.appendChild(s);
}

function initRealDayMap(focusHotelOnly = false) {
  if (dayMapMode !== "real") return;
  const box = document.getElementById("day-realmap");
  if (!box) return;
  ensureLeafletLoaded(() => {
    const container = document.getElementById("day-realmap");
    if (!container) return;
    if (leafletMap) { try { leafletMap.remove(); } catch (e) {} leafletMap = null; }
    container.innerHTML = "";

    const rawDay = activeDay();
    const daysList = activeDays();
    const day = mapTargetDay(rawDay, daysList);
    const hotel = hotelOrDraftForDay(day);
    const L = window.L;
    const foodCity = day.cityClass === "night" ? "bud" : day.cityClass;
    const REAL_HEX = { lon: "#9E2F3A", bcn: "#B85A2B", par: "#2B4A78", bud: "#1F6858", vie: "#9A6B22", szg: "#2B5B7C", prg: "#8E3446", night: "#2B3F5E", tpe: "#143451" };
    const routeCol = REAL_HEX[day.cityClass] || "#2B4A78";

    leafletMap = L.map(container, { zoomControl: true, attributionControl: false });
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19
    }).addTo(leafletMap);

    const boundsPts = [];
    const hotelPts = [];
    const placed = [];

    function resolveCoord(lat, lng) {
      let rLat = lat, rLng = lng;
      let attempt = 0;
      while (placed.some(p => haversineM(rLat, rLng, p[0], p[1]) < 65) && attempt < 8) {
        attempt++;
        const angle = (attempt * Math.PI) / 4;
        const radius = 0.00055 * Math.ceil(attempt / 2);
        rLat = lat + Math.sin(angle) * radius * 0.75;
        rLng = lng + Math.cos(angle) * radius;
      }
      placed.push([rLat, rLng]);
      return [rLat, rLng];
    }

    if (hotel && hotel.lat && hotel.lng) {
      const [hLat, hLng] = resolveCoord(hotel.lat, hotel.lng);
      const hIcon = L.divIcon({
        className: "k-map-divicon",
        html: `<div class="km-pill-wrap"><div class="km-pin home"><span>H</span></div><span class="km-label home">${hotel.isDraft ? "建議住區" : "今晚住宿"}</span></div>`,
        iconSize: [110, 34],
        iconAnchor: [17, 17]
      });
      const hm = L.marker([hLat, hLng], { icon: hIcon, zIndexOffset: 950 }).addTo(leafletMap);
      hm.bindPopup(`
        <div class="km-popup">
          <div class="kmp-tag">${hotel.isDraft ? "建議訂房區（待訂）" : "今晚住宿"}</div>
          <div class="kmp-title">${esc(hotel.name)}</div>
          <div class="kmp-sub">${esc(hotel.addrEn || hotel.addrZh || "")}</div>
          <a class="kmp-btn" target="_blank" rel="noopener" href="${mapUrl(hotel.mapq)}">Google 導航</a>
        </div>`);
      boundsPts.push([hLat, hLng]);
      hotelPts.push([hLat, hLng]);
    }

    if (realMapLayers.route) {
      const routeLatLngs = [];
      const part = partitionDayStops(day, hotel);
      const localSet = new Set((part.local || []).map(x => x.idx));

      const groups = [];
      day.events.forEach((ev, idx) => {
        if (!ev.lat || !ev.lng || ev.lat < 35) return;
        const inCity = !localSet.size || localSet.has(idx);
        if (inCity) routeLatLngs.push([ev.lat, ev.lng]);
        const existing = groups.find(g => haversineM(g.lat, g.lng, ev.lat, ev.lng) < 45);
        if (existing) {
          existing.nums.push(idx + 1);
          existing.evs.push({ ev, idx });
          if (inCity) existing.inCity = true;
        } else {
          groups.push({ lat: ev.lat, lng: ev.lng, nums: [idx + 1], evs: [{ ev, idx }], inCity });
        }
      });

      groups.forEach(g => {
        const [sLat, sLng] = resolveCoord(g.lat, g.lng);
        const numLabel = g.nums.join("·");
        const firstEv = g.evs[0].ev;
        const cleanT = String(firstEv.title || "").replace(/^【[^】]+】\s*/, "");
        const shortTxt = firstEv.short || cleanT.slice(0, 7);
        const sIcon = L.divIcon({
          className: "k-map-divicon",
          html: `<div class="km-pill-wrap"><div class="km-pin stop ${g.nums.length > 1 ? "multi" : ""}"><span>${esc(numLabel)}</span></div><span class="km-label stop">${esc(shortTxt)}</span></div>`,
          iconSize: [130, 30],
          iconAnchor: [15, 15]
        });
        const sm = L.marker([sLat, sLng], { icon: sIcon, zIndexOffset: 1000 - g.nums[0] }).addTo(leafletMap);
        const popupRows = g.evs.map(({ ev, idx }) => `
          <div style="padding:4px 0;border-bottom:1px dashed #D8CFC2">
            <div class="kmp-tag">第 ${idx + 1} 站 · ${esc(ev.time)}</div>
            <div class="kmp-title">${esc(ev.short || ev.title)}</div>
            <div class="kmp-sub">${esc((ev.desc || "").slice(0, 55))}…</div>
          </div>`).join("");
        sm.bindPopup(`
          <div class="km-popup">
            ${popupRows}
            <a class="kmp-btn" target="_blank" rel="noopener" href="${mapUrl(firstEv.mapq || firstEv.title)}">Google 導航</a>
          </div>`);
        if (g.inCity && !focusHotelOnly) boundsPts.push([sLat, sLng]);
      });

      if (routeLatLngs.length > 1) {
        L.polyline(routeLatLngs, {
          color: routeCol,
          weight: 3.5,
          dashArray: "7, 7",
          opacity: 0.9
        }).addTo(leafletMap);
      }
    }

    if (realMapLayers.marts && hotel && hotel.supermarkets) {
      hotel.supermarkets.forEach(m => {
        if (!m.lat || !m.lng) return;
        const [mLat, mLng] = resolveCoord(m.lat, m.lng);
        const walkMin = shortMartWalk(m.walk);
        const sName = shortMartName(m.name);
        const mIcon = L.divIcon({
          className: "k-map-divicon",
          html: `<div class="km-pill-wrap"><div class="km-pin mart">${ICO.cart}</div><span class="km-label mart">${esc(sName)} (${esc(walkMin)})</span></div>`,
          iconSize: [140, 32],
          iconAnchor: [16, 16]
        });
        const mm = L.marker([mLat, mLng], { icon: mIcon, zIndexOffset: 750 }).addTo(leafletMap);
        mm.bindPopup(`
          <div class="km-popup">
            <div class="kmp-tag mart">${esc(m.walk)} · ${esc(m.type)}</div>
            <div class="kmp-title">${esc(m.name)}</div>
            <div class="kmp-sub">營業：${esc(m.hours)}<br>必買：${esc(m.best)}</div>
            <a class="kmp-btn" target="_blank" rel="noopener" href="${mapUrl(m.mapq || m.addr)}">導航去這家超市</a>
          </div>`);
        hotelPts.push([mLat, mLng]);
        if (focusHotelOnly) boundsPts.push([mLat, mLng]);
      });
    }

    if (realMapLayers.food && DATA.food) {
      DATA.food.filter(f => f.city === foodCity && f.lat && f.lng).forEach(f => {
        const [fLat, fLng] = resolveCoord(f.lat, f.lng);
        const sName = String(f.name || "").split(" (")[0].split(" — ")[0].slice(0, 12);
        const fIcon = L.divIcon({
          className: "k-map-divicon",
          html: `<div class="km-pill-wrap"><div class="km-pin mart" style="background:#FFEDD5;border-color:#C2410C;color:#9A3412">${ICO.food}</div><span class="km-label mart" style="background:#FFF7ED;color:#9A3412;border-color:#FDBA74">${esc(sName)}</span></div>`,
          iconSize: [140, 30],
          iconAnchor: [15, 15]
        });
        const fm = L.marker([fLat, fLng], { icon: fIcon, zIndexOffset: 650 }).addTo(leafletMap);
        fm.bindPopup(`
          <div class="km-popup">
            <div class="kmp-tag mart">${esc(f.type)}</div>
            <div class="kmp-title">${esc(f.name)}</div>
            <div class="kmp-sub">必點：${esc(f.dishes)}${f.note ? `<br>${esc(f.note)}` : ""}</div>
            <a class="kmp-btn" target="_blank" rel="noopener" href="${mapUrl(f.name + " " + f.addr)}">Google 導航</a>
          </div>`);
      });
    }

    if (realMapLayers.toilets && DATA.toilets) {
      DATA.toilets.filter(t => t.city === foodCity && t.lat && t.lng).forEach(t => {
        const [tLat, tLng] = resolveCoord(t.lat, t.lng);
        const tIcon = L.divIcon({
          className: "k-map-divicon",
          html: `<div class="km-pill-wrap"><div class="km-pin wc">${ICO.toilet}</div><span class="km-label wc">${esc(t.name.slice(0, 8))}</span></div>`,
          iconSize: [120, 28],
          iconAnchor: [14, 14]
        });
        const tm = L.marker([tLat, tLng], { icon: tIcon, zIndexOffset: 500 }).addTo(leafletMap);
        tm.bindPopup(`
          <div class="km-popup">
            <div class="kmp-tag wc">${esc(t.cat)} · ${esc(t.fee)}</div>
            <div class="kmp-title">${esc(t.name)}</div>
            <div class="kmp-sub">${esc(t.note)}</div>
            <a class="kmp-btn" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=${t.lat},${t.lng}">導航去廁所</a>
          </div>`);
      });
    }

    const targetBounds = (focusHotelOnly && hotelPts.length) ? hotelPts : (boundsPts.length ? boundsPts : [[48.8566, 2.3522]]);
    leafletMap.fitBounds(targetBounds, { padding: [42, 42], maxZoom: focusHotelOnly ? 16 : 15 });
  });
}

/* ===== #mapsheet 旅途小幫手：當日動線地圖抽屜面板 ===== */
let mapFocusHotelOnly = false;
function ensureMapSheet() {
  let sheet = document.getElementById("mapsheet");
  if (sheet) return sheet;
  sheet = document.createElement("div");
  sheet.id = "mapsheet";
  sheet.hidden = true;
  document.body.appendChild(sheet);
  sheet.addEventListener("click", e => {
    if (e.target === sheet) closePanel();
  });
  return sheet;
}

window.openDayMap = function (mode, focusHotel) {
  ensureMapSheet();
  if (mode) dayMapMode = mode;
  mapFocusHotelOnly = !!focusHotel;
  openPanel("map", renderDayMapSheet);
};
window.setDayMapMode = function (m) {
  dayMapMode = m;
  mapFocusHotelOnly = false;
  renderDayMapSheet();
};
window.setMapSheetDay = function (i) {
  setActiveSelIdx(i);
  mapFocusHotelOnly = false;
  renderPlan();
  renderDayMapSheet();
};
window.toggleMapLayer = function (k) {
  realMapLayers[k] = !realMapLayers[k];
  renderDayMapSheet();
};
window.zoomMapToHotel = function () {
  mapFocusHotelOnly = !mapFocusHotelOnly;
  realMapLayers.marts = true;
  if (!activePanel || activePanel !== "map") {
    openDayMap(dayMapMode, true);
  } else {
    renderDayMapSheet();
  }
};
window.jumpToEventFromMap = function (idx) {
  if (activePanel === "map") closePanel();
  setTimeout(() => {
    const el = document.getElementById("ev-card-" + idx);
    if (el) {
      const det = el.querySelector("details.event-detail");
      if (det) det.open = true;
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      el.classList.remove("ev-flash");
      void el.offsetWidth;
      el.classList.add("ev-flash");
    }
  }, 120);
};

let lbState = { gallery: [], idx: 0, zoomRaw: false, keyBound: false };
window.openFullIllusMap = function (src, title, gallery, startIdx = 0) {
  const list = Array.isArray(gallery) && gallery.length ? gallery : [{ src, cap: title, mapq: "" }];
  lbState.gallery = list;
  lbState.idx = Math.max(0, Math.min(list.length - 1, startIdx || 0));
  lbState.zoomRaw = false;

  let lb = document.getElementById("illus-lightbox");
  if (!lb) {
    lb = document.createElement("div");
    lb.id = "illus-lightbox";
    lb.style.cssText = "position:fixed;inset:0;z-index:260;background:rgba(15,25,38,0.94);display:flex;flex-direction:column;align-items:center;justify-content:space-between;padding:12px 12px 16px;backdrop-filter:blur(6px)";
    lb.addEventListener("click", e => { if (e.target === lb) closeLightbox(); });
    let touchX = 0, touchY = 0;
    lb.addEventListener("touchstart", e => {
      if (e.touches.length === 1) { touchX = e.touches[0].clientX; touchY = e.touches[0].clientY; }
    }, { passive: true });
    lb.addEventListener("touchend", e => {
      if (lbState.zoomRaw || e.changedTouches.length !== 1 || lbState.gallery.length <= 1) return;
      const dx = e.changedTouches[0].clientX - touchX;
      const dy = e.changedTouches[0].clientY - touchY;
      if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.4) stepLightbox(dx < 0 ? 1 : -1);
    }, { passive: true });
    document.body.appendChild(lb);
  }
  if (!lbState.keyBound) {
    lbState.keyBound = true;
    document.addEventListener("keydown", e => {
      const box = document.getElementById("illus-lightbox");
      if (!box) return;
      if (e.key === "Escape") { e.preventDefault(); closeLightbox(); }
      else if (e.key === "ArrowRight") stepLightbox(1);
      else if (e.key === "ArrowLeft") stepLightbox(-1);
    });
  }
  renderLightbox();
};
window.closeLightbox = function () {
  const lb = document.getElementById("illus-lightbox");
  if (lb) lb.remove();
};
window.stepLightbox = function (delta) {
  if (lbState.gallery.length <= 1) return;
  lbState.idx = (lbState.idx + delta + lbState.gallery.length) % lbState.gallery.length;
  lbState.zoomRaw = false;
  renderLightbox();
};
window.toggleLightboxZoom = function () {
  lbState.zoomRaw = !lbState.zoomRaw;
  renderLightbox();
};
function renderLightbox() {
  const lb = document.getElementById("illus-lightbox");
  if (!lb) return;
  const item = lbState.gallery[lbState.idx] || {};
  const total = lbState.gallery.length;
  const raw = lbState.zoomRaw;
  const imgStyle = raw
    ? "width:100%;height:auto;display:block;border-radius:10px;cursor:zoom-out"
    : "max-width:100%;max-height:66dvh;width:auto;height:auto;object-fit:contain;display:block;margin:0 auto;border-radius:10px;cursor:zoom-in";
  const stageStyle = raw
    ? "width:100%;max-width:960px;flex:1;min-height:0;overflow:auto;border-radius:14px;background:rgba(255,255,255,0.04);padding:4px"
    : "width:100%;max-width:960px;flex:1;min-height:0;display:flex;align-items:center;justify-content:center;overflow:hidden";
  lb.innerHTML = `
    <div style="width:100%;max-width:960px;display:flex;justify-content:space-between;align-items:center;gap:8px;color:#FFF9F2;flex-shrink:0">
      <div style="display:flex;align-items:center;gap:8px;min-width:0">
        ${total > 1 ? `<span style="background:rgba(255,255,255,0.16);padding:4px 10px;border-radius:99px;font-size:12px;font-weight:800;white-space:nowrap">${lbState.idx + 1} / ${total}</span>` : ""}
        <button type="button" onclick="toggleLightboxZoom()" style="border:1px solid rgba(255,255,255,0.32);background:rgba(255,255,255,0.12);color:#FFF9F2;border-radius:99px;padding:5px 11px;font-size:12px;font-weight:700;cursor:pointer;white-space:nowrap">${raw ? "適應螢幕" : "原圖放大"}</button>
      </div>
      <button type="button" onclick="closeLightbox()" style="border:1.5px solid rgba(255,255,255,0.4);background:#B53724;color:#FFF;border-radius:99px;padding:6px 14px;font-size:13px;font-weight:800;cursor:pointer;display:inline-flex;align-items:center;gap:4px;white-space:nowrap;flex-shrink:0">${ICO.close} <span>關閉</span></button>
    </div>
    <div style="${stageStyle}">
      <img src="${esc(item.src || "")}" alt="${esc(item.cap || "")}" style="${imgStyle}" ondblclick="toggleLightboxZoom()">
    </div>
    <div style="width:100%;max-width:960px;flex-shrink:0;display:flex;flex-direction:column;gap:8px;padding-top:6px">
      <div style="color:#F5EFE6;font-size:13px;line-height:1.5;text-align:center;max-height:72px;overflow-y:auto">${esc(item.cap || "")}</div>
      <div style="display:flex;justify-content:center;align-items:center;gap:8px;flex-wrap:wrap">
        ${total > 1 ? `<button type="button" onclick="stepLightbox(-1)" style="border:1px solid rgba(255,255,255,0.32);background:rgba(255,255,255,0.14);color:#FFF;border-radius:99px;padding:7px 14px;font-size:13px;font-weight:700;cursor:pointer;white-space:nowrap">‹ 上一張</button>` : ""}
        ${item.mapq ? `<a target="_blank" rel="noopener" href="${mapUrl(item.mapq)}" style="border:1px solid rgba(255,255,255,0.38);background:#1E3A5F;color:#FFF;border-radius:99px;padding:7px 14px;font-size:13px;font-weight:700;text-decoration:none;white-space:nowrap">機位導航 ↗</a>` : ""}
        ${total > 1 ? `<button type="button" onclick="stepLightbox(1)" style="border:1px solid rgba(255,255,255,0.32);background:rgba(255,255,255,0.14);color:#FFF;border-radius:99px;padding:7px 14px;font-size:13px;font-weight:700;cursor:pointer;white-space:nowrap">下一張 ›</button>` : ""}
      </div>
    </div>`;
}

function renderDayMapSheet() {
  const sheet = document.getElementById("mapsheet");
  if (!sheet || sheet.hidden) return;
  const daysList = activeDays();
  const rawDay = activeDay();
  const day = mapTargetDay(rawDay, daysList);
  const hotel = hotelOrDraftForDay(day);
  const martsCount = hotel && hotel.supermarkets && !isAirportDepartDay(day) ? hotel.supermarkets.length : 0;
  const euroEvents = day.events.map((ev, i) => ({ ev, i })).filter(x => !x.ev.lat || x.ev.lat > 35);

  const dayChips = daysList.map((d, i) => isMapExcludedDay(d) ? "" : `
    <button type="button" class="chip ${d.label === day.label ? "on" : ""}" onclick="setMapSheetDay(${i})">${esc(d.label)} ${esc(d.date.slice(5).replace("-", "/"))}</button>
  `).join("");

  const stopPills = euroEvents.map(({ ev, i }) => {
    const cleanT = String(ev.title || "").replace(/^【[^】]+】\s*/, "");
    return `
      <button type="button" class="dm-stop-pill" onclick="jumpToEventFromMap(${i}, event)">
        <span class="dm-num">${i + 1}</span>
        <span>${esc(ev.short || cleanT.slice(0, 8))}</span>
      </button>`;
  }).join("");

  const cleanCity = day.label === "D1" ? "倫敦抵達" : cleanUiText(day.city);
  const modeAContent = renderGeoSvgMap(day, hotel, mapFocusHotelOnly);

  sheet.innerHTML = `
    <div class="fs-panel" role="dialog" aria-modal="true" aria-label="當日動線與周邊地圖">
      <div class="fs-head">
        <div>
          <span class="eyebrow">DAILY ROUTE MAP</span>
          <div class="fs-title">${esc(day.label)} · ${esc(cleanCity)}</div>
        </div>
        <button class="fs-close" onclick="closePanel()" aria-label="關閉">${ICO.close}</button>
      </div>

      <div class="fs-chips" aria-label="切換天數">${dayChips}</div>

      <div class="seg fs-seg">
        <button type="button" class="${dayMapMode === "svg" ? "sel" : ""}" onclick="setDayMapMode('svg')">手繪方位圖（離線）</button>
        <button type="button" class="${dayMapMode === "real" ? "sel" : ""}" onclick="setDayMapMode('real')">真實地圖（可縮放）</button>
      </div>

      <div class="fs-list" style="padding-top:2px">
        <div class="rm-toolbar" style="margin-bottom:8px">
          <button type="button" class="rm-chip ${realMapLayers.route ? "on" : ""}" onclick="toggleMapLayer('route')">路線 (${euroEvents.length})</button>
          ${martsCount ? `<button type="button" class="rm-chip ${realMapLayers.marts ? "on" : ""}" onclick="toggleMapLayer('marts')">超市 (${martsCount})</button>` : ""}
          ${dayMapMode === "real" ? `<button type="button" class="rm-chip ${realMapLayers.food ? "on" : ""}" onclick="toggleMapLayer('food')">美食</button>` : ""}
          ${dayMapMode === "real" ? `<button type="button" class="rm-chip ${realMapLayers.toilets ? "on" : ""}" onclick="toggleMapLayer('toilets')">廁所</button>` : ""}
          ${hotel && !isAirportDepartDay(day) ? `<button type="button" class="rm-chip ${mapFocusHotelOnly ? "on" : "gold"}" onclick="zoomMapToHotel(event)">${mapFocusHotelOnly ? "顯示全日" : hotel.isDraft ? "住區與超市" : "住宿與超市"}</button>` : ""}
        </div>

        ${dayMapMode === "svg" ? modeAContent : `
          <div class="realmap-wrap">
            <div id="day-realmap" class="day-realmap" style="height:360px" aria-label="真實街景互動地圖">
              <div class="rm-loading">載入地圖圖資中…</div>
            </div>
            <div class="rm-legend">
              <span><i class="lg-dot stop"></i>今日行程 (${euroEvents.length}站)</span>
              <span><i class="lg-dot home"></i>${hotel && hotel.isDraft ? "建議住區" : "今晚住宿"}</span>
              ${martsCount ? `<span><i class="lg-dot mart"></i>周邊超市 (${martsCount}間)</span>` : ""}
              <span><i class="lg-dot wc"></i>廁所</span>
            </div>
          </div>
        `}

        <div style="font-size:12.5px;font-weight:700;color:var(--ink-soft);margin-top:12px">點選站點跳轉至行程卡片</div>
        <div class="dm-stops-bar" aria-label="站點快速跳轉">${stopPills}</div>

        <div class="dm-actions" style="margin-top:10px;display:flex;gap:8px;flex-wrap:wrap">
          <a class="abtn primary sm-btn" style="flex:1;min-width:200px" target="_blank" rel="noopener" href="${googleFullRouteUrl(day)}">${ICO.map} <span>在 Google Maps 開啟今日路線</span></a>
        </div>
      </div>
    </div>`;

  const activeChip = sheet.querySelector(".fs-chips .chip.on");
  if (activeChip) activeChip.scrollIntoView({ inline: "center", block: "nearest" });
  if (dayMapMode === "real") setTimeout(() => initRealDayMap(mapFocusHotelOnly), 35);
}

window.openCeBranch = idx => {
  planExpandAll = false;
  const target = 14 + (typeof idx === "number" ? idx : 0);
  setActiveSelIdx(target);
  const activePlan = $("#page-plan") && $("#page-plan").classList.contains("active");
  if (activePlan) {
    renderPlan();
    window.scrollTo({ top: 0 });
  } else {
    go("plan", target);
  }
};
window.selectActiveDay = i => {
  planExpandAll = false;
  setActiveSelIdx(i);
  renderPlan();
  window.scrollTo({ top: 0 });
};

function ceStayDraftHTML(day) {
  if (!day || day.label === "D34" || day.cityClass === "tpe") return "";
  const guest = isGuestMode();
  if (day.cityClass === "night") {
    const enFl = (DATA.flights || []).find(f => /EN\s*10476/i.test(f.no));
    const bagText = (enFl && enFl.baggage) || "Sleeper Double Deluxe（私人淋浴＋馬桶＋早餐）";
    const statusBadge = !guest && enFl && enFl.status ? `<span class="badge gold">${esc(enFl.status)}</span>` : "";
    const noteText = (enFl && enFl.note) || "由 Budapest-Nyugati pu 西站發車，08:23 直達布拉格中央車站。";
    return `
    <div class="hotelblock flat ce-draft">
      <div class="hb-label">${guest ? "今晚移動 · 跨國臥鋪夜車" : "今晚住宿 / 移動 · 已購票臥鋪夜車"}</div>
      <div class="hb-name">EN 10476 &quot;Metropol&quot; 豪華雙人獨立衛浴包廂</div>
      <div class="ce-draft-meta">
        <span class="badge night">02/25 19:30 → 02/26 08:23</span>
        ${statusBadge}
        <span class="badge">${esc(bagText)}</span>
      </div>
      <div class="hb-addr">${esc(noteText)}<br><span class="hb-en">${ICO.pin} Budapest-Nyugati pu → Praha hlavní nádraží (Sleeper Double Deluxe)</span></div>
      <div class="ce-draft-rules">Sleeper Double Deluxe 兩人獨立包廂（含私人淋浴＋馬桶＋隔早免費早餐）。憑手機 PDF 電子車票與護照上車，進包廂扣上內門鎖。</div>
      <div class="btnrow">
        <a class="abtn primary" target="_blank" rel="noopener" href="${mapUrl("Budapest-Nyugati Station")}">${ICO.map} <span>Nyugati 西站位置</span></a>
        <a class="abtn" target="_blank" rel="noopener" href="https://www.cd.cz/en/nase-vlaky/nocni-vlaky/wlabmz826/-27543/"><span>360° 包廂實景 ↗</span></a>
        <button class="abtn" type="button" onclick="go('orders','sec-ce')"><span>${guest ? "查看夜車時刻" : "查看中歐夜車明細"}</span></button>
      </div>
    </div>`;
  }
  const ce = DATA.centralEurope || {};
  const list = ce.hotelsDraft || [];
  const h = list.find(x => x.cityClass === day.cityClass);
  if (!h) return "";
  const isBooked = !!(h.status && /已/.test(h.status));
  const stayLabel = day.label === "D33"
    ? "布拉格退房與返程提醒"
    : guest
      ? ("住宿區域參考 · " + esc(h.city))
      : ((isBooked ? "已確認住宿 · " : "建議住區與預算參考 · ") + esc(cleanUiText(day.stay || h.city)));
  const priceTag = h.idealTotal || h.idealNight;
  const noteTag = h.cancelNote || (!guest ? h.status : "");
  return `
    <div class="hotelblock flat ce-draft">
      <div class="hb-label">${stayLabel}</div>
      <div class="hb-name">${esc(h.name || (h.city + "｜" + h.zone))}</div>
      <div class="ce-draft-meta">
        <span class="badge ${h.cityClass}">${esc(h.nights)} · ${esc(h.dates)}</span>
        ${priceTag ? `<span class="badge gold">${esc(priceTag)}</span>` : ""}
        ${noteTag ? `<span class="badge">${esc(noteTag)}</span>` : ""}
      </div>
      <div class="hb-addr">${esc(h.addrZh)}${h.addrEn ? `<br><span class="hb-en">${ICO.pin} ${esc(h.addrEn)}</span>` : ""}</div>
      <div class="ce-draft-rules">${esc(h.rules)}</div>
      <div class="btnrow">
        ${(!guest && h.addrEn) ? `<button class="abtn primary" type="button" data-place="${esc(h.addrEn)}">${ICO.copy} <span>複製外文地址</span></button>` : ""}
        <a class="abtn${guest ? " primary" : ""}" target="_blank" rel="noopener" href="${mapUrl(h.mapq)}">${ICO.map} <span>${guest ? "查看區域地圖" : "Google 導航"}</span></a>
        <button class="abtn" type="button" onclick="go('orders','sec-ce')"><span>${guest ? "查看中歐區域" : "查看中歐訂單"}</span></button>
      </div>
      ${hotelMartsHTML(h, false)}
    </div>`;
}

window.togglePlanExpandAll = function () {
  planExpandAll = !planExpandAll;
  document.querySelectorAll("#page-plan details.event-detail").forEach(d => { d.open = planExpandAll; });
  const btn = document.getElementById("plan-expand-btn");
  if (btn) btn.textContent = planExpandAll ? "收合全部細節" : "展開全部細節";
};

const SKYLINE_GROUPS = [
  ["lon", "倫敦", 4, "var(--sky-lon)"],
  ["bcn", "巴塞隆納", 5, "var(--sky-bcn)"],
  ["par", "巴黎", 5, "var(--sky-par)"],
  ["vie", "維也納", 1, "var(--sky-vie)"],
  ["szg", "薩爾斯堡", 3, "var(--sky-szg)"],
  ["vie", "維也納", 3, "var(--sky-vie)"],
  ["bud", "布達佩斯", 5, "var(--sky-bud)"],
  ["night", "夜車", 1, "var(--sky-night)"],
  ["prg", "布拉格", 6, "var(--sky-prg)"],
  ["tpe", "桃園", 1, "var(--sky-tpe)"]
];

function pinSkylineNames() {
  const strip = document.getElementById("daybar");
  if (!strip || !strip.classList.contains("eu-sky-strip")) return;
  const view = strip.getBoundingClientRect();
  if (!view.width) return;
  strip.querySelectorAll(".eu-sky-city span").forEach(el => {
    const r = el.parentElement.getBoundingClientRect();
    const x = Math.max(view.left, r.left);
    const end = Math.min(view.right, r.right);
    el.style.opacity = end - x < el.offsetWidth + 4 ? "0" : "1";
    el.style.transform = "translateX(" + ((x + end - r.left - r.right) / 2) + "px)";
  });
}

window.jumpSkylineCity = function (selEl) {
  const idx = parseInt(selEl.value, 10);
  selEl.blur();
  if (!Number.isNaN(idx)) selectActiveDay(idx);
};
window.addEventListener("resize", pinSkylineNames, { passive: true });

/* ===== 日月東昇西落互動天際線控制器（點擊切換＋按住拖曳）===== */
const SKY_STAR_COORDS = [
  [14, 28, 2.2], [32, 54, 1.0], [48, 17, .85], [64, 34, 1.35], [76, 54, 1.15], [94, 24, .82],
  [124, 42, .9], [142, 21, .75], [156, 52, 1.2], [178, 40, 2.3], [194, 72, .85], [216, 50, 1.25],
  [234, 31, .88], [248, 65, .92], [264, 43, 1.4], [284, 22, .9], [298, 58, 2.4],
  [318, 38, .78], [336, 51, 1.28], [362, 17, .86], [374, 64, .78], [388, 30, 2.15],
  [412, 46, 1.22], [428, 66, .88], [442, 23, .86], [450, 55, 2.05], [272, 84, 1.05], [106, 80, .82]
];
const SKY_STARS_SVG = (() => {
  const hi = [], lo = [], xs = [];
  SKY_STAR_COORDS.forEach(([x, y, r], i) => {
    const delay = (-((i * 0.67) % 5.9)).toFixed(2);
    const dur = (4.1 + ((i * 7) % 11) * 0.27).toFixed(2);
    if (r >= 2.0) {
      hi.push(`<g transform="translate(${x} ${y}) scale(${(r / 2).toFixed(2)})" fill="#ffe2ab"><path class="star" style="--delay:${delay}s;--dur:${dur}s" d="M0-3Q0 0 2.7 0Q0 0 0 3Q0 0-2.7 0Q0 0 0-3Z"/></g>`);
    } else if (r >= 1.15) {
      const shimmer = i % 2 === 0 ? ` class="star" style="--delay:${delay}s;--dur:${dur}s"` : "";
      lo.push(`<circle${shimmer} cx="${x}" cy="${y}" r="${r}" fill="${i % 3 ? "#f5dc9f" : "#d5e2f2"}" opacity="${(.52 + (i % 4) * .11).toFixed(2)}"/>`);
    } else {
      xs.push(`<circle cx="${x}" cy="${y}" r="${r}" fill="${i % 2 ? "#cfdced" : "#f3daa3"}" opacity="${(.36 + (i % 4) * .08).toFixed(2)}"/>`);
    }
  });
  return `<g class="stars-hi">${hi.join("")}</g><g class="stars-lo">${lo.join("")}</g><g class="stars-xs">${xs.join("")}</g>`;
})();

const SKY_CITIES = ["sky-lon", "sky-bcn", "sky-par", "sky-vie", "sky-szg", "sky-bud", "sky-night", "sky-prg", "sky-tpe"];
const SKY_KNOTS_D2N = [0, 0.25, 0.48, 0.68, 1];
const SKY_SPLINE_D2N = {
  "sky-top":         ["#E9F1EF", "#EDE4D0", "#D9A082", "#34446E", "#0C1827"],
  "sky-mid":         ["#F4EFE4", "#F7E2BF", "#F0AD7B", "#4F4D78", "#102033"],
  "sky-glow":        ["#FFF4DB", "#FFE2A1", "#F7A566", "#985B68", "#172B40"],
  "sky-dusk":        ["#F7F4EE", "#F8E5C8", "#F1A772", "#6E4C6B", "#172B40"],
  "sky-halo":        ["#C68128", "#CF8327", "#D96F28", "#E4B868", "#E7C478"],
  "sky-bldg-fill":   ["#F7F4EE", "#F5E9D6", "#E2C4A8", "#203048", "#0B1520"],
  "sky-cloud-color": ["#48627A", "#9E7858", "#C8734F", "#7A627A", "#384B66"],
  "sun-core":        ["#EFAE3F", "#F5B844", "#EE8238", "#DC5E2E", "#EFAE3F"],
  "sun-ray":         ["#D18023", "#D98624", "#D86426", "#C24E27", "#D18023"],
  "sun-highlight":   ["#FFE9A5", "#FFF0B8", "#FFD18E", "#FFB47A", "#FFE9A5"]
};
const SKY_SURFACE_KNOTS_D2N = [0, 0.25, 0.51, 0.59, 1];
const SKY_SURFACE_D2N = {
  paper:      ["#F7F4EE", "#F9EFE0", "#F4DEC4", "#24344D", "#0B1520"],
  card:       ["#FFFFFF", "#FFFBF4", "#FFF2E2", "#2D3F59", "#122030"],
  "ink-soft": ["#546270", "#5B5D65", "#6E5850", "#B9C6D6", "#A6B5C6"],
  line:       ["#E3DFD6", "#E5DACB", "#E1C7AE", "#3E526B", "#22364B"],
  "sky-lon":  ["#9E342D", "#AA3D30", "#BA4A34", "#EB8D83", "#E87C75"],
  "sky-bcn":  ["#AE5026", "#B75327", "#C2582B", "#EB9C6C", "#EB9866"],
  "sky-par":  ["#1F4466", "#23496C", "#2C5278", "#82B9EC", "#7CB2E4"],
  "sky-vie":  ["#896123", "#91641F", "#9D6B1D", "#E5BF76", "#E5BD72"],
  "sky-szg":  ["#25577D", "#2A5C83", "#336790", "#7ABAE9", "#77B9E8"],
  "sky-bud":  ["#1E5A4C", "#216152", "#276B5B", "#63C5AD", "#5EC2A9"],
  "sky-night":["#374164", "#3E456B", "#494D76", "#A8B8E8", "#A4B5E6"],
  "sky-prg":  ["#724267", "#7D466D", "#8B4D76", "#DC94CA", "#D88EC5"],
  "sky-tpe":  ["#143451", "#193D5D", "#234A6E", "#9EC5E8", "#9EC5E8"]
};

const SKY_KNOTS_N2D = [0, 0.30, 0.54, 0.76, 1];
const SKY_SPLINE_N2D = {
  "sky-top":         ["#0C1827", "#1D2F4E", "#97A4C4", "#C7DBE6", "#E9F1EF"],
  "sky-mid":         ["#102033", "#2C4164", "#B79EB9", "#ECE5DF", "#F4EFE4"],
  "sky-glow":        ["#172B40", "#4A587B", "#F2C3B7", "#FCE9CF", "#FFF4DB"],
  "sky-dusk":        ["#172B40", "#394869", "#F3D1C2", "#FAF0E2", "#F7F4EE"],
  "sky-halo":        ["#E7C478", "#DFC086", "#D9A072", "#CF8F48", "#C68128"],
  "sky-bldg-fill":   ["#0B1520", "#182840", "#82829A", "#EFE5DB", "#F7F4EE"],
  "sky-cloud-color": ["#384B66", "#6D7C9E", "#C49BA8", "#9B9896", "#48627A"],
  "sun-core":        ["#EFAE3F", "#F2B68E", "#F5C087", "#F2B85E", "#EFAE3F"],
  "sun-ray":         ["#D18023", "#D69370", "#DB9764", "#D68938", "#D18023"],
  "sun-highlight":   ["#FFE9A5", "#FFE2D2", "#FFEAD0", "#FFECA8", "#FFE9A5"]
};
const SKY_SURFACE_KNOTS_N2D = [0, 0.44, 0.53, 0.76, 1];
const SKY_SURFACE_N2D = {
  paper:      ["#0B1520", "#17273E", "#F4EAE5", "#F6F0E9", "#F7F4EE"],
  card:       ["#122030", "#1E304B", "#FFF9F6", "#FFFCFA", "#FFFFFF"],
  "ink-soft": ["#A6B5C6", "#B6C3D4", "#6B5D63", "#5C636B", "#546270"],
  line:       ["#22364B", "#344A65", "#E5D6CE", "#E4DDD4", "#E3DFD6"],
  "sky-lon":  ["#E87C75", "#EA8C85", "#9B3C42", "#9D3732", "#9E342D"],
  "sky-bcn":  ["#EB9866", "#ECA174", "#AC5736", "#AD532D", "#AE5026"],
  "sky-par":  ["#7CB2E4", "#89BCEB", "#26486B", "#224668", "#1F4466"],
  "sky-vie":  ["#E5BD72", "#E6C27D", "#8E632D", "#8B6227", "#896123"],
  "sky-szg":  ["#77B9E8", "#85C2EC", "#2E5A82", "#29587F", "#25577D"],
  "sky-bud":  ["#5EC2A9", "#6ECAB3", "#245C50", "#205B4E", "#1E5A4C"],
  "sky-night":["#A4B5E6", "#B0C0EC", "#464B70", "#3D4469", "#374164"],
  "sky-prg":  ["#D88EC5", "#DF9CCE", "#7C486D", "#76446A", "#724267"],
  "sky-tpe":  ["#9EC5E8", "#AAD0F0", "#1D3B59", "#173754", "#143451"]
};

function skyClamp(v) { return Math.max(0, Math.min(1, v)); }
function skyRamp(a, b, x) {
  if (b === a) return x >= b ? 1 : 0;
  const t = skyClamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}
function skyMix(a, b, t) {
  const c = [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t));
  return "#" + c.map(v => v.toString(16).padStart(2, "0")).join("");
}
function evalSkySpline(knots, spline, q, setVar) {
  let idx = 0;
  while (idx < knots.length - 2 && q >= knots[idx + 1]) idx++;
  const span = knots[idx + 1] - knots[idx] || 1;
  const rawT = skyClamp((q - knots[idx]) / span);
  const smoothT = rawT * rawT * (3 - 2 * rawT);
  for (const key in spline) {
    const stops = spline[key];
    setVar(key, skyMix(stops[idx], stops[idx + 1], smoothT));
  }
}
function buildSkySceneHTML(innerStripHtml, isDark) {
  const used = store.get(SKY_USED_KEY, false);
  const label = isDark ? "目前為深色，切換到淺色模式" : "目前為淺色，切換到深色模式";
  const tip = `輕點${isDark ? "月亮" : "太陽"} · 上下拖曳`;
  return `
    <div class="eu-sky-scene" id="eu-sky-scene">
      <div class="eu-sky-backdrop" aria-hidden="true">
        <svg viewBox="0 0 460 185" preserveAspectRatio="xMidYMid slice">
          ${SKY_STARS_SVG}
          <g class="clouds"><path d="M-8 70H12q2-7 10-4 9-16 23-3 7-1 10 7h28m-66 5h20m4 0h10M205 94h32q5-9 15-7 15-21 29-5 10-5 18 7 7-1 12 5h27m-86 5h46m10 0h10M348 52h13q5-6 13-5 9-15 24-4 7-1 13 9h30m-35 5h19"/></g>
          <g class="birds"><path d="M248 50q6-2 10 4 4-6 10-4m7-9q4-1 7 3 2-4 7-3m-5 17q4-1 6 2 2-3 6-2"/></g>
        </svg>
        <div class="eu-sky-horizon-glow" id="eu-sky-horizon-glow"></div>
        <div class="eu-sky-celestial-clip" id="eu-sky-celestial-clip">
          <div class="eu-sky-sun-glow" id="eu-sky-sun-glow"></div>
          <div class="eu-sky-moon-glow" id="eu-sky-moon-glow"></div>
          <svg class="eu-sky-orb" id="eu-sky-sun" viewBox="-26 -26 52 52" fill="none">
            <g class="orb-detent">
              <circle class="orb-halo" r="21" fill="var(--sun-core, #efae3f)" opacity=".14"/>
              <g class="sun-rays" stroke="var(--sun-ray, #d18023)" stroke-width="1.35" stroke-linecap="round"><path d="M0-13v-3M0 13v3M13 0h3M-13 0h-3M9.2-9.2l2-2M-9.2 9.2l-2 2M9.2 9.2l2 2M-9.2-9.2l-2-2"/></g>
              <circle class="sun-core" r="9.6" fill="var(--sun-core, #efae3f)"/>
              <path class="sun-hi" d="M-7 0q0-6 6-7" stroke="var(--sun-highlight, #ffe9a5)" stroke-width="1.45" stroke-linecap="round"/>
            </g>
          </svg>
          <svg class="eu-sky-orb" id="eu-sky-moon" viewBox="-26 -26 52 52">
            <g class="orb-detent">
              <circle class="orb-halo" r="21" fill="currentColor" opacity=".12"/>
              <path d="M-1-11A11.1 11.1 0 1 0 10 5.4Q-3.5 4-1-11Z" fill="currentColor"/>
              <path d="M8-11Q8-7 12-7Q8-7 8-3Q8-7 4-7Q8-7 8-11Z" fill="#ffe8b4"/>
            </g>
          </svg>
        </div>
      </div>
      ${innerStripHtml}
      <div class="eu-sky-water-fx" aria-hidden="true">
        <div class="eu-sky-refl" id="eu-sky-sun-refl">
          <svg viewBox="0 0 112 12" preserveAspectRatio="none" fill="none" stroke="currentColor" stroke-width="1.15" stroke-linecap="round">
            <path d="M16 2.2h22M44 2.2h24M74 2.2h20M26 5.4h18M50 5.4h16M71 5.4h12M36 8.6h14M55 8.6h11M45 10.8h10"/>
          </svg>
        </div>
        <div class="eu-sky-refl" id="eu-sky-moon-refl">
          <svg viewBox="0 0 112 12" preserveAspectRatio="none" fill="none" stroke="#EED7A1" stroke-width="1.05" stroke-linecap="round">
            <path d="M30 2.6h16M52 2.6h18M76 2.6h10M38 6.0h12M56 6.0h14M46 9.2h12"/>
          </svg>
        </div>
      </div>
      <div class="eu-sky-whisper ${used ? "hidden" : ""}" id="eu-sky-whisper" aria-hidden="true">
        <svg viewBox="0 0 16 18"><path d="M8 2v14m-4-4 4 4 4-4M4 6l4-4 4 4" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.55" fill="none"/></svg>
        <span>${tip}</span>
      </div>
      <button type="button" id="eu-sky-switch" class="${used ? "used" : ""}" aria-label="${label}" aria-keyshortcuts="ArrowUp ArrowDown"></button>
    </div>`;
}
function cleanupSkyController() {
  if (skyCtrl && typeof skyCtrl.destroy === "function") skyCtrl.destroy();
  skyCtrl = null;
}
function initSkyController() {
  cleanupSkyController();
  const sceneEl = document.getElementById("eu-sky-scene");
  const strip = document.getElementById("daybar");
  const control = document.getElementById("eu-sky-switch");
  const sun = document.getElementById("eu-sky-sun");
  const sunRays = sun ? sun.querySelector(".sun-rays") : null;
  const moon = document.getElementById("eu-sky-moon");
  const sunGlow = document.getElementById("eu-sky-sun-glow");
  const moonGlow = document.getElementById("eu-sky-moon-glow");
  const horizonGlow = document.getElementById("eu-sky-horizon-glow");
  const sunRefl = document.getElementById("eu-sky-sun-refl");
  const moonRefl = document.getElementById("eu-sky-moon-refl");
  const whisper = document.getElementById("eu-sky-whisper");
  const whisperText = whisper ? whisper.querySelector("span") : null;
  if (!sceneEl || !strip || !control || !sun || !moon || !sunGlow || !moonGlow || !horizonGlow) return;

  const reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)");
  const isReduced = () => !!(reduce && reduce.matches);
  const rootEl = document.documentElement;
  const setVar = (n, v) => rootEl.style.setProperty("--" + n, v);

  const U_REST = 0.35;
  const FULL_DURATION = 1380;
  const DRAG_SPAN = 118;

  const state = {
    themeProgress: rootEl.dataset.theme === "dark" ? 1 : 0,
    orbitProgress: 0,
    transitionDirection: rootEl.dataset.theme === "dark" ? "nightToDay" : "dayToNight",
    activeCelestial: rootEl.dataset.theme === "dark" ? "moon" : "sun",
    isDragging: false,
    isAnimating: false
  };

  let dims = { w: 390, skyAbove: 48, skyArt: 68, horizonY: 108, yApex: 35, yBelow: 126 };
  let frame = 0;
  let momentumId = 0;
  let detentTimer = 0;
  let press = null;
  let suppressUntil = -1;
  let lastCrossedDark = state.themeProgress >= 0.5;
  let mouse = null;
  let blockClick = false;
  let used = store.get(SKY_USED_KEY, false);
  let customSetStartU = null;
  let pendingTargetDark = rootEl.dataset.theme === "dark";
  let currentSunU = U_REST;
  let currentMoonU = U_REST;
  let animMeta = null;
  let isDestroyed = false;

  function measureScene() {
    const w = sceneEl.clientWidth || 390;
    const skyEl = sceneEl.querySelector(".eu-sky-city svg");
    const skyArt = (skyEl && skyEl.clientHeight) || 68;
    const cs = getComputedStyle(sceneEl);
    const skyAbove = parseFloat(cs.getPropertyValue("--sky-above")) || 48;
    const horizonY = skyAbove + skyArt * (99 / 112);
    dims = { w, skyAbove, skyArt, horizonY, yApex: 35, yBelow: horizonY + 18 };
  }

  function orbitPoint(u) {
    const c = skyClamp(u);
    const ang = Math.PI * c;
    // Left (East, u=0) ~10% -> Rest (u=0.35) ~30.5% -> Apex (u=0.5) ~48.5% -> Right (West, u=1) ~90%
    const xNorm = 0.50 - 0.40 * Math.cos(ang) - 0.015 * Math.sin(ang);
    const x = xNorm * dims.w;
    const lift = Math.pow(Math.max(0, Math.sin(ang)), 0.85);
    const y = dims.yBelow - (dims.yBelow - dims.yApex) * lift;
    return { x, y, lift };
  }

  function easeOutCubic(t) {
    const c = 1 - skyClamp(t);
    return 1 - c * c * c;
  }

  function markUsed() {
    if (used) return;
    used = true;
    store.set(SKY_USED_KEY, true);
    control.classList.add("used");
  }

  function placeControlAt(pt) {
    const swX = Math.max(26, Math.min(dims.w - 26, pt.x));
    const swY = Math.max(26, Math.min(dims.horizonY - 20, pt.y));
    control.style.transform = `translate3d(${(swX - 26).toFixed(2)}px,${(swY - 26).toFixed(2)}px,0)`;
  }

  function positionAtRest(isDark) {
    clearSkyPreviewStyles();
    const restPt = isReduced() ? orbitPoint(U_REST) : orbitPoint(U_REST);
    currentSunU = U_REST;
    currentMoonU = U_REST;
    state.themeProgress = isDark ? 1 : 0;
    state.orbitProgress = 0;
    state.transitionDirection = isDark ? "nightToDay" : "dayToNight";
    state.activeCelestial = isDark ? "moon" : "sun";

    const tx = (restPt.x - 26).toFixed(2);
    const ty = (restPt.y - 26).toFixed(2);
    sun.style.transform = `translate3d(${tx}px,${ty}px,0)`;
    moon.style.transform = `translate3d(${tx}px,${ty}px,0)`;
    if (sunRays) sunRays.style.transform = "rotate(0deg)";
    sun.style.opacity = isDark ? "0" : "1";
    moon.style.opacity = isDark ? "1" : "0";

    const gtx = (restPt.x - 82).toFixed(2);
    const gty = (restPt.y - 82).toFixed(2);
    sunGlow.style.transform = `translate3d(${gtx}px,${gty}px,0) scale(1)`;
    sunGlow.style.opacity = isDark ? "0" : "0.34";
    sunGlow.style.setProperty("--sun-glow-inner", "rgba(255, 224, 154, 0.34)");
    sunGlow.style.setProperty("--sun-glow-mid", "rgba(246, 174, 96, 0.14)");

    moonGlow.style.transform = `translate3d(${gtx}px,${gty}px,0)`;
    moonGlow.style.opacity = isDark ? "0.46" : "0";
    horizonGlow.style.opacity = "0";

    if (sunRefl) sunRefl.style.opacity = "0";
    if (moonRefl) {
      moonRefl.style.transform = `translate3d(${(restPt.x - 56).toFixed(2)}px,0,0)`;
      moonRefl.style.opacity = isDark ? "0.34" : "0";
    }
    placeControlAt(restPt);
  }

  function renderSkyFrame(dir, q) {
    q = skyClamp(q);
    state.transitionDirection = dir;
    state.orbitProgress = q;

    const setStartU = customSetStartU != null ? customSetStartU : U_REST;
    let sunU, moonU, sunVis, moonVis, dark, themeMix;

    if (dir === "dayToNight") {
      themeMix = skyRamp(0.05, 0.95, q);
      state.themeProgress = themeMix;

      const sunSetT = skyRamp(0.0, 0.66, q);
      sunU = setStartU + (1 - setStartU) * sunSetT;
      const moonRiseT = easeOutCubic(skyClamp((q - 0.68) / 0.32));
      moonU = U_REST * moonRiseT;

      sunVis = q < 0.66 ? (1 - skyRamp(0.61, 0.66, q)) : 0;
      moonVis = q > 0.66 ? skyRamp(0.66, 0.72, q) : 0;
      state.activeCelestial = q < 0.67 ? "sun" : "moon";

      evalSkySpline(SKY_KNOTS_D2N, SKY_SPLINE_D2N, q, setVar);
      evalSkySpline(SKY_SURFACE_KNOTS_D2N, SKY_SURFACE_D2N, q, setVar);

      dark = q >= 0.55;
      rootEl.dataset.theme = dark ? "dark" : "light";
      setVar("ink", dark ? "#EEF1F4" : "#16283C");
      setVar("eu-sky-on", dark ? "#0B1520" : "#FFFFFF");

      const mid = 1 - skyClamp(Math.abs(q - 0.55) / 0.08);
      if (mid > 0) {
        for (let i = 0; i < SKY_CITIES.length; i++) {
          const k = SKY_CITIES[i];
          setVar(k, skyMix(rootEl.style.getPropertyValue("--" + k), dark ? "#FFFFFF" : "#000000", mid * 0.2));
        }
      }

      setVar("sky-stars-hi", skyRamp(0.50, 0.74, q).toFixed(3));
      setVar("sky-stars-lo", skyRamp(0.68, 0.92, q).toFixed(3));
      setVar("sky-stars-xs", skyRamp(0.76, 0.98, q).toFixed(3));
      setVar("sky-lights-a", skyRamp(0.46, 0.68, q).toFixed(3));
      setVar("sky-lights-b", skyRamp(0.54, 0.78, q).toFixed(3));
      setVar("sky-lights-c", skyRamp(0.64, 0.88, q).toFixed(3));
      setVar("sky-lights", skyRamp(0.48, 0.82, q).toFixed(3));
      setVar("sky-clouds", (0.27 * (1 - skyRamp(0.48, 0.82, q))).toFixed(3));
      setVar("sky-birds", (0.78 * (1 - skyRamp(0.14, 0.44, q))).toFixed(3));
      setVar("sky-dusk-water", (0.58 * Math.sin(Math.PI * skyRamp(0.20, 0.68, q))).toFixed(3));
      setVar("sky-water", (0.42 + 0.30 * themeMix).toFixed(3));

      const sunPt = isReduced() ? orbitPoint(U_REST) : orbitPoint(sunU);
      const moonPt = isReduced() ? orbitPoint(U_REST) : orbitPoint(moonU);

      const goldenPeak = Math.sin(Math.PI * skyRamp(0.14, 0.62, q));
      const sunGlowOp = (0.34 + 0.48 * goldenPeak) * (1 - skyRamp(0.54, 0.67, q));
      const sunGlowScale = 1 + 0.26 * goldenPeak;
      sunGlow.style.setProperty("--sun-glow-inner", q < 0.32 ? "rgba(255, 224, 154, 0.36)" : "rgba(255, 190, 108, 0.42)");
      sunGlow.style.setProperty("--sun-glow-mid", q < 0.32 ? "rgba(246, 174, 96, 0.14)" : "rgba(235, 118, 70, 0.18)");
      sunGlow.style.transform = `translate3d(${(sunPt.x - 82).toFixed(2)}px,${(sunPt.y - 82).toFixed(2)}px,0) scale(${sunGlowScale.toFixed(3)})`;
      sunGlow.style.opacity = sunGlowOp.toFixed(3);

      moonGlow.style.transform = `translate3d(${(moonPt.x - 82).toFixed(2)}px,${(moonPt.y - 82).toFixed(2)}px,0)`;
      moonGlow.style.opacity = (0.46 * skyRamp(0.68, 0.96, q)).toFixed(3);

      const afterglowOp = Math.sin(Math.PI * skyRamp(0.38, 0.74, q)) * 0.72;
      horizonGlow.style.setProperty("--sky-horizon-grad", "radial-gradient(ellipse at 50% 62%, rgba(248, 148, 86, 0.44) 0%, rgba(214, 100, 82, 0.18) 48%, transparent 74%)");
      horizonGlow.style.transform = `translate3d(${(0.86 * dims.w - 110).toFixed(2)}px,${(dims.horizonY - 68).toFixed(2)}px,0)`;
      horizonGlow.style.opacity = afterglowOp.toFixed(3);

      if (sunRefl) {
        const reflOp = Math.sin(Math.PI * skyRamp(0.18, 0.66, q)) * 0.86;
        sunRefl.style.color = skyMix("#F3B468", "#EA7D44", skyRamp(0.24, 0.56, q));
        sunRefl.style.transform = `translate3d(${(sunPt.x - 56).toFixed(2)}px,0,0)`;
        sunRefl.style.opacity = reflOp.toFixed(3);
      }
      if (moonRefl) {
        moonRefl.style.transform = `translate3d(${(moonPt.x - 56).toFixed(2)}px,0,0)`;
        moonRefl.style.opacity = (0.34 * skyRamp(0.72, 0.98, q)).toFixed(3);
      }

      if (sunRays) {
        sunRays.style.transform = `rotate(${(isReduced() ? 0 : (sunU - U_REST) * 28).toFixed(1)}deg)`;
      }
      sun.style.transform = `translate3d(${(sunPt.x - 26).toFixed(2)}px,${(sunPt.y - 26).toFixed(2)}px,0)`;
      moon.style.transform = `translate3d(${(moonPt.x - 26).toFixed(2)}px,${(moonPt.y - 26).toFixed(2)}px,0)`;
      sun.style.opacity = sunVis.toFixed(3);
      moon.style.opacity = moonVis.toFixed(3);
      placeControlAt(state.activeCelestial === "sun" ? sunPt : moonPt);
    } else {
      // nightToDay: Moon STILL moves right to set in the West; Sun rises in the East (left)!
      themeMix = 1 - skyRamp(0.05, 0.95, q);
      state.themeProgress = themeMix;

      const moonSetT = skyRamp(0.0, 0.48, q);
      moonU = setStartU + (1 - setStartU) * moonSetT;
      const sunRiseT = easeOutCubic(skyClamp((q - 0.54) / 0.46));
      sunU = U_REST * sunRiseT;

      moonVis = q < 0.49 ? (1 - skyRamp(0.44, 0.49, q)) : 0;
      sunVis = q > 0.53 ? skyRamp(0.53, 0.59, q) : 0;
      state.activeCelestial = q < 0.52 ? "moon" : "sun";

      evalSkySpline(SKY_KNOTS_N2D, SKY_SPLINE_N2D, q, setVar);
      evalSkySpline(SKY_SURFACE_KNOTS_N2D, SKY_SURFACE_N2D, q, setVar);

      dark = q < 0.49;
      rootEl.dataset.theme = dark ? "dark" : "light";
      setVar("ink", dark ? "#EEF1F4" : "#16283C");
      setVar("eu-sky-on", dark ? "#0B1520" : "#FFFFFF");

      const mid = 1 - skyClamp(Math.abs(q - 0.49) / 0.08);
      if (mid > 0) {
        for (let i = 0; i < SKY_CITIES.length; i++) {
          const k = SKY_CITIES[i];
          setVar(k, skyMix(rootEl.style.getPropertyValue("--" + k), dark ? "#FFFFFF" : "#000000", mid * 0.2));
        }
      }

      setVar("sky-stars-xs", (1 - skyRamp(0.06, 0.30, q)).toFixed(3));
      setVar("sky-stars-lo", (1 - skyRamp(0.12, 0.40, q)).toFixed(3));
      setVar("sky-stars-hi", (1 - skyRamp(0.22, 0.50, q)).toFixed(3));
      setVar("sky-lights-c", (1 - skyRamp(0.36, 0.58, q)).toFixed(3));
      setVar("sky-lights-b", (1 - skyRamp(0.44, 0.66, q)).toFixed(3));
      setVar("sky-lights-a", (1 - skyRamp(0.50, 0.74, q)).toFixed(3));
      setVar("sky-lights", (1 - skyRamp(0.40, 0.70, q)).toFixed(3));
      setVar("sky-clouds", (0.27 * skyRamp(0.56, 0.92, q)).toFixed(3));
      setVar("sky-birds", (0.78 * skyRamp(0.70, 0.96, q)).toFixed(3));
      setVar("sky-dusk-water", (0.42 * Math.sin(Math.PI * skyRamp(0.46, 0.88, q))).toFixed(3));
      setVar("sky-water", (0.42 + 0.30 * themeMix).toFixed(3));

      const sunPt = isReduced() ? orbitPoint(U_REST) : orbitPoint(sunU);
      const moonPt = isReduced() ? orbitPoint(U_REST) : orbitPoint(moonU);

      moonGlow.style.transform = `translate3d(${(moonPt.x - 82).toFixed(2)}px,${(moonPt.y - 82).toFixed(2)}px,0)`;
      moonGlow.style.opacity = (0.46 * (1 - skyRamp(0.20, 0.47, q))).toFixed(3);

      const dawnGlowPeak = Math.sin(Math.PI * skyRamp(0.54, 0.92, q));
      const sunGlowOp = skyRamp(0.54, 0.68, q) * (0.34 + 0.32 * dawnGlowPeak);
      const sunGlowScale = 1 + 0.18 * dawnGlowPeak;
      sunGlow.style.setProperty("--sun-glow-inner", "rgba(255, 224, 186, 0.36)");
      sunGlow.style.setProperty("--sun-glow-mid", "rgba(246, 186, 152, 0.14)");
      sunGlow.style.transform = `translate3d(${(sunPt.x - 82).toFixed(2)}px,${(sunPt.y - 82).toFixed(2)}px,0) scale(${sunGlowScale.toFixed(3)})`;
      sunGlow.style.opacity = sunGlowOp.toFixed(3);

      const eastDawnOp = Math.sin(Math.PI * skyRamp(0.32, 0.82, q)) * 0.68;
      horizonGlow.style.setProperty("--sky-horizon-grad", "radial-gradient(ellipse at 50% 62%, rgba(255, 206, 184, 0.44) 0%, rgba(244, 198, 206, 0.18) 48%, transparent 74%)");
      horizonGlow.style.transform = `translate3d(${(0.14 * dims.w - 110).toFixed(2)}px,${(dims.horizonY - 68).toFixed(2)}px,0)`;
      horizonGlow.style.opacity = eastDawnOp.toFixed(3);

      if (moonRefl) {
        moonRefl.style.transform = `translate3d(${(moonPt.x - 56).toFixed(2)}px,0,0)`;
        moonRefl.style.opacity = (0.34 * (1 - skyRamp(0.16, 0.45, q))).toFixed(3);
      }
      if (sunRefl) {
        const reflOp = Math.sin(Math.PI * skyRamp(0.55, 0.92, q)) * 0.66;
        sunRefl.style.color = skyMix("#F3BDA0", "#F4D098", skyRamp(0.62, 0.90, q));
        sunRefl.style.transform = `translate3d(${(sunPt.x - 56).toFixed(2)}px,0,0)`;
        sunRefl.style.opacity = reflOp.toFixed(3);
      }

      if (sunRays) {
        sunRays.style.transform = `rotate(${(isReduced() ? 0 : (sunU - U_REST) * 24).toFixed(1)}deg)`;
      }
      sun.style.transform = `translate3d(${(sunPt.x - 26).toFixed(2)}px,${(sunPt.y - 26).toFixed(2)}px,0)`;
      moon.style.transform = `translate3d(${(moonPt.x - 26).toFixed(2)}px,${(moonPt.y - 26).toFixed(2)}px,0)`;
      sun.style.opacity = sunVis.toFixed(3);
      moon.style.opacity = moonVis.toFixed(3);
      placeControlAt(state.activeCelestial === "sun" ? sunPt : moonPt);
    }

    currentSunU = sunU;
    currentMoonU = moonU;
    lastCrossedDark = state.themeProgress >= 0.5;
  }

  function updateHud(dir, q) {
    if (!whisperText) return;
    if (dir === "dayToNight") {
      if (q < 0.24) whisperText.textContent = "冬日午後 · 放開維持白天";
      else if (q < 0.52) whisperText.textContent = "黃金時刻 · 放開進入夜晚";
      else if (q < 0.72) whisperText.textContent = "藍調暮色 · 放開進入夜晚";
      else whisperText.textContent = "月昇星夜 · 放開進入黑夜";
    } else {
      if (q < 0.30) whisperText.textContent = "靜夜月沉 · 放開維持黑夜";
      else if (q < 0.54) whisperText.textContent = "東方晨曦 · 放開切換白天";
      else if (q < 0.80) whisperText.textContent = "旭日初昇 · 放開切換白天";
      else whisperText.textContent = "冬日晨光 · 放開切換白天";
    }
  }

  function syncFromState() {
    if (isDestroyed || press || frame) return;
    measureScene();
    const isDark = rootEl.dataset.theme === "dark";
    pendingTargetDark = isDark;
    customSetStartU = null;
    lastCrossedDark = isDark;
    positionAtRest(isDark);
    control.setAttribute("aria-label", isDark ? "目前為深色，切換到淺色模式" : "目前為淺色，切換到深色模式");
    control.classList.toggle("used", used);
    if (whisper && whisperText) {
      whisperText.textContent = `輕點${isDark ? "月亮" : "太陽"} · 上下拖曳`;
      whisper.classList.toggle("hidden", used);
    }
  }

  function stopTween() {
    cancelAnimationFrame(frame);
    frame = 0;
    state.isAnimating = false;
    animMeta = null;
  }

  function stopMomentum() {
    if (momentumId) { cancelAnimationFrame(momentumId); momentumId = 0; }
    strip.classList.remove("grab");
  }

  function launchMomentum(vx) {
    stopMomentum();
    if (isReduced() || Math.abs(vx) < 0.08) { strip.classList.remove("grab"); return; }
    strip.classList.add("grab");
    let v = vx, last = performance.now();
    const stepGlide = now => {
      const dt = Math.min(32, now - last);
      last = now;
      const prev = strip.scrollLeft;
      strip.scrollLeft = prev - v * dt;
      v *= Math.pow(0.92, dt / 16);
      if (Math.abs(v) > 0.025 && Math.abs(strip.scrollLeft - prev) > 0.1) {
        momentumId = requestAnimationFrame(stepGlide);
      } else {
        momentumId = 0;
        strip.classList.remove("grab");
      }
    };
    momentumId = requestAnimationFrame(stepGlide);
  }

  function finishCommitted(targetDark) {
    customSetStartU = null;
    pendingTargetDark = targetDark;
    commitTheme(targetDark ? "dark" : "light", { silent: true });
    positionAtRest(targetDark);
  }

  function animateOrbit(dir, fromQ, toQ, duration, targetDark, useLinearBlend) {
    stopTween();
    pendingTargetDark = targetDark;
    measureScene();
    const dur = isReduced() ? 0 : Math.max(0, Math.round(duration));
    if (dur === 0) {
      renderSkyFrame(dir, toQ);
      finishCommitted(targetDark);
      return;
    }
    state.isAnimating = true;
    animMeta = { dir, fromQ, toQ, targetDark };
    const when = performance.now();
    const run = now => {
      const t = skyClamp((now - when) / dur);
      const sine = 0.5 - 0.5 * Math.cos(Math.PI * t);
      const eased = useLinearBlend ? (0.28 * t + 0.72 * sine) : sine;
      const q = fromQ + (toQ - fromQ) * eased;
      renderSkyFrame(dir, q);
      if (t < 1) {
        frame = requestAnimationFrame(run);
      } else {
        frame = 0;
        state.isAnimating = false;
        animMeta = null;
        finishCommitted(targetDark);
      }
    };
    frame = requestAnimationFrame(run);
  }

  function requestThemeToggle(targetDark) {
    const desiredDir = targetDark ? "dayToNight" : "nightToDay";
    pendingTargetDark = targetDark;

    if (!state.isAnimating && !state.isDragging) {
      const curDark = rootEl.dataset.theme === "dark";
      if (targetDark === curDark) return;
      customSetStartU = null;
      animateOrbit(desiredDir, 0, 1, FULL_DURATION, targetDark, true);
      return;
    }

    if (state.isAnimating) {
      const curDir = state.transitionDirection;
      const curQ = state.orbitProgress;
      if (curDir === desiredDir) {
        // Already moving in desiredDir (either advancing to 1 or reverting toward 0): ensure we complete forward
        if (animMeta && animMeta.toQ === 1) return;
        const rem = Math.max(360, Math.round(FULL_DURATION * (1 - curQ)));
        animateOrbit(desiredDir, curQ, 1, rem, targetDark, false);
        return;
      }

      // Opposing toggle requested mid-flight: preserve physical east-to-west motion
      if ((curDir === "dayToNight" && curQ < 0.62) || (curDir === "nightToDay" && curQ < 0.48)) {
        // Outgoing orb has not been replaced yet -> smoothly glide back to rest in same direction
        const revertDur = Math.max(340, Math.round(740 * curQ));
        animateOrbit(curDir, curQ, 0, revertDur, targetDark, false);
      } else {
        // New orb already emerged from East -> continue that emerging orb RIGHTWARD across the sky!
        const emergingU = curDir === "dayToNight" ? currentMoonU : currentSunU;
        customSetStartU = Math.max(0.05, Math.min(U_REST, emergingU));
        animateOrbit(desiredDir, 0, 1, FULL_DURATION, targetDark, true);
      }
    }
  }

  function onPtrDown(e) {
    if (!e.isPrimary || e.button !== 0 || press) return;
    stopMomentum();
    suppressUntil = -1;
    measureScene();
    const curDark = state.themeProgress >= 0.5;
    lastCrossedDark = curDark;
    press = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      startDark: curDark,
      offset: strip.scrollLeft,
      axis: null,
      dragDir: null,
      baseQ: 0,
      hist: [{ x: e.clientX, t: performance.now() }]
    };
    try { control.setPointerCapture(e.pointerId); } catch (_) {}
  }

  function onPtrMove(e) {
    if (!press || press.id !== e.pointerId) return;
    const dx = e.clientX - press.x, dy = e.clientY - press.y;
    if (!press.axis) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 6) return;
      press.axis = Math.abs(dx) > Math.abs(dy) ? "x" : "y";
      if (press.axis === "x") {
        strip.classList.add("grab");
      } else {
        if (state.isAnimating) {
          press.dragDir = state.transitionDirection;
          press.baseQ = state.orbitProgress;
          press.startDark = press.dragDir === "dayToNight" ? false : true;
          stopTween();
        } else {
          press.dragDir = press.startDark ? "nightToDay" : "dayToNight";
          press.baseQ = 0;
          customSetStartU = null;
        }
        state.isDragging = true;
        sceneEl.classList.add("dragging");
        if (whisper) whisper.classList.remove("hidden");
      }
    }

    if (press.axis === "x") {
      const now = performance.now();
      strip.scrollLeft = press.offset - dx;
      press.hist.push({ x: e.clientX, t: now });
      if (press.hist.length > 5) press.hist.shift();
      return;
    }

    // Recompute drag progress; downward drag advances day->night, upward drag advances night->day
    const deltaQ = press.dragDir === "dayToNight" ? (dy / DRAG_SPAN) : (-dy / DRAG_SPAN);
    const q = skyClamp(press.baseQ + deltaQ);
    const prevCross = lastCrossedDark;
    renderSkyFrame(press.dragDir, q);
    updateHud(press.dragDir, q);

    const nowDark = state.themeProgress >= 0.5;
    if (nowDark !== prevCross) {
      lastCrossedDark = nowDark;
      if (!isReduced()) {
        sceneEl.classList.remove("detent");
        void sceneEl.offsetWidth;
        sceneEl.classList.add("detent");
        clearTimeout(detentTimer);
        detentTimer = setTimeout(() => sceneEl.classList.remove("detent"), 240);
      }
      if (navigator.vibrate) { try { navigator.vibrate(8); } catch (_) {} }
    }
  }

  function onPtrEnd(e, cancelled) {
    if (!press || press.id !== e.pointerId) return;
    if (!cancelled) onPtrMove(e);
    const p = press;
    press = null;
    state.isDragging = false;
    sceneEl.classList.remove("dragging");
    try { if (control.hasPointerCapture(e.pointerId)) control.releasePointerCapture(e.pointerId); } catch (_) {}
    suppressUntil = performance.now() + 600;

    if (p.axis === "x") {
      let vx = 0;
      if (!cancelled && p.hist.length >= 2) {
        const a = p.hist[0], b = p.hist[p.hist.length - 1], dt = b.t - a.t;
        if (dt > 0 && dt < 160) vx = (b.x - a.x) / dt;
      }
      launchMomentum(vx);
      return;
    }

    strip.classList.remove("grab");
    if (cancelled) {
      if (p.axis === "y" && p.dragDir) {
        const curQ = state.orbitProgress;
        animateOrbit(p.dragDir, curQ, 0, Math.max(280, Math.round(680 * curQ)), p.startDark, false);
      }
      return;
    }

    markUsed();
    if (!p.axis) {
      const nextDark = state.isAnimating ? !pendingTargetDark : (rootEl.dataset.theme !== "dark");
      requestThemeToggle(nextDark);
      return;
    }

    const dir = p.dragDir;
    const curQ = state.orbitProgress;
    const thresholdReached = curQ >= 0.50;
    const goalDark = dir === "dayToNight" ? thresholdReached : !thresholdReached;
    if (thresholdReached) {
      const remDur = Math.max(380, Math.round(FULL_DURATION * (1 - curQ)));
      animateOrbit(dir, curQ, 1, remDur, goalDark, false);
    } else {
      const revDur = Math.max(300, Math.round(680 * curQ));
      animateOrbit(dir, curQ, 0, revDur, goalDark, false);
    }
  }

  const onUp = e => onPtrEnd(e, false);
  const onCancel = e => onPtrEnd(e, true);
  const onClick = e => {
    if (!press && (e.detail === 0 || performance.now() > suppressUntil)) {
      markUsed();
      const nextDark = state.isAnimating ? !pendingTargetDark : (rootEl.dataset.theme !== "dark");
      requestThemeToggle(nextDark);
    }
  };
  const onKeyDown = e => {
    if (!press && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
      e.preventDefault();
      markUsed();
      requestThemeToggle(e.key === "ArrowDown");
    }
  };
  const onStripDown = e => {
    stopMomentum();
    if (e.pointerType !== "mouse" || e.button !== 0) return;
    blockClick = false;
    mouse = { x: e.clientX, y: e.clientY, offset: strip.scrollLeft, id: e.pointerId, held: false, hist: [{ x: e.clientX, t: performance.now() }] };
  };
  const onWinMove = e => {
    if (!mouse || mouse.id !== e.pointerId) return;
    const dx = e.clientX - mouse.x;
    if (!mouse.held && Math.abs(dx) > 5 && Math.abs(dx) > Math.abs(e.clientY - mouse.y)) {
      mouse.held = true;
      try { strip.setPointerCapture(e.pointerId); } catch (_) {}
      strip.classList.add("grab");
    }
    if (mouse.held) {
      strip.scrollLeft = mouse.offset - dx;
      mouse.hist.push({ x: e.clientX, t: performance.now() });
      if (mouse.hist.length > 5) mouse.hist.shift();
    }
  };
  const onWinUp = e => {
    if (!mouse || e.pointerId !== mouse.id) return;
    const m = mouse; mouse = null;
    blockClick = m.held;
    if (blockClick) setTimeout(() => { blockClick = false; }, 250);
    let vx = 0;
    if (m.held && m.hist.length >= 2) {
      const a = m.hist[0], b = m.hist[m.hist.length - 1], dt = b.t - a.t;
      if (dt > 0 && dt < 160) vx = (b.x - a.x) / dt;
    }
    launchMomentum(vx);
  };
  const onStripClick = e => {
    if (blockClick && e.detail > 0) { e.preventDefault(); e.stopPropagation(); blockClick = false; }
  };

  let ro = null;
  const onSceneResize = () => {
    measureScene();
    if (!press && !frame) positionAtRest(rootEl.dataset.theme === "dark");
  };
  if (typeof ResizeObserver === "function") {
    ro = new ResizeObserver(onSceneResize);
    ro.observe(sceneEl);
  } else {
    window.addEventListener("resize", onSceneResize, { passive: true });
  }

  control.addEventListener("pointerdown", onPtrDown);
  control.addEventListener("pointermove", onPtrMove);
  control.addEventListener("pointerup", onUp);
  control.addEventListener("pointercancel", onCancel);
  control.addEventListener("lostpointercapture", onCancel);
  control.addEventListener("click", onClick);
  control.addEventListener("keydown", onKeyDown);
  strip.addEventListener("pointerdown", onStripDown);
  strip.addEventListener("click", onStripClick, true);
  window.addEventListener("pointermove", onWinMove);
  window.addEventListener("pointerup", onWinUp);
  window.addEventListener("pointercancel", onWinUp);

  syncFromState();
  skyCtrl = {
    syncFromState,
    getState: () => ({ ...state, pendingTargetDark, sunU: currentSunU, moonU: currentMoonU }),
    destroy() {
      isDestroyed = true;
      const wasAnimating = state.isAnimating;
      const goalDark = pendingTargetDark;
      stopTween();
      stopMomentum();
      clearTimeout(detentTimer);
      press = null;
      mouse = null;
      state.isDragging = false;
      sceneEl.classList.remove("dragging", "detent");
      if (ro) ro.disconnect();
      else window.removeEventListener("resize", onSceneResize);
      control.removeEventListener("pointerdown", onPtrDown);
      control.removeEventListener("pointermove", onPtrMove);
      control.removeEventListener("pointerup", onUp);
      control.removeEventListener("pointercancel", onCancel);
      control.removeEventListener("lostpointercapture", onCancel);
      control.removeEventListener("click", onClick);
      control.removeEventListener("keydown", onKeyDown);
      strip.removeEventListener("pointerdown", onStripDown);
      strip.removeEventListener("click", onStripClick, true);
      window.removeEventListener("pointermove", onWinMove);
      window.removeEventListener("pointerup", onWinUp);
      window.removeEventListener("pointercancel", onWinUp);
      clearSkyPreviewStyles();
      if (wasAnimating) commitTheme(goalDark ? "dark" : "light", { silent: true });
    }
  };
}

function renderPlan() {
  cleanupSkyController();
  clearSkyPreviewStyles();
  const daysList = activeDays();
  const curIdx = activeSelIdx();
  const todayDate = tripNow().date;

  let pos = 0;
  let activeAccent = "var(--sky-lon)";
  let jumpOptions = "";
  const skyTrackHtml = SKYLINE_GROUPS.map(([k, name, n, color]) => {
    const first = pos;
    const endIdx = pos + n - 1;
    pos += n;
    const isGroupActive = curIdx >= first && curIdx <= endIdx;
    if (isGroupActive) activeAccent = color;
    jumpOptions += `<option value="${first}" ${isGroupActive ? "selected" : ""}>${esc(name)}　D${first + 1}${n > 1 ? " – D" + pos : ""}</option>`;
    const dayBtns = Array.from({ length: n }, (_, j) => {
      const idx = first + j;
      const d = daysList[idx];
      if (!d) return "";
      const isToday = d.date === todayDate;
      return `<button type="button" class="eu-sky-day daypill ${idx === curIdx ? "sel" : ""} ${isToday ? "today-ring" : ""}" aria-pressed="${idx === curIdx}" onclick="selectActiveDay(${idx})">
        <div><b>${esc(d.label)}</b><small>${esc(d.week.replace("週", ""))}</small><time>${d.date.slice(5).replace("-", "/")}</time></div>
      </button>`;
    }).join("");
    const art = typeof window.skylinePanorama === "function" ? window.skylinePanorama(k, n) : "";
    return `<div class="eu-sky-part ${n === 1 ? "one" : ""} ${isGroupActive ? "active" : ""}" style="--n:${n};--c:${color}">
      <button type="button" class="eu-sky-city" onclick="selectActiveDay(${first})" aria-label="${esc(name)} D${first + 1}">
        ${art}
        <span>${esc(name)}</span>
      </button>
      <div class="eu-sky-days">${dayBtns}</div>
    </div>`;
  }).join("");

  const day = typeof getEffectiveDay === "function" ? getEffectiveDay(daysList[curIdx]) : daysList[curIdx];
  const isCe = isCeDay(day);
  const hotel = hotelOrDraftForDay(day);
  const st = dayStatuses(day);
  const events = day.events.map((ev, i) => {
    const s = st[i];
    const stateTag = s === "now"
      ? `<span class="eu-ev-state now">進行中</span>`
      : s === "next"
        ? `<span class="eu-ev-state next">下一站</span>`
        : s === "done"
          ? `<span class="eu-ev-state done">完成</span>`
          : "";
    const isMartEvent = /超市|採買.*(食材|水|晚餐|熱食)|橄欖油|BILLA|Aldi|EUROSPAR|Interspar|Albert/.test(ev.title + " " + ev.desc);
    const evMarts = (isMartEvent && hotel && hotel.supermarkets) ? hotelMartsHTML(hotel, true) : "";
    const photoCnt = ev.refPhotos ? ev.refPhotos.length : (ev.img ? 1 : 0);
    const hints = [];
    if (photoCnt > 1) hints.push(photoCnt + " 張機位圖");
    else if (photoCnt === 1) hints.push("含照片");
    if (evMarts) hints.push("含超市");
    const openDetail = (s === "now" || s === "next" || planExpandAll || (window._flexKeepOpenKey && ev._flexKey === window._flexKeepOpenKey)) ? "open" : "";
    const isLocked = (typeof isFlexEventLocked === "function" && isFlexEventLocked(day.label, ev));
    const fk = ev._flexKey || ("o-" + i);
    const moveBtns = isLocked ? "" : `
      <button type="button" class="fx-alt-btn" ${i === 0 ? "disabled" : ""} onclick="flexMoveStop('${esc(day.label)}','${esc(fk)}',-1)">上移</button>
      <button type="button" class="fx-alt-btn" ${i === day.events.length - 1 ? "disabled" : ""} onclick="flexMoveStop('${esc(day.label)}','${esc(fk)}',1)">下移</button>`;
    const stopAction = isLocked
      ? `<span class="fx-lock-tag">固定訂票／交通（已鎖定）</span>`
      : (ev._added
        ? `<button type="button" class="fx-alt-btn danger" onclick="flexRemoveAdded('${esc(day.label)}','${esc(fk)}')">移除這站</button>`
        : (ev._replaced
          ? `<button type="button" class="fx-alt-btn" onclick="flexRestoreStop('${esc(day.label)}',${ev._origIdx})">恢復這站</button>`
          : `<button type="button" class="fx-alt-btn" onclick="openReplace('${esc(day.label)}', ${ev._origIdx != null ? ev._origIdx : i})">替換或略過</button>`));

    const localRaw = String(ev.nameLocal || "").trim();
    const enRaw = String(ev.nameEn || "").trim();
    const fallbackQ = String(ev.mapq || "").trim();
    const showLocal = localRaw || enRaw || fallbackQ;
    const showEn = (localRaw && enRaw && localRaw.toLowerCase() !== enRaw.toLowerCase()) ? enRaw : "";
    const bilingualHtml = showLocal
      ? `<span class="eu-ev-local-primary">${esc(showLocal)}</span>${showEn ? `<span class="eu-ev-local-sep"> · </span><span class="eu-ev-local-en">${esc(showEn)}</span>` : ""}`
      : "";
    const copyVal = [localRaw || enRaw, ev.localAddr || ""].filter(Boolean).join(", ") || fallbackQ;

    return `
      <article class="ev eu-ev status-${s || "todo"}" id="ev-card-${i}" data-flex-key="${esc(fk)}">
        <div class="eu-ev-rail">
          <span class="eu-ev-time">${esc(ev.time.replace("–", "\n"))}</span>
          ${stateTag}
          <span class="eu-ev-dot" aria-hidden="true"></span>
        </div>
        <div class="eu-ev-card">
          <div class="eu-ev-head">
            <span class="eu-step">${i + 1}</span>
            <div class="eu-ev-title-wrap">
              <h3 class="eu-ev-title">${esc(ev.title)}</h3>
              ${bilingualHtml ? `<div class="eu-ev-local-row">
                <button type="button" class="eu-ev-local" onclick="openShowCardFromEvent(${i})" aria-label="放大外文地名給對方看"><span class="eu-ev-local-txt">${bilingualHtml}</span><span class="eu-ev-local-cue">給對方看</span></button>
                <button type="button" class="eu-ev-speak" onclick="speakEventName(${i})" aria-label="朗讀外文地名發音">發音</button>
              </div>` : ""}
            </div>
            ${ev.mapq ? `<a class="eu-nav-btn" target="_blank" rel="noopener" href="${mapUrl(ev.mapq)}" aria-label="導航至${esc(ev.title)}">導航 ↗</a>` : ""}
          </div>
          ${ev.warn ? `<div class="eu-ev-warn ${warnKind(ev.warn)}">${esc(ev.warn)}</div>` : ""}
          <details class="event-detail eu-ev-detail" ${openDetail}>
            <summary><span class="ed-when-closed">展開筆記${hints.length ? " · " + esc(hints.join(" · ")) : ""}</span><span class="ed-when-open">收合筆記</span><span class="ed-caret">▾</span></summary>
            <div class="ev-desc">${esc(ev.desc)}</div>
            ${ev.cost ? `<div class="eu-ev-cost">${esc(ev.cost)}</div>` : ""}
            ${ev.refPhotos && ev.refPhotos.length ? `
              <div class="ev-ref-gallery">
                <div class="ev-ref-head"><span>${esc(ev.refTitle || "實拍機位參考")}（共 ${ev.refPhotos.length} 張 · 左右滑動點圖放大）</span>${ev.refUrl ? `<a class="ev-ref-nav" style="margin-left:auto;flex-shrink:0" target="_blank" rel="noopener" href="${esc(ev.refUrl)}">${esc(ev.refUrlLabel || "官方頁面 ↗")}</a>` : ""}</div>
                <div class="ev-ref-grid" style="display:flex;flex-wrap:nowrap;overflow-x:auto;scroll-snap-type:x mandatory;gap:10px;padding-bottom:6px;-webkit-overflow-scrolling:touch">
                  ${ev.refPhotos.map(rp => `
                    <div class="ev-ref-item" style="flex:0 0 210px;min-width:210px;max-width:210px;scroll-snap-align:start">
                      <div>
                        <img loading="lazy" decoding="async" src="assets/img/${esc(rp.img)}" alt="${esc(rp.cap)}" data-zoom-src="assets/img/${esc(rp.img)}" data-zoom-cap="${esc(rp.cap)}" data-zoom-mapq="${esc(rp.mapq || "")}">
                        <div class="ev-ref-cap" style="display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden">${esc(rp.cap)}</div>
                      </div>
                      ${rp.mapq ? `<a class="ev-ref-nav" target="_blank" rel="noopener" href="${mapUrl(rp.mapq)}">機位導航 ↗</a>` : ""}
                    </div>
                  `).join("")}
                </div>
              </div>
            ` : (ev.img ? `<div class="ev-spotwrap"><img loading="lazy" decoding="async" class="ev-spotimg" src="assets/img/${esc(ev.img)}" alt="${esc(ev.imgCap || ev.title)}" data-zoom-src="assets/img/${esc(ev.img)}" data-zoom-cap="${esc(ev.imgCap || ev.title)}">${ev.imgCap ? `<div class="ev-spotcap">${esc(ev.imgCap)}</div>` : ""}</div>` : "")}
            ${ev.research && ((ev.research.routes && ev.research.routes.length) || (ev.research.tips && ev.research.tips.length) || (ev.research.alerts && ev.research.alerts.length)) ? `
              <div style="margin-top:8px;display:flex;flex-direction:column;gap:6px">
                ${ev.research.routes && ev.research.routes.length ? `
                  <details style="background:var(--paper);border:1px solid var(--line);border-radius:10px;padding:7px 10px">
                    <summary style="cursor:pointer;font-size:13px;font-weight:700;color:var(--ink)">📍 入口與走法</summary>
                    <div style="margin-top:6px;font-size:13px;line-height:1.55;color:var(--ink-soft)">${ev.research.routes.map(r => `<div style="margin-bottom:4px">${esc(r)}</div>`).join("")}</div>
                  </details>` : ""}
                ${ev.research.tips && ev.research.tips.length ? `
                  <details style="background:var(--paper);border:1px solid var(--line);border-radius:10px;padding:7px 10px">
                    <summary style="cursor:pointer;font-size:13px;font-weight:700;color:var(--ink)">📷 拍攝技巧</summary>
                    <div style="margin-top:6px;font-size:13px;line-height:1.55;color:var(--ink-soft)">${ev.research.tips.map(t => {
                      const bits = [t.stars, t.time, t.zoom].filter(Boolean).map(esc).join(" · ");
                      return `<div style="margin-bottom:4px">${t.name ? `<b style="color:var(--ink)">${esc(t.name)}：</b>` : ""}${bits}</div>`;
                    }).join("")}</div>
                  </details>` : ""}
                ${ev.research.alerts && ev.research.alerts.length ? `
                  <details style="background:var(--paper);border:1px solid var(--line);border-radius:10px;padding:7px 10px">
                    <summary style="cursor:pointer;font-size:13px;font-weight:700;color:var(--red)">⚠️ 實查提醒</summary>
                    <div style="margin-top:6px;font-size:13px;line-height:1.55;color:var(--ink-soft)">${ev.research.alerts.map(a => `<div style="margin-bottom:4px">${esc(a)}</div>`).join("")}</div>
                  </details>` : ""}
              </div>` : ""}
            ${evMarts}
            <div class="fx-ev-foot">
              ${copyVal ? `<button type="button" class="copy-place" data-place="${esc(copyVal)}">複製外文地名</button>` : "<span></span>"}
              <div class="fx-foot-acts">${moveBtns}${stopAction}</div>
            </div>
          </details>
        </div>
      </article>`;
  }).join("");

  const nightHotel = isCe ? null : hotelForNight(day.date);
  const stayHtml = isCe ? ceStayDraftHTML(day) : (nightHotel ? hotelBlockHTML(nightHotel, { flat: true }) : "");

  $("#page-plan").innerHTML = `
    <div class="eu-plan-head eu-sky-head" style="--sky-accent:${activeAccent}">
      <div class="eu-sky-title">
        <h1>行程表</h1>
        <span class="eu-plan-meta">01.30 — 03.04 · 34 天</span>
      </div>
      <label class="eu-city-jump">切換城市 ⌄<select id="sky-jump" aria-label="切換城市" onchange="jumpSkylineCity(this)">${jumpOptions}</select></label>
    </div>
    ${buildSkySceneHTML(`<div class="daybar eu-sky-strip" id="daybar" style="--sky-accent:${activeAccent}"><div class="eu-sky-track">${skyTrackHtml}</div></div>`, document.documentElement.dataset.theme === "dark")}
    <div class="eu-day-card">
      <div class="eu-day-text">
        <div class="eu-day-meta">
          <span class="eu-city-dot ${day.cityClass}" aria-hidden="true"></span>
          <span class="eu-city-name ${day.cityClass}">${esc(cleanUiText(day.city))}</span>
          <span class="eu-day-date">${esc(day.date.slice(5).replace("-", "/"))}（${esc(day.week)}）</span>
        </div>
        <h2>${esc(day.title)}</h2>
      </div>
      ${day.img ? `<img class="eu-day-thumb" src="assets/img/${esc(day.img)}" alt="${esc(cleanUiText(day.city))}風景" data-zoom-src="assets/img/${esc(day.img)}" data-zoom-cap="${esc(day.label + " " + cleanUiText(day.city) + "｜" + day.title)}">` : ""}
    </div>
    <div class="eu-tl-head">
      <b>共 ${day.events.length} 站</b>
      <button type="button" class="eu-expand-btn" id="plan-expand-btn" onclick="togglePlanExpandAll()">${planExpandAll ? "收合全部細節" : "展開全部細節"}</button>
    </div>
    ${typeof flexDayBannerHTML === "function" ? flexDayBannerHTML(day) : ""}
    <div class="timeline eu-timeline">${events}</div>
    ${stayHtml ? `<div id="plan-stay">${stayHtml}</div>` : ""}
    <div class="eu-swipe-hint">左右滑動可切換前一天／後一天</div>
    <div class="toolmenu" id="toolmenu">
      <div class="tm-options" id="tm-options" role="menu" aria-label="旅途小幫手" hidden>
        <button type="button" class="tm-opt" role="menuitem" onclick="toolPick('todo')">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8.5 12.5 11 15l4.5-5"/></svg>
          <span>今日提醒與待辦</span>
        </button>
        <button type="button" class="tm-opt" role="menuitem" onclick="toolPick('lottery')">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 8 9 6 9-6"/></svg>
          <span>雨天／空檔抽籤</span>
        </button>
        <button type="button" class="tm-opt" role="menuitem" onclick="toolPick('swap')">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 3l4 4-4 4"/><path d="M20 7H4"/><path d="M8 21l-4-4 4-4"/><path d="M4 17h16"/></svg>
          <span>跨日行程交換</span>
        </button>
        <button type="button" class="tm-opt" role="menuitem" onclick="toolPick('map')">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="3 6 9 4 15 6 21 4 21 18 15 20 9 18 3 20 3 6"/><line x1="9" y1="4" x2="9" y2="18"/><line x1="15" y1="6" x2="15" y2="20"/></svg>
          <span>今日動線地圖</span>
        </button>
        <button type="button" class="tm-opt" role="menuitem" onclick="toolPick('mart')">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 8h12l1 12H5L6 8Z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/></svg>
          <span>附近超市選擇</span>
        </button>
        <button type="button" class="tm-opt" role="menuitem" onclick="toolPick('food')">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 3v7a3 3 0 0 0 6 0V3M8 3v18M17 3v18M17 3c2 2 2 7 0 9"/></svg>
          <span>找附近美食</span>
        </button>
        <button type="button" class="tm-opt" role="menuitem" onclick="toolPick('toilet')">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="6" r="2"/><path d="M6 10h6l-1 9H7l-1-9Z"/><circle cx="16.5" cy="6" r="2"/><path d="M14 10h5l1 5h-2v4h-3v-4h-1v-5Z"/></svg>
          <span>找乾淨廁所</span>
        </button>
      </div>
      <button type="button" class="food-fab tm-fab" id="tm-fab" onclick="toggleTools()" aria-label="旅途小幫手" title="旅途小幫手" aria-haspopup="menu" aria-expanded="false" aria-controls="tm-options">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><polygon points="15.5 8.5 13.5 13.5 8.5 15.5 10.5 10.5 15.5 8.5"/></svg>
        <span>小幫手</span>
      </button>
    </div>`;

  const strip = document.getElementById("daybar");
  const selBtn = strip && strip.querySelectorAll(".eu-sky-day")[curIdx];
  const activePart = strip && strip.querySelector(".eu-sky-part.active");
  if (strip) {
    strip.addEventListener("scroll", pinSkylineNames, { passive: true });
    if (activePart) {
      let targetLeft = activePart.offsetLeft + (activePart.offsetWidth - strip.clientWidth) / 2;
      if (selBtn) {
        const pad = 9;
        const minLeft = selBtn.offsetLeft + selBtn.offsetWidth - strip.clientWidth + pad;
        const maxLeft = selBtn.offsetLeft - pad;
        if (minLeft <= maxLeft) targetLeft = Math.max(minLeft, Math.min(maxLeft, targetLeft));
        else targetLeft = selBtn.offsetLeft + (selBtn.offsetWidth - strip.clientWidth) / 2;
      }
      strip.scrollLeft = Math.max(0, targetLeft);
    } else if (selBtn) {
      strip.scrollLeft = selBtn.offsetLeft + (selBtn.offsetWidth - strip.clientWidth) / 2;
    }
    pinSkylineNames();
    requestAnimationFrame(pinSkylineNames);
  }
  initSkyController();
  if (typeof closeTools === "function") closeTools();
  if (window._flexKeepOpenKey) {
    const focusEl = document.querySelector(`#page-plan [data-flex-key="${window._flexKeepOpenKey}"]`);
    window._flexKeepOpenKey = null;
    if (focusEl) requestAnimationFrame(() => focusEl.scrollIntoView({ behavior: "smooth", block: "nearest" }));
  }
}
window.selectDay = window.selectActiveDay;

/* swipe */
let tx = null, ty = null;
document.addEventListener("touchstart", e => {
  if (!$("#page-plan").classList.contains("active")) return;
  if (e.target.closest("button, a, input, summary, .daybar, .eu-sky-scene")) { tx = ty = null; return; }
  tx = e.touches[0].clientX; ty = e.touches[0].clientY;
}, { passive: true });
document.addEventListener("touchend", e => {
  if (tx === null || !$("#page-plan").classList.contains("active")) return;
  const dx = e.changedTouches[0].clientX - tx, dy = e.changedTouches[0].clientY - ty;
  tx = ty = null;
  if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.6) {
    const idx = activeSelIdx();
    const list = activeDays();
    if (dx < 0 && idx < list.length - 1) selectActiveDay(idx + 1);
    else if (dx > 0 && idx > 0) selectActiveDay(idx - 1);
  }
}, { passive: true });

/* ===== ORDERS ===== */
let ordersTab = "fl"; // "fl" | "ho" | "rs"
window.setOrdersTab = t => {
  ordersTab = t === "ce" ? "ho" : t;
  renderOrders();
  window.scrollTo({ top: 0 });
};

function renderOrders() {
  const ce = DATA.centralEurope || {};
  const guest = isGuestMode();
  let panelHtml = "";

  if (ordersTab === "fl") {
    panelHtml = DATA.flights.map((f, i) => {
      const pnr = !guest && f.pnrKey ? store.get(f.pnrKey, "") : "";
      const isTrain = f.no.includes("TGV") || f.no.includes("EN ");
      const isConfirmed = /已/.test(f.status || "");
      const statusText = f.status || (isConfirmed ? "已確認" : "待預訂");
      const statusCls = isConfirmed ? "eu-st-ok" : (/規劃|行程/.test(statusText) ? "eu-st-opt" : "eu-st-tbd");
      return `
      <article class="eu-ord-ticket">
        <div class="eu-ord-top">
          <span class="eu-ord-seg">${esc(f.seg || (isTrain ? "跨國鐵路" : "航班"))}</span>
          <span class="${statusCls}">${esc(statusText)}</span>
        </div>
        <div class="eu-ord-title">
          <div class="eu-ord-name"><b>${esc(f.no)}</b> · ${esc(f.airline)}</div>
          <span class="eu-ord-date">${esc(f.date)}（${esc(f.day)}）</span>
        </div>
        <div class="eu-route-box">
          <div class="eu-route-end">
            <span class="eu-route-port">${esc(f.from)}</span>
            <strong>${esc(f.dep)}</strong>
            <small>出發</small>
          </div>
          <div class="eu-route-arrow" aria-hidden="true">→</div>
          <div class="eu-route-end right">
            <span class="eu-route-port">${esc(f.to)}</span>
            <strong>${esc(f.arr)}</strong>
            <small>抵達</small>
          </div>
        </div>
        ${f.baggage ? `<div class="eu-ord-bag">${esc(f.baggage)}</div>` : ""}
        <div class="eu-ord-note">${esc(f.note)}</div>
        ${(!guest && f.pnrKey) ? `<div class="eu-pnr-row">
          <label for="pnr-${i}">訂位代碼</label>
          <input id="pnr-${i}" value="${esc(pnr)}" placeholder="輸入代碼（僅存本機）" maxlength="12" onchange="savePnr('${esc(f.pnrKey)}', this.value)">
        </div>` : ""}
      </article>`;
    }).join("");
  } else if (ordersTab === "ho") {
    const westCards = DATA.hotels.map((h, i) => `
      <article class="eu-ord-hotel">
        <div class="eu-ho-top">
          ${(!guest && h.img) ? `<img class="eu-ho-thumb" src="assets/img/${esc(h.img)}" alt="${esc(h.name)}" onerror="this.remove()">` : ""}
          <div class="eu-ho-main">
            <div class="eu-ho-badges">
              <span class="badge ${h.cityClass}">${esc(h.city)}</span>
              <span class="eu-st-ok">${esc(h.status || "已確認")}</span>
            </div>
            <h2 class="eu-ho-name">${esc(h.name)}</h2>
            <div class="eu-ho-meta">
              <div>${esc(h.dates)} · ${esc(h.nights)}</div>
              ${h.price ? `<div>${esc(h.price)}</div>` : ""}
              ${h.perPerson ? `<div>分攤：${esc(h.perPerson)}</div>` : ""}
            </div>
          </div>
        </div>
        <div class="eu-ho-addr">
          <div>${esc(h.addrZh)}</div>
          ${h.addrEn ? `<div class="eu-ho-en">${esc(h.addrEn)}</div>` : ""}
        </div>
        <div class="eu-ho-tips">${esc(h.tips)}</div>
        <div class="btnrow">
          ${(!guest && h.addrEn) ? `<button type="button" class="abtn primary" onclick="copyAddr(${i})"><span>複製外文地址</span></button>` : ""}
          <a class="abtn${guest ? " primary" : ""}" target="_blank" rel="noopener" href="${mapUrl(h.mapq)}"><span>${guest ? "查看區域地圖" : "Google 導航"}</span></a>
        </div>
        ${hotelMartsHTML(h, false)}
      </article>`).join("");
    const ceStayRows = (ce.budget || []).map(b => `
      <div class="eu-ce-stay-row ${b.isTotal ? "total" : ""}">
        <div class="eu-ce-stay-top">
          <div class="eu-ce-stay-city"><b>${esc(b.city)}</b><span class="eu-ce-nights">${b.nights} 晚</span></div>
          <strong class="eu-ce-stay-price">${esc(b.idealNight)}</strong>
        </div>
        <div class="eu-ce-stay-sub">
          <span>${esc(b.idealTotal)}</span>
          <span>${esc(b.maxNight)}${b.maxTotal ? " · " + esc(b.maxTotal) : ""}</span>
        </div>
      </div>`).join("");
    const ceOrder = { vie: 0, szg: 1, bud: 2, prg: 3 };
    const sortedCeHotels = [...(ce.hotelsDraft || [])].sort((a, b) => (ceOrder[a.cityClass] ?? 9) - (ceOrder[b.cityClass] ?? 9));
    const ceHotelCards = sortedCeHotels.map(h => {
      const priceLine = h.idealTotal ? `${esc(h.idealTotal)}${h.idealNight ? `（均價 ${esc(h.idealNight)}/晚）` : ""}` : "";
      return `
      <article class="eu-ord-hotel">
        <div class="eu-ho-top">
          <div class="eu-ho-main">
            <div class="eu-ho-badges">
              <span class="badge ${h.cityClass}">${esc(h.city)}</span>
              <span class="eu-st-ok">${esc(h.status || "已確認")}</span>
            </div>
            <h2 class="eu-ho-name">${esc(h.name || h.zone)}</h2>
            <div class="eu-ho-meta">
              <div>${esc(h.dates)} · ${esc(h.nights)}</div>
              ${priceLine ? `<div>${priceLine}</div>` : ""}
            </div>
          </div>
        </div>
        <div class="eu-ho-addr">
          <div>${esc(h.addrZh)}</div>
          ${h.addrEn ? `<div class="eu-ho-en">${esc(h.addrEn)}</div>` : ""}
        </div>
        <div class="eu-ho-tips">${esc(h.rules)}</div>
        <div class="btnrow">
          ${(!guest && h.addrEn) ? `<button type="button" class="abtn primary" data-place="${esc(h.addrEn)}"><span>複製外文地址</span></button>` : ""}
          <a class="abtn${guest ? " primary" : ""}" target="_blank" rel="noopener" href="${mapUrl(h.mapq)}"><span>${guest ? "查看區域地圖" : "Google 導航"}</span></a>
        </div>
        ${hotelMartsHTML(h, false)}
      </article>`;
    }).join("");
    const ceSrcLinks = (ce.sources || []).map(s => `
      <a class="eu-ce-link" target="_blank" rel="noopener" href="${esc(s.url)}">${esc(s.name)} ↗</a>`).join("");
    panelHtml = `
      <div class="eu-ho-sec" id="sec-ho"><span>${guest ? "4 人英西法 · 3 城住宿區域（14 晚）" : "4 人英西法 · 3 間 14 晚"}</span><small>01/30 — 02/13</small></div>
      ${westCards}
      <div class="eu-ho-sec" id="sec-ce"><span>${guest ? "2 人中歐續行 · 4 城住宿區域＋夜車" : "2 人中歐續行 · 4 間 17 晚＋1 晚夜車"}</span><small>02/13 — 03/03</small></div>
      <article class="eu-ce-card">
        <div class="eu-ord-top">
          <span class="eu-ord-seg">2 人中歐續行 · 18 晚</span>
          <span class="eu-st-ok">${guest ? "區域與夜車規劃" : "18 晚已全數預訂"}</span>
        </div>
        <div class="eu-ce-dates">2027/02/13 — 03/03（17 晚城市住宿＋1 晚臥鋪夜車）</div>
        ${ceStayRows ? `<div class="eu-ce-stays">${ceStayRows}</div>` : ""}
        ${ce.hotelRules ? `<div class="eu-ce-rules"><b>${guest ? "中歐住宿規劃原則" : "已訂明細總覽"}</b><p>${esc(ce.hotelRules)}</p></div>` : ""}
        ${(!guest && ceSrcLinks) ? `<div class="eu-ce-links">${ceSrcLinks}</div>` : ""}
        <div class="btnrow">
          <button type="button" class="abtn primary" onclick="openCeBranch(0)"><span>前往 D15 中歐行程 ›</span></button>
        </div>
      </article>
      ${ceHotelCards}`;
  } else {
    const filteredRsv = (DATA.reservations || []).filter(r =>
      r.city !== "跨國交通" && !r.city.startsWith("巴黎返台") && !r.city.startsWith("中歐續行")
    );
    const cards = filteredRsv.map(r => {
      const cityCls = r.city.includes("倫敦") || r.city.includes("英國")
        ? "lon"
        : r.city.includes("巴塞")
          ? "bcn"
          : r.city.includes("巴黎")
            ? "par"
            : r.city.includes("中歐")
              ? "ce"
              : "gold";
      const statusCls = r.done ? "eu-st-ok" : r.urgent ? "eu-st-tbd" : "eu-st-opt";
      const statusTxt = r.done ? "已購票" : r.urgent ? "必預訂" : "免費・選配";
      return `
      <article class="eu-rsv-card">
        <div class="eu-rsv-head">
          <div class="eu-rsv-badges">
            <span class="badge ${cityCls}">${esc(r.city)}</span>
            <span class="${statusCls}">${statusTxt}</span>
          </div>
          <h3>${esc(r.title)}</h3>
        </div>
        <div class="eu-rsv-kv"><span>預訂時機</span><b>${esc(r.when)}</b></div>
        <div class="eu-rsv-kv"><span>管道與費用</span><b>${esc(r.how)}</b></div>
        <p class="eu-rsv-desc">${esc(r.desc)}</p>
      </article>`;
    }).join("");
    panelHtml = cards + `
      <div class="eu-ord-tip">出發前將電子機票、訂房確認單、TGV QR 與 UK ETA 核准信存入手機相簿，過關與驗票無需網路即可開啟。</div>`;
  }

  const fswHtml = renderFloatSwitch("orders", [
    { label: "機票高鐵", active: ordersTab === "fl", onclick: "setOrdersTab('fl')", icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z"/></svg>` },
    { label: "住宿", active: ordersTab === "ho", onclick: "setOrdersTab('ho')", icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1v-9.5Z"/></svg>` },
    { label: "門票預約", active: ordersTab === "rs", onclick: "setOrdersTab('rs')", icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z"/><path d="M13 5v2"/><path d="M13 17v2"/><path d="M13 11v2"/></svg>` }
  ]);

  $("#page-orders").innerHTML = `
    <div class="eu-ord-head">
      <h1>車票與住宿</h1>
      <span class="eu-ord-meta">${DATA.flights.length} 航段 · 7 間住宿＋夜車</span>
    </div>
    <div class="eu-ord-panel">${panelHtml}</div>
    ${fswHtml}`;
}
window.savePnr = (k, v) => {
  store.set(k, v.trim().toUpperCase());
  toast("已儲存訂位代碼於本機");
};

/* ===== LIST ===== */
let listMode = 0; // 0: 行前任務 | 1: 打包清單 | 2: 每日出門
let listHideDone = false;

function buildListGroups(mode) {
  const groups = [];
  if (mode === 0) {
    (DATA.checklist || []).forEach(g => {
      if (String(g.group || "").startsWith("【行前任務】")) {
        groups.push({ title: g.group.replace(/^【行前任務】\s*/, ""), items: g.items || [] });
      }
    });
  } else if (mode === 1) {
    const rawPack = (DATA.checklist || []).filter(g => String(g.group || "").startsWith("【打包裝備】"));
    const pick = prefixList => rawPack
      .filter(g => prefixList.some(p => g.group.includes(p)))
      .flatMap(g => g.items || []);
    const merged = [
      { title: "證件與支付", items: pick(["重要證件", "金錢支付"]) },
      { title: "冬季保暖穿搭", items: pick(["衣物保暖", "鞋襪裝備"]) },
      { title: "電器與轉接", items: pick(["電器轉接"]) },
      { title: "常備醫藥與隨身小物", items: pick(["個人藥品", "個人護理", "旅行好物"]) }
    ];
    merged.forEach(m => { if (m.items.length) groups.push(m); });
  }
  return groups;
}

function renderList() {
  const mode = (listMode === 0 || listMode === 1 || listMode === 2) ? listMode : 0;
  let body = "";

  const { date: todayDate } = tripNow();
  if (mode === 0) {
    const groups = buildListGroups(0);
    const all = groups.flatMap(g => g.items);
    const done = all.filter(isChkDone).length;
    const rem = Math.max(0, all.length - done);
    const pct = all.length ? Math.round((done / all.length) * 100) : 0;

    const priorityItems = all
      .filter(it => !isChkDone(it))
      .map(it => ({ it, m: parseChecklistMeta(it.text, todayDate) }))
      .filter(({ m }) => m.urgency === "overdue" || m.urgency === "today" || m.urgency === "soon")
      .sort((a, b) => a.m.due.localeCompare(b.m.due));
    const priorityIds = new Set(priorityItems.map(({ it }) => it.id));

    const otherCardsHtml = groups.map(g => {
      const pending = g.items.filter(it => !isChkDone(it) && !priorityIds.has(it.id));
      if (!pending.length) return "";
      const gDone = g.items.filter(isChkDone).length;
      return `
        <details class="eu-list-card eu-list-acc" open>
          <summary class="eu-list-head">
            <h2>${esc(g.title)}</h2>
            <span class="eu-list-cnt">${gDone} / ${g.items.length} <span class="eu-caret">▾</span></span>
          </summary>
          <div class="eu-list-rows">
            ${pending.map(it => chkRow("eu_chk_" + it.id, it.text, !!it.defaultDone, todayDate)).join("")}
          </div>
        </details>`;
    }).join("");

    const doneItems = all.filter(isChkDone);
    const doneHtml = doneItems.length && !listHideDone ? `
      <details class="eu-list-card eu-list-done">
        <summary class="eu-list-head">
          <h2>已完成 ${doneItems.length} 項</h2>
          <span class="eu-caret">▾</span>
        </summary>
        <div class="eu-list-rows">
          ${doneItems.map(it => chkRow("eu_chk_" + it.id, it.text, !!it.defaultDone, todayDate)).join("")}
        </div>
      </details>` : "";

    body = `
      <div class="eu-list-summary">
        <div class="eu-list-stat">
          <span>行前必辦進度${rem ? `（尚餘 ${rem} 項）` : "（已全數完成）"}</span>
          <b>${done} / ${all.length}</b>
        </div>
        <div class="eu-prog"><div style="width:${pct}%"></div></div>
        <div class="eu-list-toolbar">
          <button type="button" class="eu-filter-pill ${listHideDone ? "on" : ""}" onclick="toggleHideDone()" aria-pressed="${listHideDone}">
            <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17.94 17.94A10.94 10.94 0 0 1 12 19c-7 0-11-7-11-7a21.8 21.8 0 0 1 5.06-5.94"/><path d="M1 1l22 22"/><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 7 11 7a21.8 21.8 0 0 1-3.16 4.19"/></svg>
            <span>${listHideDone ? "隱藏已完成中" : "隱藏已完成"}</span>
          </button>
        </div>
      </div>
      ${priorityItems.length ? `
        <section class="eu-list-card eu-list-priority" aria-label="優先處理">
          <div class="eu-list-head">
            <h2>優先處理</h2>
            <span>${priorityItems.length} 項近期／逾期</span>
          </div>
          <div class="eu-list-rows">
            ${priorityItems.map(({ it }) => chkRow("eu_chk_" + it.id, it.text, !!it.defaultDone, todayDate)).join("")}
          </div>
        </section>` : ""}
      ${otherCardsHtml ? `<div class="eu-list-sec-label">其他待辦</div>${otherCardsHtml}` : ""}
      ${(!priorityItems.length && !otherCardsHtml && (listHideDone || !doneItems.length)) ? `<div class="eu-list-empty">此分類項目已全部完成</div>` : ""}
      ${doneHtml}`;
  } else if (mode === 1) {
    const groups = buildListGroups(1);
    const all = groups.flatMap(g => g.items);
    const done = all.filter(isChkDone).length;
    const rem = Math.max(0, all.length - done);
    const pct = all.length ? Math.round((done / all.length) * 100) : 0;
    const cardsHtml = groups.map(g => {
      const visible = listHideDone ? g.items.filter(it => !isChkDone(it)) : g.items;
      if (!visible.length) return "";
      const gDone = g.items.filter(isChkDone).length;
      return `
        <section class="eu-list-card">
          <div class="eu-list-head">
            <h2>${esc(g.title)}</h2>
            <span>${gDone} / ${g.items.length}</span>
          </div>
          <div class="eu-list-rows">
            ${visible.map(it => chkRow("eu_chk_" + it.id, it.text, !!it.defaultDone, todayDate)).join("")}
          </div>
        </section>`;
    }).join("");

    body = `
      <div class="eu-list-summary">
        <div class="eu-list-stat">
          <span>打包準備進度${rem ? `（尚餘 ${rem} 項）` : "（已全數完成）"}</span>
          <b>${done} / ${all.length}</b>
        </div>
        <div class="eu-prog"><div style="width:${pct}%"></div></div>
        <div class="eu-list-toolbar">
          <button type="button" class="eu-filter-pill ${listHideDone ? "on" : ""}" onclick="toggleHideDone()" aria-pressed="${listHideDone}">
            <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17.94 17.94A10.94 10.94 0 0 1 12 19c-7 0-11-7-11-7a21.8 21.8 0 0 1 5.06-5.94"/><path d="M1 1l22 22"/><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 7 11 7a21.8 21.8 0 0 1-3.16 4.19"/></svg>
            <span>${listHideDone ? "顯示全部項目" : "隱藏已完成"}</span>
          </button>
        </div>
      </div>
      ${cardsHtml || `<div class="eu-list-empty">此分類項目已全部完成</div>`}`;
  } else {
    const date = todayDate;
    const key = "eu_daily_" + date;
    const items = DATA.dailyCheck || [];
    const done = items.filter(it => store.get(key + "_" + it.id, false)).length;
    const pct = items.length ? Math.round((done / items.length) * 100) : 0;
    body = `
      <div class="eu-list-summary">
        <div class="eu-list-stat">
          <span>每日出門前 30 秒確認（${date.slice(5).replace("-", "/")}）</span>
          <b>${done} / ${items.length}</b>
        </div>
        <div class="eu-prog"><div style="width:${pct}%"></div></div>
        <p class="eu-list-daily-note">每日自動依日期歸零，勾選僅存於本機裝置</p>
      </div>
      <section class="eu-list-card">
        <div class="eu-list-head">
          <h2>出門隨身核對</h2>
          <span>${done} / ${items.length}</span>
        </div>
        <div class="eu-list-rows">
          ${items.map(it => chkRow(key + "_" + it.id, it.text, false)).join("")}
        </div>
      </section>
      ${done > 0 ? `<button type="button" class="eu-list-reset" onclick="resetDaily()">重新整理今日檢查</button>` : ""}`;
  }

  const totalAll = (DATA.checklist || []).flatMap(g => g.items || []);
  const totalDone = totalAll.filter(isChkDone).length;

  const fswHtml = renderFloatSwitch("list", [
    { label: "行前任務", active: mode === 0, onclick: "setListMode(0)", icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8.5 12.5 11 15l4.5-5"/></svg>` },
    { label: "打包清單", active: mode === 1, onclick: "setListMode(1)", icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 8h12l1 12H5L6 8Z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/></svg>` },
    { label: "每日出門", active: mode === 2, onclick: "setListMode(2)", icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15.5 14"/></svg>` }
  ]);

  $("#page-list").innerHTML = `
    <header class="eu-plan-head eu-list-top">
      <div class="eu-sky-title">
        <h1>準備清單</h1>
        <span class="eu-plan-meta">已完成 ${totalDone} / ${totalAll.length}</span>
      </div>
    </header>
    ${body}
    ${fswHtml}`;
}

function chkRow(key, text, defaultVal, todayDate) {
  const v = store.get(key, !!defaultVal);
  const m = parseChecklistMeta(text, todayDate || tripNow().date);
  const badgeTxt = !v && m.dueLabel
    ? (m.urgency === "overdue" ? `${m.dueLabel} ${m.due.slice(5).replace("-", "/")}` : m.dueLabel)
    : "";
  const subParts = [m.who, !m.dueLabel ? m.extra : "", m.detail].filter(Boolean);
  return `
    <button type="button" class="eu-chk ${v ? "done" : ""}" role="checkbox" data-check-key="${key}" data-def="${defaultVal ? 1 : 0}" aria-checked="${v}" onclick="toggleChk(event, '${key}', ${!!defaultVal})">
      <span class="eu-chk-box" aria-hidden="true">${v ? `<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>` : ""}</span>
      <span class="eu-chk-body">
        <span class="eu-chk-top">
          <strong>${esc(m.title)}</strong>
          ${badgeTxt ? `<span class="eu-due-tag ${m.urgency}">${esc(badgeTxt)}</span>` : ""}
        </span>
        ${subParts.length ? `<small>${esc(subParts.join(" · "))}</small>` : ""}
      </span>
    </button>`;
}

window.setListMode = m => { listMode = m; renderList(); window.scrollTo({ top: 0 }); };
window.toggleHideDone = () => { listHideDone = !listHideDone; renderList(); };
window.toggleChk = (ev, k, defVal) => {
  const y = window.scrollY;
  const cur = store.get(k, !!defVal);
  const next = !cur;
  store.set(k, next);
  renderList();
  const item = [...document.querySelectorAll("[data-check-key]")].find(el => el.dataset.checkKey === k);
  if (item) item.focus({ preventScroll: true });
  window.scrollTo(0, y);
  if (typeof renderHome === "function") renderHome();
};
window.resetDaily = () => {
  const { date } = tripNow();
  const key = "eu_daily_" + date;
  (DATA.dailyCheck || []).forEach(it => store.set(key + "_" + it.id, false));
  renderList();
  toast("已重新整理今日出門檢查表");
};

/* ===== INFO ===== */
let phraseAudio = null;
const BAD_VOICES = /Albert|Bad News|Bahh|Bells|Boing|Bubbles|Cellos|Eddy|Flo|Fred|Good News|Grandma|Grandpa|Jester|Organ|Reed|Rocko|Sandy|Shelley|Superstar|Trinoids|Whisper|Wobble|Zarvox/i;

function pickBestVoice(lang) {
  const voices = ("speechSynthesis" in window) ? speechSynthesis.getVoices() : [];
  if (!voices.length) return null;
  const target = String(lang || "en-GB").toLowerCase();
  const prefix = target.slice(0, 2);
  const clean = voices.filter(v => v.lang && !BAD_VOICES.test(v.name));
  return (
    clean.find(v => v.lang.toLowerCase().replace("_", "-") === target && /Daniel|Mónica|Monica|Thomas|Amélie|Amelie|Paulina|Google|Natural|Premium|Enhanced|Siri/i.test(v.name)) ||
    clean.find(v => v.lang.toLowerCase().replace("_", "-") === target) ||
    clean.find(v => v.lang.toLowerCase().startsWith(prefix) && /Daniel|Mónica|Monica|Thomas|Amélie|Amelie|Paulina|Samantha|Google|Natural|Premium|Enhanced/i.test(v.name)) ||
    clean.find(v => v.lang.toLowerCase().startsWith(prefix)) ||
    null
  );
}

function speakPhrase(i) {
  const p = DATA.phrases[i];
  if (!p) return;

  // 索引 0–12 優先播放離線 MP3，其餘或播放失敗時退回瀏覽器語音
  if (i <= 12) {
    try {
      if ("speechSynthesis" in window && speechSynthesis.speaking) speechSynthesis.cancel();
      if (!phraseAudio) phraseAudio = new Audio();
      phraseAudio.pause();
      phraseAudio.src = `assets/audio/p${i}.mp3?v=7`;
      phraseAudio.volume = 0.9;
      const playPromise = phraseAudio.play();
      if (playPromise && typeof playPromise.catch === "function") {
        playPromise.catch(() => fallbackTTS(p));
      }
      return;
    } catch (e) {
      fallbackTTS(p);
      return;
    }
  }
  fallbackTTS(p);
}

function fallbackTTS(p) {
  if (!("speechSynthesis" in window)) { toast("此裝置不支援語音"); return; }
  try {
    if (speechSynthesis.speaking) speechSynthesis.cancel();
    const cleanText = String(p.speak || "").replace(/[!？?。.]$/g, "").trim();
    const u = new SpeechSynthesisUtterance(cleanText);
    u.lang = p.lang || "en-GB";
    u.rate = 0.94;
    u.volume = 0.85;
    const v = pickBestVoice(u.lang);
    if (v) u.voice = v;
    setTimeout(() => speechSynthesis.speak(u), 30);
  } catch (e) { toast("此裝置不支援語音播放"); }
}
window.speakPhrase = speakPhrase;
if ("speechSynthesis" in window) speechSynthesis.getVoices();

const CITY_LANG_MAP = {
  lon:   { lang: "en-GB", label: "英文 · LONDON", ask: "Excuse me, could you tell me how to get here?", askEn: "" },
  bcn:   { lang: "es-ES", label: "西／加泰隆尼亞文 · BARCELONA", ask: "Disculpe, ¿cómo puedo llegar a este lugar?", askEn: "Excuse me, how can I get here?" },
  par:   { lang: "fr-FR", label: "法文 · PARIS", ask: "Excusez-moi, pourriez-vous m'indiquer comment aller ici ?", askEn: "Excuse me, could you show me how to get here?" },
  vie:   { lang: "de-AT", label: "德文 · VIENNA", ask: "Entschuldigung, wie komme ich bitte hierhin?", askEn: "Excuse me, how do I get here please?" },
  szg:   { lang: "de-AT", label: "德文 · SALZBURG / ALPS", ask: "Entschuldigung, wie komme ich bitte hierhin?", askEn: "Excuse me, how do I get here please?" },
  bud:   { lang: "hu-HU", label: "匈牙利文 · BUDAPEST", ask: "Elnézést, meg tudná mondani, hogyan jutok el ide?", askEn: "Excuse me, could you tell me how to get here?" },
  night: { lang: "hu-HU", label: "匈牙利／捷克文 · NIGHT TRAIN", ask: "Excuse me, could you tell me how to get here?", askEn: "" },
  prg:   { lang: "cs-CZ", label: "捷克文 · PRAGUE", ask: "Promiňte, prosím, jak se dostanu na toto místo?", askEn: "Excuse me, how do I get to this place?" },
  tpe:   { lang: "en-US", label: "英文 · TAIPEI", ask: "Excuse me, could you tell me how to get here?", askEn: "" }
};

window.speakLocalText = function (text, lang, rate = 0.85) {
  if (!text) return;
  if (!("speechSynthesis" in window)) { toast("此裝置不支援語音"); return; }
  try {
    if (phraseAudio) phraseAudio.pause();
    if (speechSynthesis.speaking) speechSynthesis.cancel();
    const cleanText = String(text)
      .replace(/\s*\([^)]*\)/g, "")
      .replace(/\s*（[^）]*）/g, "")
      .replace(/[·•|→/]+/g, ", ")
      .replace(/,\s*,+/g, ", ")
      .replace(/^[,\s]+|[,\s]+$/g, "")
      .replace(/\s+/g, " ")
      .trim();
    if (!cleanText) return;
    const u = new SpeechSynthesisUtterance(cleanText);
    u.lang = lang || "en-GB";
    u.rate = rate;
    u.volume = 0.92;
    const v = pickBestVoice(u.lang);
    if (v) u.voice = v;
    setTimeout(() => speechSynthesis.speak(u), 30);
  } catch (e) { toast("此裝置不支援語音播放"); }
};
window.speakEventName = function (evIdx) {
  const day = typeof getEffectiveDay === "function" ? getEffectiveDay(activeDay()) : activeDay();
  const ev = (day && day.events) ? day.events[evIdx] : null;
  if (!ev) return;
  const meta = CITY_LANG_MAP[day.cityClass] || CITY_LANG_MAP.lon;
  const target = (ev.nameLocal || ev.nameEn || ev.mapq || "").trim();
  window.speakLocalText(target, meta.lang, 0.85);
};
window.speakCurrentAskPhrase = function () {
  if (!showSayData) return;
  const meta = CITY_LANG_MAP[showSayData.cityClass] || CITY_LANG_MAP.lon;
  window.speakLocalText(meta.ask, meta.lang, 0.88);
};

let showSayData = null;
function ensureShowSaySheet() {
  let s = document.getElementById("showsaysheet");
  if (s) return s;
  s = document.createElement("div");
  s.id = "showsaysheet";
  s.hidden = true;
  document.body.appendChild(s);
  s.addEventListener("click", e => { if (e.target === s) closePanel(); });
  return s;
}
function renderShowSay() {
  const s = ensureShowSaySheet();
  if (!showSayData) { s.innerHTML = ""; return; }
  const d = showSayData;
  const meta = CITY_LANG_MAP[d.cityClass] || CITY_LANG_MAP.lon;
  const mainName = (d.nameLocal || d.nameEn || d.mapq || d.titleZh || "").trim();
  const isPhrase = !!d.isPhrase;
  const enName = (!isPhrase && d.nameEn && d.nameEn.trim().toLowerCase() !== mainName.toLowerCase()) ? d.nameEn.trim() : "";
  const copyStr = isPhrase ? mainName : [mainName, d.localAddr || ""].filter(Boolean).join(", ");
  const navHref = isPhrase ? "" : (d.mapq ? mapUrl(d.mapq) : (copyStr ? mapUrl(copyStr) : ""));
  const eyebrowTxt = isPhrase ? `${d.badgeLabel || meta.label} · TRAVEL PHRASE` : meta.label;
  const sheetTitle = isPhrase ? "會話展示卡" : "外文地名展示卡";
  const zhPrefix = isPhrase ? "中文意思：" : "對應行程：";
  s.innerHTML = `
    <div class="fs-panel fx-showsay-panel" role="dialog" aria-modal="true" aria-label="${esc(sheetTitle)}">
      <div class="fs-head">
        <div>
          <span class="eyebrow">${esc(eyebrowTxt)}</span>
          <div class="fs-title">${esc(sheetTitle)}</div>
        </div>
        <button class="fs-close" onclick="closePanel()" aria-label="關閉">${ICO.close}</button>
      </div>
      <div class="fs-list" style="padding-top:4px">
        <div class="fx-showsay-card">
          <div class="fx-showsay-main">${esc(mainName)}</div>
          ${d.pronZh ? `<div class="fx-showsay-pron"><span class="fx-showsay-pron-lbl">怎麼念</span><span>${esc(d.pronZh)}</span></div>` : ""}
          ${enName ? `<div class="fx-showsay-en">${esc(enName)}</div>` : ""}
          ${(!isPhrase && d.localAddr) ? `<div class="fx-showsay-addr">${esc(d.localAddr)}</div>` : ""}
          ${isPhrase ? "" : `
          <button type="button" class="fx-showsay-ask" onclick="speakCurrentAskPhrase()" aria-label="朗讀問路句">
            <div class="fx-showsay-ask-top">
              <span class="fx-showsay-ask-cue">點此朗讀問路句</span>
            </div>
            <div class="fx-showsay-ask-local">${esc(meta.ask)}</div>
            ${meta.askEn ? `<div class="fx-showsay-ask-en">${esc(meta.askEn)}</div>` : ""}
          </button>`}
          ${d.titleZh ? `<div class="fx-showsay-zh">${esc(zhPrefix)}${esc(d.titleZh)}</div>` : ""}
        </div>
        <div class="btnrow fx-showsay-btns" style="margin-top:12px">
          <button type="button" class="abtn primary" onclick="speakCurrentShowCard()"><span>${isPhrase ? "朗讀發音" : "朗讀地名"}</span></button>
          <button type="button" class="abtn" data-place="${esc(copyStr)}"><span>複製外文</span></button>
          ${navHref ? `<a class="abtn" target="_blank" rel="noopener" href="${esc(navHref)}"><span>導航 ↗</span></a>` : ""}
        </div>
      </div>
    </div>`;
  const c = s.querySelector(".fs-close");
  if (c) c.focus({ preventScroll: true });
}
window.speakCurrentShowCard = function () {
  if (!showSayData) return;
  const d = showSayData;
  if (d.isPhrase && typeof d.phraseIdx === "number") {
    window.speakPhrase(d.phraseIdx);
    return;
  }
  const meta = CITY_LANG_MAP[d.cityClass] || CITY_LANG_MAP.lon;
  const mainName = (d.nameLocal || d.nameEn || d.mapq || d.titleZh || "").trim();
  window.speakLocalText(mainName, meta.lang, 0.85);
};
window.openShowCardFromPhrase = function (idx) {
  const p = (DATA.phrases || [])[idx];
  if (!p) return;
  const langMap = { "en-GB": "lon", "en-US": "tpe", "es-ES": "bcn", "fr-FR": "par", "de-AT": "vie", "hu-HU": "bud", "cs-CZ": "prg" };
  openShowCard({
    isPhrase: true,
    phraseIdx: idx,
    badgeLabel: p.badge || "",
    titleZh: `${p.zh || ""}${p.note ? `（${p.note}）` : ""}`,
    nameLocal: p.native || p.speak || "",
    nameEn: "",
    pronZh: p.roman || "",
    cityClass: langMap[p.lang] || "lon"
  });
};
window.openShowCard = function (payload) {
  if (!payload) return;
  showSayData = payload;
  ensureShowSaySheet();
  openPanel("showsay", renderShowSay);
};
window.openShowCardFromEvent = function (evIdx) {
  const day = typeof getEffectiveDay === "function" ? getEffectiveDay(activeDay()) : activeDay();
  const ev = (day && day.events) ? day.events[evIdx] : null;
  if (!ev) return;
  openShowCard({
    titleZh: ev.title || "",
    nameLocal: ev.nameLocal || ev.nameEn || ev.mapq || "",
    nameEn: ev.nameEn || "",
    localAddr: ev.localAddr || "",
    pronZh: ev.pronZh || "",
    mapq: ev.mapq || ev.nameLocal || ev.nameEn || "",
    cityClass: day.cityClass || "lon"
  });
};
window.openShowCardFromFood = function (i) {
  const f = window._currentFoodList && window._currentFoodList[i];
  if (!f) return;
  openShowCard({
    titleZh: f.name || "",
    nameLocal: f.name || "",
    nameEn: "",
    localAddr: f.addr || "",
    mapq: f.addr ? `${f.name}, ${f.addr}` : f.name,
    cityClass: f.city || "lon"
  });
};

function expRateMap() {
  return {
    EUR: { sym: "€", label: "歐元 EUR", rate: DATA.money.rateEur || 35.5 },
    GBP: { sym: "£", label: "英鎊 GBP", rate: DATA.money.rateGbp || 42.0 },
    HUF: { sym: "Ft", label: "福林 HUF", rate: DATA.money.rateHuf || 0.088 },
    CZK: { sym: "Kč", label: "克朗 CZK", rate: DATA.money.rateCzk || 1.42 }
  };
}
function expRender() {
  const arr = store.get("eu_expenses", []);
  const rates = expRateMap();
  let totalTwd = 0;
  const rows = arr.map((e, i) => {
    const cur = rates[e.c] ? e.c : "EUR";
    const info = rates[cur];
    const twd = Math.round(e.a * info.rate);
    totalTwd += twd;
    const prefix = cur === "HUF" || cur === "CZK" ? `${info.sym} ` : info.sym;
    return `
    <div class="eu-exp-item">
      <div class="eu-exp-main">
        <strong>${esc(e.n)}</strong>
        <span class="eu-exp-amt">${prefix}${e.a.toLocaleString()} <small>≈ NT$${twd.toLocaleString()}</small></span>
      </div>
      <button type="button" class="eu-exp-del" onclick="delExpense(${i})" aria-label="刪除此筆紀錄">
        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
      </button>
    </div>`;
  }).join("");
  return `
    ${arr.length
      ? `<div class="eu-exp-list">${rows}</div>
         <div class="eu-exp-total"><span>累計折合台幣（${arr.length} 筆）</span><b>NT$ ${totalTwd.toLocaleString()}</b></div>`
      : `<div class="eu-exp-empty">尚無記帳紀錄，可隨時記下餐飲、車票或伴手禮支出</div>`}
    <div class="eu-exp-form">
      <input id="exp-name" class="eu-exp-name" placeholder="項目（例：咖啡、門票、午餐）" maxlength="28" aria-label="支出項目">
      <div class="eu-exp-row2">
        <input id="exp-amt" type="number" inputmode="decimal" placeholder="金額" aria-label="支出金額">
        <select id="exp-cur" aria-label="幣別">
          <option value="EUR">€ EUR</option>
          <option value="GBP">£ GBP</option>
          <option value="HUF">Ft HUF</option>
          <option value="CZK">Kč CZK</option>
        </select>
        <button type="button" class="eu-exp-add" onclick="addExpense()">記一筆</button>
      </div>
    </div>`;
}
window.addExpense = () => {
  const nEl = $("#exp-name"), aEl = $("#exp-amt"), cEl = $("#exp-cur");
  const n = nEl ? nEl.value.trim() : "";
  const a = aEl ? parseFloat(aEl.value) : 0;
  const c = cEl ? cEl.value : "EUR";
  if (!n || !(a > 0)) { toast("請輸入項目名稱與有效金額"); return; }
  const arr = store.get("eu_expenses", []);
  arr.push({ n, a, c });
  store.set("eu_expenses", arr);
  const y = window.scrollY; renderInfo(); window.scrollTo(0, y);
  toast("已記下這筆花費（保存在本機）");
};
window.delExpense = i => {
  const arr = store.get("eu_expenses", []);
  arr.splice(i, 1);
  store.set("eu_expenses", arr);
  const y = window.scrollY; renderInfo(); window.scrollTo(0, y);
};

let infoTab = "money"; // "money" | "phrases" | "safety" | "budget"
let convCur = "EUR";
let convVal = "";
let phraseLang = "all";

function formatConvOutput(cur, val) {
  const n = parseFloat(val);
  if (!(n > 0)) return "≈ NT$ —";
  const rate = (expRateMap()[cur] || expRateMap().EUR).rate;
  return "≈ NT$ " + Math.round(n * rate).toLocaleString();
}

function renderInfo() {
  const tab = ["money", "phrases", "safety", "budget"].includes(infoTab) ? infoTab : "money";
  const rates = expRateMap();
  const rEur = rates.EUR.rate, rGbp = rates.GBP.rate, rHuf = rates.HUF.rate, rCzk = rates.CZK.rate;

  let panelHtml = "";
  if (tab === "money") {
    const curBtns = ["EUR", "GBP", "HUF", "CZK"].map(c => {
      const info = rates[c];
      return `<button type="button" class="${convCur === c ? "sel" : ""}" onclick="setConvCur('${c}')">${info.sym} ${c}</button>`;
    }).join("");
    const activeInfo = rates[convCur] || rates.EUR;
    const fxQuick = [
      { lbl: "€ 10", twd: Math.round(10 * rEur) },
      { lbl: "£ 10", twd: Math.round(10 * rGbp) },
      { lbl: "1,000 Ft", twd: Math.round(1000 * rHuf) },
      { lbl: "100 Kč", twd: Math.round(100 * rCzk) }
    ].map(x => `<div class="eu-fx-cell"><span>${x.lbl}</span><b>NT$ ${x.twd.toLocaleString()}</b></div>`).join("");

    const tipRows = (DATA.money.tipping || []).map(r => `
      <div class="eu-tip-row">
        <div class="eu-tip-top">
          <strong>${esc(r.city)} · ${esc(r.curr)}</strong>
          <span class="eu-tip-cardpill">刷卡 ${esc(r.card)}</span>
        </div>
        <p class="eu-tip-rule">${esc(r.rule)}</p>
        <div class="eu-tip-meta">${esc(r.rate)} · ${esc(r.note)}</div>
      </div>`).join("");

    panelHtml = `
      <section class="eu-info-card">
        <div class="eu-info-head">
          <div class="eu-info-hgroup">
            <span class="eu-info-eyebrow">CURRENCY CONVERTER</span>
            <h2>四幣別即時換算</h2>
          </div>
          <span>自動折算台幣</span>
        </div>
        <div class="eu-conv-cur" role="group" aria-label="選擇幣別">${curBtns}</div>
        <div class="eu-conv-box">
          <input id="conv-inp" type="number" inputmode="decimal" value="${esc(convVal)}" placeholder="輸入 ${esc(activeInfo.label)} 金額" oninput="runConv(this.value)" aria-label="外幣金額">
          <div class="eu-conv-out" id="conv-out">${formatConvOutput(convCur, convVal)}</div>
        </div>
        <div class="eu-fx-grid">${fxQuick}</div>
        <p class="eu-info-foot-note">${esc(DATA.money.fxNote)}</p>
      </section>

      <section class="eu-info-card">
        <div class="eu-info-head">
          <div class="eu-info-hgroup">
            <span class="eu-info-eyebrow">EXPENSE LEDGER</span>
            <h2>旅途隨手記帳</h2>
          </div>
          <span>本機儲存</span>
        </div>
        <div id="exp-area">${expRender()}</div>
      </section>

      <section class="eu-info-card">
        <div class="eu-info-head">
          <div class="eu-info-hgroup">
            <span class="eu-info-eyebrow">TIPPING &amp; CARDS</span>
            <h2>刷卡與小費速查</h2>
          </div>
          <span>6 國參考</span>
        </div>
        <div class="eu-tip-list">${tipRows}</div>
        <p class="eu-info-foot-note">${esc(DATA.money.tipNote)}</p>
      </section>`;
  } else if (tab === "phrases") {
    const allPhrases = DATA.phrases || [];
    const badges = ["all", "英國", "西班牙", "法國", "奧德", "匈牙利", "捷克", "防身"];
    const chipsHtml = badges.map(b => {
      const cnt = b === "all" ? allPhrases.length : allPhrases.filter(p => p.badge === b).length;
      if (b !== "all" && !cnt) return "";
      const lbl = b === "all" ? "全部" : b;
      return `<button type="button" class="eu-chip ${phraseLang === b ? "on" : ""}" onclick="setPhraseLang('${b}')">${esc(lbl)} ${cnt}</button>`;
    }).join("");

    const visiblePhrases = allPhrases
      .map((p, idx) => ({ p, idx }))
      .filter(({ p }) => phraseLang === "all" || p.badge === phraseLang);

    const rowsHtml = visiblePhrases.map(({ p, idx }) => `
      <div class="eu-phrase-row">
        <div class="eu-phrase-body">
          <div class="eu-phrase-top">
            <span class="eu-info-pill">${esc(p.badge)}</span>
            <strong>${esc(p.zh)}</strong>
            ${p.note ? `<small>${esc(p.note)}</small>` : ""}
          </div>
          <div class="eu-phrase-native">${esc(p.native)}</div>
          <div class="eu-phrase-pron"><span class="fx-showsay-pron-lbl">怎麼念</span><span>${esc(p.roman)}</span></div>
          <div class="eu-phrase-acts">
            <button type="button" class="eu-ev-local-cue eu-phrase-act" onclick="openShowCardFromPhrase(${idx})">給對方看</button>
            <button type="button" class="eu-ev-speak eu-phrase-act" onclick="speakPhrase(${idx})">發音</button>
          </div>
        </div>
      </div>`).join("");

    panelHtml = `
      <div class="eu-chip-strip" role="tablist" aria-label="會話語言篩選">${chipsHtml}</div>
      <section class="eu-info-card">
        <div class="eu-info-head">
          <div class="eu-info-hgroup">
            <span class="eu-info-eyebrow">TRAVEL PHRASEBOOK</span>
            <h2>實用旅遊短句</h2>
          </div>
          <span>共 ${visiblePhrases.length} 句</span>
        </div>
        <div class="eu-phrase-list">${rowsHtml}</div>
      </section>`;
  } else if (tab === "safety") {
    const quickDials = [
      { tel: "112", lbl: "歐盟通用急救", sub: "英西法奧匈捷全區", tone: "red" },
      { tel: "999", lbl: "英國緊急報案", sub: "非緊急 101", tone: "green" },
      { tel: "17", lbl: "法國報警專線", sub: "急救 15 / 消防 18", tone: "amber" }
    ].map(q => `
      <a class="eu-tel-tile ${q.tone}" href="tel:${q.tel}">
        <b>${q.tel}</b>
        <span>${q.lbl}</span>
        <small>${q.sub}</small>
      </a>`).join("");

    const restRows = (DATA.emergency || []).filter(e => {
      if (e.country === "歐洲全境" && e.tel === "112") return false;
      if (e.country === "英國" && e.tel === "999") return false;
      if (e.country === "法國" && e.tel === "17") return false;
      return true;
    }).map(e => {
      const cleanName = String(e.name || "").replace(/^【[^】]+】\s*/, "");
      return `
      <div class="eu-tel-item">
        <div class="eu-tel-info">
          <div class="eu-tel-title"><span class="eu-info-pill">${esc(e.country)}</span><strong>${esc(cleanName)}</strong></div>
          ${e.note ? `<p class="eu-tel-note">${esc(e.note)}${e.subTel && e.subTel !== "-" ? ` · 備用：${esc(e.subTel)}` : ""}</p>` : ""}
        </div>
        <a class="eu-tel-btn" href="tel:${e.tel.replace(/[^+\d]/g, "")}">
          <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z"/></svg>
          <span>${esc(e.telDisplay || e.tel)}</span>
        </a>
      </div>`;
    }).join("");

    const scamAccs = (DATA.scams || []).map((s, idx) => {
      const cleanTitle = String(s.title || "").replace(/^【([^】]+)】\s*/, "$1 · ");
      return `
      <details class="eu-info-acc" ${idx === 0 ? "open" : ""}>
        <summary><span>${esc(cleanTitle)}</span><span class="eu-acc-caret" aria-hidden="true">▾</span></summary>
        <div class="eu-acc-body">
          <p>${esc(s.desc)}</p>
          <div class="eu-scam-act">${esc(s.act)}</div>
        </div>
      </details>`;
    }).join("");

    panelHtml = `
      <div class="eu-info-section-lbl">
        <span class="eu-info-eyebrow">EMERGENCY DIAL</span>
        <span>點擊直接撥號</span>
      </div>
      <div class="eu-tel-strip">${quickDials}</div>
      <section class="eu-info-card">
        <div class="eu-info-head">
          <div class="eu-info-hgroup">
            <span class="eu-info-eyebrow">EMBASSY &amp; LOCAL HELP</span>
            <h2>各地緊急與駐外館處</h2>
          </div>
          <span>點擊直接撥號</span>
        </div>
        <div class="eu-tel-list">${restRows}</div>
      </section>
      <section class="eu-info-card">
        <div class="eu-info-head">
          <div class="eu-info-hgroup">
            <span class="eu-info-eyebrow">SCAM &amp; SAFETY GUIDE</span>
            <h2>防偷與中歐避雷</h2>
          </div>
          <span>共 ${(DATA.scams || []).length} 項 · 點擊展開</span>
        </div>
        <div class="eu-acc-group">${scamAccs}</div>
      </section>`;
  } else {
    const guest = isGuestMode() || !!(DATA.budget && DATA.budget.guestHidden);
    const paidRows = (DATA.budget.paid || []).map(r => `
      <div class="eu-bud-row"><span>${esc(r.item)}</span><b>${esc(r.amt)}</b></div>`).join("");
    const estRows = (DATA.budget.est || []).map(r => `
      <div class="eu-bud-row"><span>${esc(r.item)}</span><b>${esc(r.amt)}</b></div>`).join("");
    const fullRows = (DATA.budget.rows || []).map(r => `
      <div class="eu-bud-detail ${r.isTotal ? "total" : ""}">
        <div class="eu-bud-dtop">
          <strong>${esc(r.item)} <span class="eu-info-pill">${esc(r.pct)}</span></strong>
          <b>${esc(r.total)} <small>（每人 ${esc(r.per)}）</small></b>
        </div>
        <div class="eu-bud-desc">${esc(r.detail)}</div>
        <div class="eu-bud-note">${esc(r.note)}</div>
      </div>`).join("");

    const tipCatOf = title => {
      const s = String(title || "");
      if (/公車|電車|驗票|買票/.test(s)) return "交通";
      if (/超市|藥妝/.test(s)) return "超市";
      if (/日照|溫差|防滑/.test(s)) return "氣候";
      if (/自來水|生飲/.test(s)) return "飲水";
      if (/洗手間|公休/.test(s)) return "生活";
      if (/退稅/.test(s)) return "退稅";
      if (/電源|插座/.test(s)) return "電源";
      return "須知";
    };
    const tipAccs = (DATA.tips || []).map((t, idx) => `
      <details class="eu-info-acc" ${idx === 0 ? "open" : ""}>
        <summary>
          <span class="eu-tip-sum-wrap"><span class="eu-info-pill eu-tip-cat-pill">${esc(tipCatOf(t.title))}</span><span>${esc(t.title)}</span></span>
          <span class="eu-acc-caret" aria-hidden="true">▾</span>
        </summary>
        <div class="eu-acc-body">
          <p class="eu-tip-acc-text">${esc(t.text)}</p>
        </div>
      </details>`).join("");

    const creditsHtml = (DATA.photoCredits || []).length ? `
      <section class="eu-info-card">
        <details class="eu-info-acc single">
          <summary><span>景點照片來源與 CC 授權清單（共 ${DATA.photoCredits.length} 張）</span><span class="eu-acc-caret" aria-hidden="true">▾</span></summary>
          <div class="eu-acc-body">
            <p style="margin-bottom:8px">以下為景點參考照來源與授權紀錄：</p>
            ${DATA.photoCredits.map(c => `<div class="eu-credit-row"><b>${esc(c.date)} ${esc(c.spot)}</b><span>${esc(c.author)}（${esc(c.license)}）</span></div>`).join("")}
          </div>
        </details>
      </section>` : "";

    const budgetCardHtml = guest
      ? `<section class="eu-info-card">
          <div class="eu-info-head">
            <div class="eu-info-hgroup">
              <span class="eu-info-eyebrow">TRIP BUDGET</span>
              <h2>預算與訂房金額</h2>
            </div>
            <span>訪客模式已隱藏</span>
          </div>
          <p class="eu-info-note-box">個人花費、實付訂房與機票明細已於訪客模式隱藏；景點官方門票參考價仍可於「車票住宿 → 門票預約」及每日行程筆記查看。</p>
        </section>`
      : `<section class="eu-info-card">
          <div class="eu-info-head">
            <div class="eu-info-hgroup">
              <span class="eu-info-eyebrow">TRIP BUDGET</span>
              <h2>預算總覽</h2>
            </div>
            <span>4 人共同＋中歐 2 人</span>
          </div>
          <div class="eu-bud-label">已確認／已付項目（4 人）</div>
          <div class="eu-bud-list">
            ${paidRows}
            <div class="eu-bud-row total"><span>已確認合計</span><b>${esc(DATA.budget.paidTotal)}</b></div>
          </div>
          <div class="eu-bud-label" style="margin-top:16px">待確認與當地預估</div>
          <div class="eu-bud-list">${estRows}</div>
          <p class="eu-info-note-box">${esc(DATA.budget.estNote)}</p>
          ${fullRows ? `
            <details class="eu-info-acc nested">
              <summary><span>展開完整費用分攤明細</span><span class="eu-acc-caret" aria-hidden="true">▾</span></summary>
              <div class="eu-acc-body">${fullRows}</div>
            </details>` : ""}
        </section>`;

    panelHtml = `
      ${budgetCardHtml}

      <section class="eu-info-card">
        <div class="eu-info-head">
          <div class="eu-info-hgroup">
            <span class="eu-info-eyebrow">WINTER &amp; TRANSIT GUIDE</span>
            <h2>歐洲冬季與交通常識</h2>
          </div>
          <span>共 ${(DATA.tips || []).length} 項 · 點擊展開</span>
        </div>
        <div class="eu-acc-group">${tipAccs}</div>
      </section>

      ${creditsHtml}

      <div class="eu-info-logout">
        <button type="button" class="eu-list-reset" onclick="if(confirm('登出後這支手機下次須重新輸入密碼，確定登出？'))forgetDevice()">${guest ? "切換密碼 · 登出訪客模式" : "登出 · 忘記這台裝置"}</button>
        <p>倫敦・巴塞隆納・巴黎・中歐四城 · 更新於 ${esc(DATA.updated)}</p>
      </div>`;
  }

  const infoTabsHtml = `
    <nav class="eu-info-tabs" role="tablist" aria-label="百寶袋分類">
      <button type="button" role="tab" aria-selected="${tab === "money"}" class="eu-info-tab ${tab === "money" ? "on" : ""}" onclick="setInfoTab('money')">匯率記帳</button>
      <button type="button" role="tab" aria-selected="${tab === "phrases"}" class="eu-info-tab ${tab === "phrases" ? "on" : ""}" onclick="setInfoTab('phrases')">會話發音</button>
      <button type="button" role="tab" aria-selected="${tab === "safety"}" class="eu-info-tab ${tab === "safety" ? "on" : ""}" onclick="setInfoTab('safety')">緊急安全</button>
      <button type="button" role="tab" aria-selected="${tab === "budget"}" class="eu-info-tab ${tab === "budget" ? "on" : ""}" onclick="setInfoTab('budget')">預算常識</button>
    </nav>`;

  $("#page-info").innerHTML = `
    <header class="eu-plan-head eu-list-top">
      <div class="eu-sky-title">
        <h1>旅途百寶袋</h1>
        <span class="eu-plan-meta">7 國 · 4 幣別</span>
      </div>
    </header>
    ${infoTabsHtml}
    <div class="eu-info-panel">${panelHtml}</div>`;
}

window.setInfoTab = t => { infoTab = t; renderInfo(); window.scrollTo({ top: 0 }); };
window.setConvCur = c => { convCur = c; renderInfo(); };
window.runConv = v => {
  convVal = v;
  const out = $("#conv-out");
  if (out) out.textContent = formatConvOutput(convCur, v);
};
window.setPhraseLang = l => { phraseLang = l; renderInfo(); };

/* ===== 旅途工具：共用面板控制器 ===== */
let activePanel = null;
let panelOpener = null;

function openPanel(kind, render) {
  if (activePanel === kind) { render(); return; }
  if (activePanel) closePanelDom();
  panelOpener = document.activeElement;
  activePanel = kind;
  const s = document.getElementById(kind + "sheet");
  if (s) s.hidden = false;
  document.getElementById("app").inert = true;
  document.getElementById("tabbar").inert = true;
  document.body.style.overflow = "hidden";
  history.pushState({ panel: kind }, "");
  render();
}
function closePanelDom() {
  if (!activePanel) return;
  const s = document.getElementById(activePanel + "sheet");
  if (s) s.hidden = true;
  activePanel = null;
  document.body.style.overflow = "";
  document.getElementById("app").inert = false;
  document.getElementById("tabbar").inert = false;
  if (panelOpener && panelOpener.isConnected) panelOpener.focus({ preventScroll: true });
}
window.closePanel = function () {
  if (!activePanel) return;
  if (history.state && history.state.panel) history.back();
  else closePanelDom();
};

let toolsOpen = false;
let openFloatKey = null;

function ensureScrim() {
  let scrim = document.getElementById("tm-scrim");
  if (!scrim) {
    scrim = document.createElement("div");
    scrim.id = "tm-scrim";
    scrim.addEventListener("click", () => {
      closeTools();
      closeFloatSwitch();
    });
    document.body.appendChild(scrim);
  }
  return scrim;
}

function openTools() {
  const fab = document.getElementById("tm-fab"), opts = document.getElementById("tm-options");
  if (!fab || !opts) return;
  closeFloatSwitch();
  toolsOpen = true;
  opts.hidden = false;
  fab.setAttribute("aria-expanded", "true");
  ensureScrim().hidden = false;
}
function closeTools() {
  toolsOpen = false;
  const fab = document.getElementById("tm-fab"), opts = document.getElementById("tm-options"), scrim = document.getElementById("tm-scrim");
  if (opts) opts.hidden = true;
  if (fab) fab.setAttribute("aria-expanded", "false");
  if (scrim && !openFloatKey) scrim.hidden = true;
}

function closeFloatSwitch() {
  openFloatKey = null;
  document.querySelectorAll("[data-fsw-opts]").forEach(el => { el.hidden = true; });
  document.querySelectorAll("[data-fsw-fab]").forEach(el => { el.setAttribute("aria-expanded", "false"); });
  const scrim = document.getElementById("tm-scrim");
  if (scrim && !toolsOpen) scrim.hidden = true;
}
window.closeFloatSwitch = closeFloatSwitch;
window.toggleFloatSwitch = function (key) {
  if (openFloatKey === key) {
    closeFloatSwitch();
    return;
  }
  closeTools();
  closeFloatSwitch();
  const fab = document.getElementById("fsw-" + key + "-fab");
  const opts = document.getElementById("fsw-" + key + "-opts");
  if (!fab || !opts) return;
  openFloatKey = key;
  opts.hidden = false;
  fab.setAttribute("aria-expanded", "true");
  ensureScrim().hidden = false;
};
function renderFloatSwitch(key, items) {
  const active = items.find(x => x.active) || items[0];
  const optsHtml = items.map(it => `
    <button type="button" class="tm-opt ${it.active ? "active" : ""}" role="menuitemradio" aria-checked="${!!it.active}" onclick="closeFloatSwitch();${it.onclick}">
      ${it.icon}
      <span>${esc(it.label)}</span>
      ${it.active ? `<svg class="eu-fsw-chk" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>` : ""}
    </button>`).join("");
  return `
    <div class="toolmenu eu-fsw" id="fsw-${key}">
      <div class="tm-options" id="fsw-${key}-opts" data-fsw-opts role="menu" aria-label="切換分類" hidden>${optsHtml}</div>
      <button type="button" class="food-fab tm-fab" id="fsw-${key}-fab" data-fsw-fab onclick="toggleFloatSwitch('${key}')" aria-haspopup="menu" aria-expanded="false" aria-controls="fsw-${key}-opts">
        ${active.icon}
        <span>${esc(active.label)}</span>
        <svg class="eu-fsw-chev" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="18 15 12 9 6 15"/></svg>
      </button>
    </div>`;
}
window.closeTools = closeTools;
window.toggleTools = function () { toolsOpen ? closeTools() : openTools(); };
window.toolPick = function (kind) {
  closeTools();
  if (kind === "map") openDayMap();
  else if (kind === "mart") openMart();
  else if (kind === "food") openFood();
  else if (kind === "toilet") openToilet();
  else if (kind === "todo") openTodo();
  else if (kind === "lottery" && typeof openLottery === "function") openLottery();
  else if (kind === "swap" && typeof openSwap === "function") openSwap();
};

/* ===== 距離與歐洲城市判斷 ===== */
function haversineM(lat1, lng1, lat2, lng2) {
  const R = 6371000, toR = d => d * Math.PI / 180;
  const dLat = toR(lat2 - lat1), dLng = toR(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toR(lat1)) * Math.cos(toR(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}
function fmtDist(m) {
  if (m < 1000) return Math.round(m) + "m · 步行約 " + Math.max(1, Math.ceil(m / 75)) + " 分";
  const km = m / 1000;
  return (km < 10 ? km.toFixed(1) : Math.round(km)) + "km · 車程約 " + Math.max(3, Math.ceil(km / 22 * 60)) + " 分";
}
const inEurope = (lat, lng) => lat > 35 && lat < 60 && lng > -10 && lng < 25;
function detectEuCity(lat, lng) {
  if (typeof lng === "number" && lng > 17.5) return "bud";
  if (typeof lng === "number" && lng < 1) return "lon";
  if (lat < 43.5) return "bcn";
  if (typeof lng === "number" && lng < 6) return "par";
  if (lat > 49.3) return "prg";
  if (typeof lng === "number" && lng < 14.2) return "szg";
  return "vie";
}
const CITY_NAME = {
  lon: `${ICO.lon} 倫敦`,
  bcn: `${ICO.bcn} 巴塞隆納`,
  par: `${ICO.par} 巴黎`,
  bud: `${ICO.bud} 布達佩斯`,
  vie: `${ICO.vie} 維也納`,
  szg: `${ICO.szg} 薩爾斯堡`,
  prg: `${ICO.prg} 布拉格`
};
const ALL_CITIES = [
  { k: "all", lbl: "全部", ico: "" },
  { k: "lon", lbl: "倫敦", ico: ICO.lon },
  { k: "bcn", lbl: "巴塞", ico: ICO.bcn },
  { k: "par", lbl: "巴黎", ico: ICO.par },
  { k: "bud", lbl: "布達佩斯", ico: ICO.bud },
  { k: "vie", lbl: "維也納", ico: ICO.vie },
  { k: "szg", lbl: "薩爾斯堡", ico: ICO.szg },
  { k: "prg", lbl: "布拉格", ico: ICO.prg }
];
function cityFilterChips(selected, fnName, items) {
  return ALL_CITIES.map(c => {
    const cnt = c.k === "all" ? items.length : items.filter(x => x.city === c.k).length;
    if (c.k !== "all" && !cnt) return "";
    return `<button type="button" class="chip ${selected === c.k ? "on" : ""}" onclick="${fnName}('${c.k}')">${c.ico ? c.ico + " " : ""}${c.lbl} ${cnt}</button>`;
  }).join("");
}

/* ===== 附近超市選擇面板 ===== */
let martState = { city: "all" };
function allSupermarkets() {
  const mainMarts = (DATA.hotels || []).flatMap(h => (h.supermarkets || []).map(m => Object.assign({}, m, {
    city: h.cityClass,
    hotelName: h.name,
    isDraft: false
  })));
  const ceMarts = ((DATA.centralEurope && DATA.centralEurope.hotelsDraft) || []).flatMap(h => (h.supermarkets || []).map(m => {
    const booked = !!(h.status && /已/.test(h.status));
    return Object.assign({}, m, {
      city: h.cityClass,
      hotelName: h.name || (h.city + "｜" + h.zone + (booked ? "" : "（待訂建議區）")),
      isDraft: !booked
    });
  }));
  return [...mainMarts, ...ceMarts];
}
function ensureMartSheet() {
  let sheet = document.getElementById("martsheet");
  if (sheet) return sheet;
  sheet = document.createElement("div");
  sheet.id = "martsheet";
  sheet.hidden = true;
  document.body.appendChild(sheet);
  sheet.addEventListener("click", e => {
    const cp = e.target.closest("[data-copymart]");
    if (cp) { copyTxt(cp.dataset.copymart); return; }
    if (e.target === sheet) closePanel();
  });
  return sheet;
}
window.openMart = function (city) {
  ensureMartSheet();
  if (city) {
    martState.city = city;
  } else {
    const day = activeDay();
    martState.city = (day && day.cityClass && day.cityClass !== "tpe") ? day.cityClass : "all";
  }
  openPanel("mart", renderMart);
};
window.setMartCity = c => { martState.city = c; renderMart(); };

function renderMart() {
  const sheet = document.getElementById("martsheet");
  if (!sheet || sheet.hidden) return;
  const all = allSupermarkets();
  const list = all.filter(m => martState.city === "all" || m.city === martState.city);
  const cards = list.map(m => `
    <div class="fcard">
      <div class="fc-top"><span class="fc-name">${ICO.cart} ${esc(m.name)}</span><span class="fc-dist">${esc(m.walk)}</span></div>
      <div class="fc-type"><span class="badge ${m.city}">${CITY_NAME[m.city] || m.city}</span> <span class="badge gold">${esc(m.type)}</span></div>
      <div class="fc-meta" style="margin-top:4px">${ICO.home} ${m.isDraft ? "對應建議區" : "對應住宿"}：<b>${esc(m.hotelName)}</b></div>
      <div class="fc-meta">${ICO.clock} 營業時間：${esc(m.hours)}</div>
      <div class="fc-dishes"><b>${ICO.heart} 好買推薦</b>${esc(m.best)}</div>
      <div class="fc-addr">${ICO.pin} ${esc(m.addr)}</div>
      <div class="btnrow">
        <a class="abtn primary" target="_blank" rel="noopener" href="${mapUrl(m.mapq || m.addr)}">${ICO.map} <span>Google 導航</span></a>
        <button class="abtn" type="button" data-copymart="${esc(m.addr)}">${ICO.copy} <span>複製地址</span></button>
      </div>
    </div>`).join("");

  sheet.innerHTML = `
    <div class="fs-panel" role="dialog" aria-modal="true" aria-label="附近超市選擇">
      <div class="fs-head">
        <div><span class="eyebrow">${ICO.sparkle} SUPERMARKET PICKER ${ICO.sparkle}</span><div class="fs-title">${ICO.cart} 住宿周邊超市任你選</div></div>
        <button class="fs-close" onclick="closePanel()" aria-label="關閉">${ICO.close}</button>
      </div>
      <div class="fs-center">${ICO.bulb} 已整理英西法＋中歐四城住宿周邊超市與營業時間，奧地利留意週日車站門市有開！</div>
      <div class="fs-chip-label">篩選城市</div>
      <div class="fs-chips sub-chips" aria-label="篩選城市">${cityFilterChips(martState.city, "setMartCity", all)}</div>
      <div class="fs-list">${cards}</div>
    </div>`;
  sheet.querySelector(".fs-close").focus({ preventScroll: true });
}

function defaultCenterIdx() {
  const { date } = tripNow();
  const day = $("#page-plan").classList.contains("active") ? activeDay() : allTripDays().find(d => d.date === date);
  if (!day) return 0;
  const idx = (DATA.foodCenters || []).findIndex(fc => fc.city === day.cityClass);
  return idx >= 0 ? idx : 0;
}

/* ===== 附近美食 ===== */
let foodState = { center: null, centerIdx: null, city: "all", note: "" };
let foodList = [];
let foodDay = null;

function ensureFoodSheet() {
  let sheet = document.getElementById("foodsheet");
  if (sheet) return sheet;
  sheet = document.createElement("div");
  sheet.id = "foodsheet";
  sheet.hidden = true;
  document.body.appendChild(sheet);
  sheet.addEventListener("click", e => {
    const cp = e.target.closest("[data-copyaddr]");
    if (cp) { copyText(foodList[+cp.dataset.copyaddr].addr, "餐廳地址已複製！"); return; }
    if (e.target === sheet) closePanel();
  });
  return sheet;
}
window.openFood = function () {
  ensureFoodSheet();
  const day = activeDay();
  const key = (isCeDay(day) ? "ce:" : "main:") + day.date;
  if (foodState.centerIdx === null || foodDay !== key) {
    setFoodCenterIdx(defaultCenterIdx(), true);
    foodDay = key;
  }
  openPanel("food", renderFood);
};
function tryLocateFood() {
  if (!("geolocation" in navigator)) { foodState.note = "此裝置不支援定位，已切換為參考地點"; renderFood(); return; }
  foodState.note = "正在抓你的定位…";
  renderFood();
  navigator.geolocation.getCurrentPosition(pos => {
    const lat = pos.coords.latitude, lng = pos.coords.longitude;
    if (inEurope(lat, lng)) {
      foodState.center = { label: "目前位置", lat, lng };
      foodState.centerIdx = -2;
      foodState.city = detectEuCity(lat, lng);
      foodState.note = "";
    } else {
      foodState.note = "目前還不在歐洲境內，已幫你切換為當日城市參考點囉！";
    }
    renderFood();
  }, () => {
    foodState.note = "未取得定位權限，已幫你切換為當日城市參考點囉！";
    renderFood();
  }, { enableHighAccuracy: false, timeout: 6000, maximumAge: 120000 });
}
window.relocateFood = () => { tryLocateFood(); };
window.setFoodCenterIdx = (i, silent) => {
  foodState.centerIdx = i;
  foodState.center = DATA.foodCenters[i];
  foodState.city = DATA.foodCenters[i].city;
  foodState.note = "";
  if (!silent) renderFood();
};
window.setFoodCity = c => { foodState.city = c; renderFood(); };

function renderFood() {
  const sheet = document.getElementById("foodsheet");
  if (!sheet || sheet.hidden) return;
  const focused = sheet.contains(document.activeElement) ? document.activeElement.getAttribute("onclick") : null;
  const st = foodState, c = st.center;
  foodList = DATA.food
    .filter(f => st.city === "all" || f.city === st.city)
    .map(f => {
      const hasExact = !f.approxCoords && typeof f.lat === "number" && typeof f.lng === "number";
      return Object.assign({}, f, { dist: hasExact ? haversineM(c.lat, c.lng, f.lat, f.lng) : null });
    })
    .sort((a, b) => {
      if (a.dist == null && b.dist == null) return 0;
      if (a.dist == null) return 1;
      if (b.dist == null) return -1;
      return a.dist - b.dist;
    });

  const chips = [
    `<button class="chip ${st.centerIdx === -2 ? "on" : ""}" onclick="relocateFood()">${ICO.pin} ${st.centerIdx === -2 ? "目前位置" : "用我的位置"}</button>`,
    ...DATA.foodCenters.map((cc, i) => `<button class="chip ${st.centerIdx === i ? "on" : ""}" onclick="setFoodCenterIdx(${i})">${esc(cc.label)}</button>`)
  ].join("");

  window._currentFoodList = foodList;
  const cards = foodList.map((f, i) => `
    <div class="fcard">
      <div class="fc-top"><span class="fc-name">${ICO.food} ${esc(f.name)}</span><span class="fc-dist">${f.dist == null ? "定位待確認 · 地址導航" : fmtDist(f.dist)}</span></div>
      <div class="fc-type"><span class="badge ${f.city}">${CITY_NAME[f.city] || f.city}</span> <span class="badge gold">${esc(f.type)}</span></div>
      ${f.hours ? `<div class="fc-meta" style="margin-top:4px">${ICO.clock} ${esc(f.hours)}</div>` : ""}
      <div class="fc-dishes"><b>${ICO.heart} 必點</b>${esc(f.dishes)}</div>
      ${f.note ? `<div style="font-size:13px;color:var(--gold-deep);font-weight:700;margin-top:6px">${ICO.bulb} ${esc(f.note)}</div>` : ""}
      <div class="fc-addr">${ICO.pin} ${esc(f.addr)}</div>
      <div class="btnrow">
        <a class="abtn primary" target="_blank" rel="noopener" href="${(f.dist == null && (f.gmapsUrl || f.addr)) ? esc(f.gmapsUrl || mapUrl(f.addr)) : `https://www.google.com/maps/dir/?api=1&destination=${f.lat},${f.lng}`}">${ICO.map} <span>Google 導航</span></a>
        <button type="button" class="abtn" onclick="openShowCardFromFood(${i})"><span>給對方看</span></button>
        ${f.bookUrl ? `<a class="abtn" target="_blank" rel="noopener" href="${esc(f.bookUrl)}"><span>線上訂位 ↗</span></a>` : ""}
        <button class="abtn" data-copyaddr="${i}">${ICO.copy} <span>複製地址</span></button>
      </div>
    </div>`).join("");

  sheet.innerHTML = `
    <div class="fs-panel" role="dialog" aria-modal="true" aria-label="附近美食">
      <div class="fs-head">
        <div><span class="eyebrow">${ICO.sparkle} YUMMY IN EUROPE ${ICO.sparkle}</span><div class="fs-title">${ICO.food} 附近有什麼好吃的？</div></div>
        <button class="fs-close" onclick="closePanel()" aria-label="關閉">${ICO.close}</button>
      </div>
      ${st.note ? `<div class="fs-note">${esc(st.note)}</div>` : ""}
      <div class="fs-center">${ICO.pin} 距離計算基準：<b>${esc(c.label)}</b></div>
      <div class="fs-chip-label">距離計算基準</div>
      <div class="fs-chips">${chips}</div>
      <div class="fs-chip-label">篩選城市</div>
      <div class="fs-chips sub-chips" aria-label="篩選城市">${cityFilterChips(st.city, "setFoodCity", DATA.food)}</div>
      <div class="fs-list">${cards || '<div class="card">這個城市還沒有美食資料，試試其他城市。</div>'}</div>
    </div>`;
  const nextFocus = focused && [...sheet.querySelectorAll("button[onclick]")].find(el => el.getAttribute("onclick") === focused);
  (nextFocus || sheet.querySelector(".fs-close")).focus({ preventScroll: true });
}

/* ===== 附近廁所 ===== */
let toiletState = { center: null, centerIdx: null, city: "all", cat: "all", note: "" };
let toiletList = [];
let toiletDay = null;

const TOILET_GROUPS = [
  ["博物館美術館", /博物|美術|聖家堂|巴特婁|倫敦塔|修道院/],
  ["商場百貨", /百貨|商場|購物|市場/],
  ["公園景點", /公園|景點|廣場|聖母院|聖心堂|迪士尼/],
  ["交通站", /車站|高鐵|火車|地鐵|機場/]
];
function toiletGroup(cat) {
  cat = cat || "";
  for (const [name, re] of TOILET_GROUPS) if (re.test(cat)) return name;
  return "其他";
}

function ensureToiletSheet() {
  let sheet = document.getElementById("toiletsheet");
  if (sheet) return sheet;
  sheet = document.createElement("div");
  sheet.id = "toiletsheet";
  sheet.hidden = true;
  document.body.appendChild(sheet);
  sheet.addEventListener("click", e => {
    const cp = e.target.closest("[data-copyaddr]");
    if (cp) { const t = toiletList[+cp.dataset.copyaddr]; if (t && t.addr) copyText(t.addr, "地址已複製！"); return; }
    if (e.target === sheet) closePanel();
  });
  return sheet;
}
window.openToilet = function () {
  ensureToiletSheet();
  const day = activeDay();
  const key = (isCeDay(day) ? "ce:" : "main:") + day.date;
  if (toiletState.centerIdx === null || toiletDay !== key) {
    setToiletCenterIdx(defaultCenterIdx(), true);
    toiletDay = key;
  }
  openPanel("toilet", renderToilet);
};
function tryLocateToilet() {
  if (!("geolocation" in navigator)) { toiletState.note = "此裝置不支援定位，已切換為參考地點"; renderToilet(); return; }
  toiletState.note = "正在抓你的定位…";
  renderToilet();
  navigator.geolocation.getCurrentPosition(pos => {
    const lat = pos.coords.latitude, lng = pos.coords.longitude;
    if (inEurope(lat, lng)) {
      toiletState.center = { label: "目前位置", lat, lng };
      toiletState.centerIdx = -2;
      toiletState.city = detectEuCity(lat, lng);
      toiletState.cat = "all";
      toiletState.note = "";
    } else {
      toiletState.note = "目前還不在歐洲境內，已幫你切換為當日城市參考點囉！";
    }
    renderToilet();
  }, () => {
    toiletState.note = "未取得定位權限，已幫你切換為當日城市參考點囉！";
    renderToilet();
  }, { enableHighAccuracy: false, timeout: 6000, maximumAge: 120000 });
}
window.relocateToilet = () => { tryLocateToilet(); };
window.setToiletCenterIdx = (i, silent) => {
  toiletState.centerIdx = i;
  toiletState.center = DATA.foodCenters[i];
  toiletState.city = DATA.foodCenters[i].city;
  toiletState.cat = "all";
  toiletState.note = "";
  if (!silent) renderToilet();
};
window.setToiletCity = c => { toiletState.city = c; toiletState.cat = "all"; renderToilet(); };
window.setToiletCat = g => { toiletState.cat = g; renderToilet(); };

function renderToilet() {
  const sheet = document.getElementById("toiletsheet");
  if (!sheet || sheet.hidden) return;
  const focused = sheet.contains(document.activeElement) ? document.activeElement.getAttribute("onclick") : null;
  const st = toiletState, c = st.center;
  const toilets = (DATA.toilets || []);

  const cityList = toilets.filter(t => st.city === "all" || t.city === st.city);
  const present = cityList.map(t => toiletGroup(t.cat));
  const groups = [...TOILET_GROUPS.map(g => g[0]), "其他"].filter(g => present.includes(g));
  if (!groups.includes(st.cat)) st.cat = "all";

  toiletList = cityList
    .filter(t => st.cat === "all" || toiletGroup(t.cat) === st.cat)
    .map(t => Object.assign({}, t, { dist: haversineM(c.lat, c.lng, t.lat, t.lng) }))
    .sort((a, b) => a.dist - b.dist);

  const chips = [
    `<button class="chip ${st.centerIdx === -2 ? "on" : ""}" onclick="relocateToilet()">${ICO.pin} ${st.centerIdx === -2 ? "目前位置" : "用我的位置"}</button>`,
    ...DATA.foodCenters.map((cc, i) => `<button class="chip ${st.centerIdx === i ? "on" : ""}" onclick="setToiletCenterIdx(${i})">${esc(cc.label)}</button>`)
  ].join("");

  const catChips = groups.length ? [
    `<button class="chip ${st.cat === "all" ? "on" : ""}" onclick="setToiletCat('all')">全部類別</button>`,
    ...groups.map(g => `<button class="chip ${st.cat === g ? "on" : ""}" onclick="setToiletCat('${g}')">${esc(g)}</button>`)
  ].join("") : "";

  const cards = toiletList.map((t, i) => {
    const meta = [t.fee, t.hours].filter(Boolean).join(" · ");
    const where = [t.area, t.addr].filter(Boolean).join(" · ");
    return `
    <div class="fcard">
      <div class="fc-top"><span class="fc-name">${ICO.toilet} ${esc(t.name)}</span><span class="fc-dist">${fmtDist(t.dist)}</span></div>
      <div class="fc-type"><span class="badge ${t.city}">${CITY_NAME[t.city] || t.city}</span> <span class="badge gold">${esc(t.cat || "洗手間")}</span></div>
      ${meta ? `<div class="fc-meta">${ICO.coin} ${esc(meta)}</div>` : ""}
      ${t.note ? `<div class="fc-dishes"><b>${ICO.bulb} 攻略</b>${esc(t.note)}</div>` : ""}
      ${where ? `<div class="fc-addr">${ICO.pin} ${esc(where)}</div>` : ""}
      <div class="btnrow">
        <a class="abtn primary" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=${t.lat},${t.lng}">${ICO.map} <span>Google 導航</span></a>
        ${t.addr ? `<button class="abtn" data-copyaddr="${i}">${ICO.copy} <span>複製地址</span></button>` : ""}
      </div>
    </div>`;
  }).join("");

  const isAndroid = /Android/i.test(navigator.userAgent || "");
  const gmapsToiletUrl = `https://www.google.com/maps/search/public+toilet/@${c.lat},${c.lng},16z`;
  const flushHref = isAndroid
    ? "intent://#Intent;package=com.jrustonapps.flush;S.browser_fallback_url=https%3A%2F%2Fplay.google.com%2Fstore%2Fapps%2Fdetails%3Fid%3Dcom.jrustonapps.flush;end"
    : "https://apps.apple.com/app/flush-toilet-finder-map/id955254529";
  const flushExtHtml = `
    <div class="fcard" style="margin-top:8px">
      <div class="fc-top"><span class="fc-name">清單裡沒有更近的？查周邊更多公廁</span></div>
      <div class="fc-dishes" style="margin-top:4px">Google Maps 會以「${esc(c.label)}」周邊即時搜尋；Android 可直接開啟 Flush，iPhone 會先導向 App Store 頁面。</div>
      <div class="btnrow">
        <a class="abtn primary" target="_blank" rel="noopener" href="${esc(gmapsToiletUrl)}">${ICO.map} <span>Google Maps 搜附近公廁</span></a>
        <a class="abtn" ${isAndroid ? "" : 'target="_blank" rel="noopener"'} href="${esc(flushHref)}"><span>開啟 Flush App ↗</span></a>
      </div>
    </div>`;

  sheet.innerHTML = `
    <div class="fs-panel" role="dialog" aria-modal="true" aria-label="附近廁所">
      <div class="fs-head">
        <div><span class="eyebrow">${ICO.sparkle} RESTROOM RESCUE ${ICO.sparkle}</span><div class="fs-title">${ICO.toilet} 附近哪裡有乾淨廁所？</div></div>
        <button class="fs-close" onclick="closePanel()" aria-label="關閉">${ICO.close}</button>
      </div>
      ${st.note ? `<div class="fs-note">${esc(st.note)}</div>` : ""}
      <div class="fs-center">${ICO.pin} 距離計算基準：<b>${esc(c.label)}</b></div>
      <div class="fs-chip-label">距離計算基準</div>
      <div class="fs-chips">${chips}</div>
      <div class="fs-chip-label">篩選城市</div>
      <div class="fs-chips sub-chips" aria-label="篩選城市">${cityFilterChips(st.city, "setToiletCity", toilets)}</div>
      ${catChips ? `<div class="fs-chip-label">場地類別</div><div class="fs-chips sub-chips fs-catchips">${catChips}</div>` : ""}
      <div class="fs-list">${cards || '<div class="card">這個範圍還沒整理廁所資料。</div>'}${flushExtHtml}</div>
    </div>`;
  const nextFocus = focused && [...sheet.querySelectorAll("button[onclick]")].find(el => el.getAttribute("onclick") === focused);
  (nextFocus || sheet.querySelector(".fs-close")).focus({ preventScroll: true });
}

/* ===== 每日待辦 ===== */
let todoData = DATA.todos || [];
function todoKey(dayLabel, it) { return "eu_todo_" + dayLabel + "_" + (it.code || it.text); }

function ensureTodoSheet() {
  let sheet = document.getElementById("todosheet");
  if (sheet) return sheet;
  sheet = document.createElement("div");
  sheet.id = "todosheet";
  sheet.hidden = true;
  document.body.appendChild(sheet);
  sheet.addEventListener("click", e => {
    const chk = e.target.closest("[data-todokey]");
    if (chk) {
      const k = chk.getAttribute("data-todokey");
      const next = !store.get(k, false);
      store.set(k, next);
      renderTodo();
      return;
    }
    if (e.target === sheet) closePanel();
  });
  return sheet;
}
window.openTodo = function () {
  ensureTodoSheet();
  openPanel("todo", renderTodo);
};

function renderTodo() {
  const sheet = document.getElementById("todosheet");
  if (!sheet || sheet.hidden) return;
  const focusedKey = sheet.contains(document.activeElement) ? document.activeElement.getAttribute("data-todokey") : null;
  const wasClose = sheet.contains(document.activeElement) && document.activeElement.classList.contains("fs-close");
  const day = typeof getEffectiveDay === "function" ? getEffectiveDay(activeDay()) : activeDay();
  const isCe = isCeDay(day);
  const ce = DATA.centralEurope || {};
  const md = day.date.slice(5).replace("-", "/");
  const items = (todoData || []).filter(t => t.day === day.label);
  const done = items.filter(it => store.get(todoKey(day.label, it), false)).length;

  const rows = items.map(it => {
    const key = todoKey(day.label, it);
    const v = store.get(key, false);
    return `<button type="button" class="chk todo-chk ${v ? "done" : ""}" role="checkbox" aria-checked="${v}" data-todokey="${esc(key)}">
      <span class="box" aria-hidden="true">${v ? ICO.check : ""}</span>
      <span class="txt">${esc(it.text)}${it.note ? `<small class="todo-note">${esc(it.note)}</small>` : ""}</span></button>`;
  }).join("");

  sheet.innerHTML = `
    <div class="fs-panel" role="dialog" aria-modal="true" aria-label="今日提醒與待辦">
      <div class="fs-head">
        <div>
          <span class="eyebrow">DAILY BRIEFING &amp; TASKS</span>
          <div class="fs-title">${esc(day.label)}（${esc(md)}）· ${esc(cleanUiText(day.city))}</div>
        </div>
        <button class="fs-close" onclick="closePanel()" aria-label="關閉">${ICO.close}</button>
      </div>
      <div class="fs-list td-list" style="padding-top:4px">
        ${(DATA.research && DATA.research.solar && DATA.research.solar[day.label]) ? (() => { const sl = DATA.research.solar[day.label]; return `<div class="eu-sheet-block"><h3>冬季日照與黃金時刻</h3><p>晨藍調 ${esc(sl.mBlue)} · 日出 ${esc(sl.rise)} · 早黃金 ${esc(sl.mGold)}｜晚黃金 ${esc(sl.eGold)} · 日落 ${esc(sl.set)} · 晚藍調 ${esc(sl.eBlue)}（日照 ${esc(sl.daylight)}）</p></div>`; })() : ""}
        ${day.note ? `<div class="eu-sheet-block"><h3>當日提醒</h3><p>${esc(day.note)}</p></div>` : ""}
        ${day.rain || (DATA.research && DATA.research.rainAlts && DATA.research.rainAlts[day.label] && DATA.research.rainAlts[day.label].length) ? `
          <div class="eu-sheet-block rain">
            <h3>雨天備案</h3>
            ${day.rain ? `<p>${esc(day.rain)}</p>` : ""}
            ${(DATA.research && DATA.research.rainAlts && DATA.research.rainAlts[day.label] && DATA.research.rainAlts[day.label].length) ? `
              <ul style="margin:6px 0 0;padding-left:18px;font-size:13px;line-height:1.55;color:var(--ink-soft)">
                ${DATA.research.rainAlts[day.label].map(a => typeof a === "string" ? `<li>${esc(a)}</li>` : `<li><b>${esc(a.name)}</b>（約 ${esc(String(a.min || 45))} 分${a.free ? " · 免費" : ""}）${a.note ? " — " + esc(a.note) : ""}</li>`).join("")}
              </ul>` : ""}
          </div>` : ""}
        ${(isCe && day.label === "D33" && ce.taxNote) ? `<div class="eu-sheet-block tax"><h3>離境與退稅說明</h3><p>${esc(ce.taxNote)}</p></div>` : ""}
        <div class="eu-todo-head">
          <h3>今日待辦</h3>
          ${items.length ? `<span><b>${done}</b> / ${items.length}</span>` : ""}
        </div>
        <div class="eu-todo-group">${items.length ? rows : `<div class="eu-todo-empty">本日無額外待辦事項</div>`}</div>
      </div>
    </div>`;
  let nextFocus = null;
  if (focusedKey) nextFocus = [...sheet.querySelectorAll("[data-todokey]")].find(el => el.getAttribute("data-todokey") === focusedKey);
  if (!nextFocus && !wasClose) nextFocus = sheet.querySelector("[data-todokey]");
  (nextFocus || sheet.querySelector(".fs-close")).focus({ preventScroll: true });
}

/* ===== 面板共同：焦點陷阱 + Esc ===== */
document.addEventListener("keydown", e => {
  if (e.key === "Escape" && toolsOpen && !activePanel) { e.preventDefault(); closeTools(); return; }
  const sheet = activePanel ? document.getElementById(activePanel + "sheet") : null;
  if (!sheet || sheet.hidden) return;
  if (e.key === "Escape") { e.preventDefault(); closePanel(); return; }
  if (e.key !== "Tab") return;
  const items = [...sheet.querySelectorAll('button, a[href], input, [tabindex="0"]')].filter(el => !el.disabled);
  if (!items.length) return;
  const first = items[0], last = items[items.length - 1];
  if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
  else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
});

document.addEventListener("click", e => {
  const zoom = e.target.closest("[data-zoom-src]");
  if (zoom) {
    const grid = zoom.closest(".ev-ref-grid");
    if (grid) {
      const nodes = [...grid.querySelectorAll("[data-zoom-src]")];
      const gallery = nodes.map(n => ({ src: n.dataset.zoomSrc, cap: n.dataset.zoomCap || "", mapq: n.dataset.zoomMapq || "" }));
      const idx = Math.max(0, nodes.indexOf(zoom));
      openFullIllusMap(zoom.dataset.zoomSrc, zoom.dataset.zoomCap || "圖片預覽", gallery, idx);
    } else {
      openFullIllusMap(zoom.dataset.zoomSrc, zoom.dataset.zoomCap || "圖片預覽");
    }
    return;
  }
  const button = e.target.closest("[data-place]");
  if (button) copyTxt(button.dataset.place);
});
document.addEventListener("keydown", e => {
  if (e.key !== "Enter" && e.key !== " ") return;
  const el = e.target.closest('[role="button"][tabindex="0"]');
  if (el) {
    e.preventDefault();
    el.click();
  }
});

/* ===== router ===== */
const PAGES = { home: renderHome, plan: renderPlan, orders: renderOrders, list: renderList, info: renderInfo };
const pageScroll = {};
const pageDetails = {};
function go(tab, arg, fromHistory = false) {
  if (!PAGES[tab]) tab = "home";
  if (toolsOpen) closeTools();
  if (openFloatKey) closeFloatSwitch();
  const oldPage = document.querySelector(".page.active");
  if (oldPage) {
    const oldTab = oldPage.id.slice(5);
    pageScroll[oldTab] = window.scrollY;
    pageDetails[oldTab] = [...oldPage.querySelectorAll("details")].map(el => el.open);
  }
  if (oldPage && oldPage.id === "page-" + tab && arg === undefined && !fromHistory) return;
  if (oldPage && oldPage.id === "page-plan" && tab !== "plan") {
    cleanupSkyController();
    clearSkyPreviewStyles();
  }
  if (tab === "plan" && typeof arg === "number") setActiveSelIdx(arg);
  if (tab === "orders" && typeof arg === "string") {
    const map = { "sec-fl": "fl", "sec-ho": "ho", "sec-ce": "ho", "sec-rs": "rs", fl: "fl", ho: "ho", ce: "ho", rs: "rs" };
    if (map[arg]) ordersTab = map[arg];
  }
  if (tab === "list" && typeof arg === "number") listMode = arg;
  document.querySelectorAll(".page").forEach(p => p.classList.remove("active"));
  document.querySelectorAll("#tabbar .tab").forEach(t => {
    t.classList.toggle("active", t.dataset.tab === tab);
    if (t.dataset.tab === tab) t.setAttribute("aria-current", "page"); else t.removeAttribute("aria-current");
  });
  $("#page-" + tab).classList.add("active");
  PAGES[tab]();
  if (arg === undefined && tab !== "orders" && pageDetails[tab]) {
    document.querySelectorAll("#page-" + tab + " details").forEach((el, i) => { el.open = !!pageDetails[tab][i]; });
  }
  if (typeof arg === "string" && document.getElementById(arg)) {
    document.getElementById(arg).scrollIntoView({ block: "start" });
  } else {
    window.scrollTo({ top: arg === undefined ? (pageScroll[tab] || 0) : 0 });
  }
  if (!fromHistory && location.hash !== "#" + tab) history.pushState(null, "", "#" + tab);
}
window.go = go;
window.addEventListener("popstate", () => {
  if (activePanel) { closePanelDom(); return; }
  closeTools();
  closeFloatSwitch();
  go(location.hash.slice(1), undefined, true);
});
document.querySelectorAll("#tabbar .tab").forEach(t => t.addEventListener("click", () => go(t.dataset.tab)));

/* ===== init ===== */
let swReady = false;
if ("caches" in window) {
  caches.keys().then(keys => keys.filter(k => k.startsWith("europe-trip-2027-") && k !== "europe-trip-2027-v75").forEach(k => caches.delete(k))).catch(() => {});
}
if ("serviceWorker" in navigator && location.protocol !== "file:") {
  navigator.serviceWorker.register("sw.js?v=75").then(reg => { reg.update(); return navigator.serviceWorker.ready; }).then(() => { swReady = true; updateOfflineNote(); }).catch(() => {});
}
window.addEventListener("online", updateOfflineNote);
window.addEventListener("offline", updateOfflineNote);

const initTab = (location.hash || "#home").slice(1);
const ti = todayDayIndex();
if (ti >= 0) selDay = ti;
history.replaceState(null, "", "#" + (PAGES[initTab] ? initTab : "home"));
go(PAGES[initTab] ? initTab : "home", undefined, true);

setInterval(() => {
  const active = document.querySelector(".page.active");
  if (!active) return;
  if (active.id === "page-home" && tripPhase() === "during") renderHome();
}, 60000);

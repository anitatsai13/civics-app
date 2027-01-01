// ===== 自然科學習網 × AI 專屬家教刷題王 整合引擎 =====
(function () {
  "use strict";

  const BOOK_DEFS = [
    { id: "b1", label: "國一上（第 1 冊）", badge: "國一上", desc: "個人、家庭與校園社區：人性尊嚴、性別平等、家庭親屬、校園參與與社區部落。", enabled: true },
    { id: "b2", label: "國一下（第 2 冊）", badge: "國一下", desc: "社會生活與福利：公民德性、志願結社、多元文化、社會規範、公平正義與社會福利。", enabled: true },
    { id: "b3", label: "國二上（第 3 冊）", badge: "國二上", desc: "國家與民主政治：國家要素、公共意見、權力分立、中央與地方政府及選舉投票。", enabled: true },
    { id: "b4", label: "國二下（第 4 冊）", badge: "國二下", desc: "法律與救濟：法律位階、民法契約責任、刑法刑罰、紛爭解決、行政救濟與兒少保護。", enabled: true },
    { id: "b5", label: "國三上（第 5 冊）", badge: "國三上", desc: "經濟與勞動生活：機會成本、供需市場、廠商競爭、分工貿易、貨幣匯率與勞動權益。", enabled: true },
    { id: "b6", label: "國三下（第 6 冊）", badge: "國三下", desc: "科技、媒體與全球化：智慧財產、媒體識讀、全球化地球村與國際組織參與。", enabled: true }
  ];

  window.SHUATI_MANIFESTS = window.SHUATI_MANIFESTS || {};
  window.SHUATI_BANKS = window.SHUATI_BANKS || {};

  const ACTIVE_BOOK_STORAGE = "civ_shuati_active_book";
  let activeBookId = (() => {
    try {
      const saved = localStorage.getItem(ACTIVE_BOOK_STORAGE);
      const found = BOOK_DEFS.find((b) => b.id === saved && b.enabled);
      if (found) return found.id;
    } catch (_) {}
    return "b1";
  })();

  function getBookDef(bookId = activeBookId) {
    return BOOK_DEFS.find((b) => b.id === bookId) || BOOK_DEFS[4];
  }
  function getManifest(bookId = activeBookId) {
    return window.SHUATI_MANIFESTS[bookId] || { chapters: [], categories: [], subtopicKB: {}, totalQuestions: 0 };
  }
  function getBank(bookId = activeBookId) {
    window.SHUATI_BANKS[bookId] = window.SHUATI_BANKS[bookId] || {};
    return window.SHUATI_BANKS[bookId];
  }
  function getChapters(bookId = activeBookId) {
    return getManifest(bookId).chapters || [];
  }
  function getCategories(bookId = activeBookId) {
    return getManifest(bookId).categories || [];
  }
  function getChapterMeta(bookId, chId) {
    return getChapters(bookId).find((c) => c.id === chId) || null;
  }
  function getSubtopicKB(bookId, subCode) {
    const kb = getManifest(bookId).subtopicKB?.[subCode];
    if (kb) return kb;
    for (const m of Object.values(window.SHUATI_MANIFESTS)) {
      if (m && m.subtopicKB && m.subtopicKB[subCode]) return m.subtopicKB[subCode];
    }
    return null;
  }

  const STORAGE_KEY = "civ_shuati_full_v1";
  const API_KEY_STORAGE = "shuati_gemini_api_key";
  const CLOUD_APP_KEY = "civics_shuati_v1";

  const PERSONAS = {
    humorous: {
      label: "😎 幽默熱血名師",
      promptStyle: "你是一位幽默、熱血、很懂台灣國中學生的公民科王牌家教老師，說話生動親切、會適度用『Bingo！』、『Respect！』、『秒殺』等口吻給予滿滿情緒價值。"
    },
    warm: {
      label: "🥰 溫柔暖心助教",
      promptStyle: "你是一位溫柔、超有耐心的公民科暖心學姊助教，說話輕柔鼓勵、一步一步帶著學生拆解法律條文與社會經濟觀念，絕不讓學生感到挫折。"
    },
    coach: {
      label: "🔥 會考速攻教練",
      promptStyle: "你是一位精準俐落的國中會考公民科速攻總教練，講話直指核心考點、破題關鍵字與秒殺消去法，幫學生在考場搶分。"
    }
  };

  const PRAISE_BY_DIFF = {
    "易": [
      "Bingo！秒殺基礎題！基本功穩成這樣，段考基本分已經全部進你口袋啦！",
      "太穩了！一眼就抓到關鍵觀念，這種必拿分題就是要像你這樣快狠準！",
      "答對啦！觀念超清楚，繼續保持這個節奏一路連勝下去！"
    ],
    "中": [
      "Bingo！太優秀了！這題觀念轉了一個彎你都能精準抓到，老師真的要給你一個大大的 Respect！",
      "漂亮！！連常考的誘答干擾項都完全騙不了你，細心度已經有 A 級水準囉！",
      "完全正確！你的自然科邏輯非常紮實，這題拿下代表這個重點你已經掌握八成以上啦！"
    ],
    "難": [
      "哇塞太神啦！！這題在命題系統裡標註是【難題】耶！你居然一眼識破陷阱，妥妥的會考 A++ 實力，老師起立鼓掌！",
      "Respect！！這題鑑別度超高、十個國三生有七個會卡關，你能精準推導出來真的太強了！",
      "滿分神操作！！連高難度綜合題都被你輕鬆破解，上考場遇到壓軸題也不用怕了！"
    ]
  };

  const TUTOR_AVATAR_SVG = `<svg viewBox="0 0 80 80" width="66" height="66" role="img" aria-label="AI 專屬家教頭像">
    <rect width="80" height="80" rx="15" fill="#d7a47b"/>
    <rect x="4" y="4" width="72" height="72" rx="12" fill="none" stroke="#8c5a3c" stroke-width="2" opacity="0.25"/>
    <path d="M18 25 Q26 21 34 24" fill="none" stroke="#2b1d12" stroke-width="3.2" stroke-linecap="round"/>
    <path d="M46 24 Q54 21 62 25" fill="none" stroke="#2b1d12" stroke-width="3.2" stroke-linecap="round"/>
    <rect x="14" y="29" width="22" height="14" rx="3" fill="#ffffff" fill-opacity="0.88" stroke="#1f2937" stroke-width="3.2"/>
    <rect x="44" y="29" width="22" height="14" rx="3" fill="#ffffff" fill-opacity="0.88" stroke="#1f2937" stroke-width="3.2"/>
    <line x1="36" y1="35" x2="44" y2="35" stroke="#1f2937" stroke-width="3.2"/>
    <line x1="8" y1="34" x2="14" y2="35" stroke="#1f2937" stroke-width="3"/>
    <line x1="66" y1="35" x2="72" y2="34" stroke="#1f2937" stroke-width="3"/>
    <circle cx="26" cy="36" r="3.1" fill="#111827"/>
    <circle cx="54" cy="36" r="3.1" fill="#111827"/>
    <circle cx="27.2" cy="34.8" r="1" fill="#ffffff"/>
    <circle cx="55.2" cy="34.8" r="1" fill="#ffffff"/>
    <path d="M39 44 Q42 48 38 50" fill="none" stroke="#7c4d30" stroke-width="2.2" stroke-linecap="round"/>
    <path d="M29 57 Q41 64 53 54" fill="none" stroke="#2b1d12" stroke-width="2.8" stroke-linecap="round"/>
    <path d="M33 58 Q42 62 50 56 Q43 60 33 58 Z" fill="#ffffff"/>
  </svg>`;

  const SMILE_SVG = `<svg viewBox="0 0 24 24" width="25" height="25" fill="#16a34a" aria-hidden="true"><path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2Zm-3.5 7a1.5 1.5 0 1 1-1.5 1.5A1.5 1.5 0 0 1 8.5 9Zm7 0a1.5 1.5 0 1 1-1.5 1.5A1.5 1.5 0 0 1 15.5 9Zm-3.5 8.5a5.5 5.5 0 0 1-4.8-2.8.75.75 0 0 1 1.3-.74 4 4 0 0 0 7 0 .75.75 0 0 1 1.3.74A5.5 5.5 0 0 1 12 17.5Z"/></svg>`;
  const ALERT_SVG = `<svg viewBox="0 0 24 24" width="25" height="25" fill="#dc2626" aria-hidden="true"><path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2Zm1 14h-2v-2h2Zm0-4h-2V7h2Z"/></svg>`;
  const THUMB_WM = `<svg class="st-watermark" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M2 20h2c.55 0 1-.45 1-1v-9c0-.55-.45-1-1-1H2v11zm19.83-7.12c.11-.25.17-.52.17-.8V11c0-1.1-.9-2-2-2h-5.5l.92-4.65c.05-.22.02-.46-.08-.66-.23-.45-.52-.86-.88-1.22L14 2 7.59 8.41C7.21 8.79 7 9.3 7 9.83v7.84C7 18.95 8.05 20 9.34 20h8.11c.7 0 1.36-.37 1.72-.97l2.66-6.15z"/></svg>`;
  const BULB_WM = `<svg class="st-watermark" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M9 21c0 .55.45 1 1 1h4c.55 0 1-.45 1-1v-1H9v1zm3-19C8.14 2 5 5.14 5 9c0 2.38 1.19 4.47 3 5.74V17c0 .55.45 1 1 1h6c.55 0 1-.45 1-1v-2.26c1.81-1.27 3-3.36 3-5.74 0-3.86-3.14-7-7-7z"/></svg>`;

  const Q_MAP = new Map();
  const loadingPromises = new Map();
  const manifestPromises = new Map();

  let state = loadState();
  let subView = "lobby"; // 'lobby' | 'quiz' | 'review'
  let reviewMode = "wrong"; // 'wrong' | 'bookmark' | 'diag'

  /* 章節診斷：方塊卡片＋可選冊別（2026-12-21） */
  let diagBook = null, diagSubj = null;
  function diagRender(host, o) {
    if (!document.getElementById("diag-css")) {
      const st = document.createElement("style"); st.id = "diag-css";
      st.textContent = `.dgrow{display:flex;flex-wrap:wrap;gap:6px;margin:10px 0 4px;align-items:center}
.dglab{font-size:.84rem;font-weight:800;color:var(--muted,#64748b);margin-right:2px}
.dgchip{font:inherit;font-size:.86rem;font-weight:800;padding:6px 12px;border-radius:99px;border:1.5px solid var(--line,#cbd5e1);background:var(--card,#fff);color:var(--ink,#0f172a);cursor:pointer}
.dgchip small{font-weight:700;color:var(--muted,#64748b);margin-left:3px}
.dgchip.on{background:var(--brand,#2563eb);border-color:var(--brand,#2563eb);color:#fff}.dgchip.on small{color:rgba(255,255,255,.85)}
.dgsum{font-size:.85rem;color:var(--muted,#64748b);margin:6px 0 8px}
.dgcards{display:grid;grid-template-columns:repeat(auto-fill,minmax(215px,1fr));gap:10px;margin:6px 0 10px}
.dgcard{text-align:left;font:inherit;color:var(--ink,#0f172a);background:var(--card,#fff);border:2px solid var(--line,#cbd5e1);border-radius:16px;padding:12px 13px;cursor:pointer;display:flex;flex-direction:column;gap:7px;transition:transform .15s,border-color .15s}
.dgcard:hover{transform:translateY(-1px);border-color:var(--brand,#2563eb)}
.dgcard .dgt{display:flex;justify-content:space-between;align-items:center;gap:6px;font-size:.8rem;font-weight:800;color:var(--muted,#64748b)}
.dgcard .dgti{font-size:1rem;font-weight:900;line-height:1.35}
.dgs{padding:2px 8px;border-radius:99px;white-space:nowrap;background:var(--surface-muted,rgba(148,163,184,.18))}
.dgcard.lv3{border-color:color-mix(in srgb,#16a34a 55%,var(--line,#cbd5e1))}.dgcard.lv3 .dgs{background:rgba(22,163,74,.16);color:#16a34a}
.dgcard.lv2{border-color:color-mix(in srgb,#d97706 55%,var(--line,#cbd5e1))}.dgcard.lv2 .dgs{background:rgba(217,119,6,.16);color:#d97706}
.dgcard.lv1{border-color:color-mix(in srgb,#dc2626 55%,var(--line,#cbd5e1))}.dgcard.lv1 .dgs{background:rgba(220,38,38,.14);color:#dc2626}
.dgbar{display:flex;height:9px;border-radius:99px;overflow:hidden;background:var(--line,#e2e8f0)}
.dgbar i{display:block;height:100%;background:#94a3b8}.lv3 .dgbar i{background:#22c55e}.lv2 .dgbar i{background:#f59e0b}.lv1 .dgbar i{background:#ef4444}
.dgn{display:flex;justify-content:space-between;font-size:.82rem;font-weight:700;color:var(--muted,#64748b)}
@media (prefers-color-scheme:dark){.dgcard.lv3 .dgs{color:#4ade80}.dgcard.lv2 .dgs{color:#fbbf24}.dgcard.lv1 .dgs{color:#f87171}}
:root[data-theme=dark] .dgcard.lv3 .dgs,html.dark .dgcard.lv3 .dgs{color:#4ade80}`;
      document.head.appendChild(st);
    }
    const esc = (x) => String(x).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
    const row = (lab, items, fn) => {
      const r = document.createElement("div"); r.className = "dgrow";
      r.innerHTML = `<span class="dglab">${lab}</span>` + items.map((b) => `<button type="button" class="dgchip${b.on ? " on" : ""}" data-id="${b.id}">${esc(b.label)}${b.n ? `<small>${b.n}</small>` : ""}</button>`).join("");
      r.querySelectorAll(".dgchip").forEach((c) => c.addEventListener("click", () => fn(c.dataset.id)));
      host.appendChild(r);
    };
    if (o.subjs) row("科目", o.subjs, o.onSubj);
    row("冊別", o.books, o.onBook);
    let td = 0, tr = 0;
    o.chapters.forEach((ch) => { td += o.done[ch.id] || 0; tr += o.right[ch.id] || 0; });
    const sum = document.createElement("p"); sum.className = "dgsum";
    sum.textContent = td ? `這一冊已刷 ${td} 題，答對率 ${Math.round((tr / td) * 100)}%｜🟢 80% 以上已掌握　🟡 60～79% 可再加強　🔴 未滿 60% 優先複習｜點卡片直接加強練習那一章` : "這一冊還沒刷過題目｜點卡片就能開始練那一章";
    host.appendChild(sum);
    if (!o.chapters.length) { const p = document.createElement("p"); p.className = "dgsum"; p.textContent = "這一冊沒有章節資料。"; host.appendChild(p); return; }
    const grid = document.createElement("div"); grid.className = "dgcards";
    for (const ch of o.chapters) {
      const d = o.done[ch.id] || 0, ok = o.right[ch.id] || 0, acc = d ? Math.round((ok / d) * 100) : null;
      const lv = acc === null ? 0 : acc >= 80 ? 3 : acc >= 60 ? 2 : 1;
      const stt = ["⚪ 尚未作答", "🔴 優先複習", "🟡 可再加強", "🟢 已掌握"][lv];
      const prog = ch.total ? Math.min(100, (d / ch.total) * 100) : 0;
      const c = document.createElement("button"); c.type = "button"; c.className = "dgcard lv" + lv; c.title = "點一下加強練習這一章";
      c.innerHTML = `<div class="dgt"><span>${esc(ch.icon || "")} ${esc(ch.code || "")}</span><span class="dgs">${stt}</span></div><div class="dgti">${esc(ch.title || "")}</div><span class="dgbar"><i style="width:${prog.toFixed(1)}%"></i></span><div class="dgn"><span>已刷 ${d} / ${ch.total ?? "?"}</span><span>${acc === null ? "" : "答對率 " + acc + "%"}</span></div>`;
      c.addEventListener("click", () => o.onStart(ch));
      grid.appendChild(c);
    }
    host.appendChild(grid);
  }
  let queue = [];
  let queueTitle = "自然科綜合刷題";
  let curIdx = 0;

  let filterSources = new Set(getCategories(activeBookId).map((c) => c.id));
  let filterDiffs = new Set(["易", "中", "難"]);
  let filterLimit = 20;
  let filterUnseenFirst = true;

  const sessionAns = new Map();
  const chatHist = new Map();
  const miniQuizMap = new Map();
  let cloudSyncTimer = null;

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const p = JSON.parse(raw);
        return {
          records: p.records || {},
          wrongIds: Array.isArray(p.wrongIds) ? p.wrongIds : [],
          bookmarkIds: Array.isArray(p.bookmarkIds) ? p.bookmarkIds : [],
          streak: Number(p.streak) || 0,
          persona: PERSONAS[p.persona] ? p.persona : "humorous"
        };
      }
    } catch (_) {}
    return { records: {}, wrongIds: [], bookmarkIds: [], streak: 0, persona: "humorous" };
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_) {}
    scheduleCloudSync();
  }

  function getApiKey() {
    try {
      return (localStorage.getItem(API_KEY_STORAGE) || "").trim();
    } catch (_) {
      return "";
    }
  }

  // ===== 與全站 Supabase 帳號無縫雲端同步 =====
  function scheduleCloudSync() {
    const br = window.NAT_BRIDGE;
    if (!br || !br.loggedIn || !br.loggedIn()) return;
    clearTimeout(cloudSyncTimer);
    cloudSyncTimer = setTimeout(() => {
      br.cloudSaveApp(CLOUD_APP_KEY, state).catch(() => {});
    }, 1500);
  }

  async function pullCloudState() {
    const br = window.NAT_BRIDGE;
    if (!br || !br.loggedIn || !br.loggedIn()) return;
    try {
      const remote = await br.cloudLoadApp(CLOUD_APP_KEY);
      if (remote && typeof remote === "object" && !Array.isArray(remote) && remote.records) {
        state.records = Object.assign({}, remote.records, state.records);
        const wSet = new Set([...(state.wrongIds || []), ...(remote.wrongIds || [])]);
        // 移除已經答對訂正過的題目
        state.wrongIds = [...wSet].filter((id) => state.records[id]?.c !== 1);
        state.bookmarkIds = [...new Set([...(state.bookmarkIds || []), ...(remote.bookmarkIds || [])])];
        try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (_) {}
        if (document.getElementById("pane-shuati")?.classList.contains("show")) renderPane();
      }
    } catch (_) {}
  }

  // ===== 按需載入各冊目錄與各章節題庫 =====
  function ensureManifestLoaded(bookId) {
    if (window.SHUATI_MANIFESTS[bookId]) return Promise.resolve(window.SHUATI_MANIFESTS[bookId]);
    if (manifestPromises.has(bookId)) return manifestPromises.get(bookId);
    const p = new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = `./data/${bookId}_manifest.js`;
      s.onload = () => resolve(getManifest(bookId));
      s.onerror = () => reject(new Error(`第 ${bookId} 冊目錄載入失敗`));
      document.head.appendChild(s);
    });
    manifestPromises.set(bookId, p);
    return p;
  }

  function preloadEnabledManifests() {
    const enabled = BOOK_DEFS.filter((b) => b.enabled);
    Promise.all(enabled.map((b) => ensureManifestLoaded(b.id).catch(() => null))).then(() => {
      const cats = getCategories(activeBookId);
      if (filterSources.size === 0 && cats.length) {
        filterSources = new Set(cats.map((c) => c.id));
      }
      if (document.getElementById("pane-shuati")?.classList.contains("show") && subView === "lobby") {
        renderPane();
      }
    });
  }

  async function switchBook(bookId) {
    const def = BOOK_DEFS.find((b) => b.id === bookId && b.enabled);
    if (!def || bookId === activeBookId) return;
    await ensureManifestLoaded(bookId);
    activeBookId = bookId;
    try { localStorage.setItem(ACTIVE_BOOK_STORAGE, bookId); } catch (_) {}
    filterSources = new Set(getCategories(bookId).map((c) => c.id));
    subView = "lobby";
    renderPane();
  }

  function ensureChapterLoaded(bookId, chId) {
    if (chId === undefined) {
      chId = bookId;
      bookId = activeBookId;
    }
    const bank = getBank(bookId);
    if (bank[chId]) {
      for (const q of bank[chId]) {
        if (!q.bookId) q.bookId = bookId;
        Q_MAP.set(q.id, q);
      }
      return Promise.resolve(bank[chId]);
    }
    const key = `${bookId}:${chId}`;
    if (loadingPromises.has(key)) return loadingPromises.get(key);
    const p = new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = `./data/${bookId}_${chId}.js`;
      s.onload = () => {
        const arr = (bookId === "b5" ? (window.SHUATI_BANK_B5 || window.SHUATI_BANKS?.b5 || {})[chId] : window.SHUATI_BANKS[bookId]?.[chId]) || [];
        bank[chId] = arr;
        for (const q of arr) {
          if (!q.bookId) q.bookId = bookId;
          Q_MAP.set(q.id, q);
        }
        resolve(arr);
      };
      s.onerror = () => reject(new Error("題庫載入失敗"));
      document.head.appendChild(s);
    });
    loadingPromises.set(key, p);
    return p;
  }

  function stripHtml(s) {
    if (!s) return "";
    const d = document.createElement("div");
    d.innerHTML = String(s).replace(/<br\s*\/?>/gi, "\n");
    return (d.textContent || "").replace(/\s+/g, " ").trim();
  }

  function updateHeaderPill() {
    const btn = document.getElementById("st-open-settings");
    if (!btn) return;
    const hasKey = Boolean(getApiKey());
    btn.classList.toggle("connected", hasKey);
    btn.textContent = hasKey ? "🟢 AI 家教已連線" : "🤖 AI 家教設定";
  }

  // ===== 建立共用「AI 專屬家教卡片 ＋ 一對一對話區」DOM =====
  function createTutorFeedbackDOM({ qKey, isCorrect, chosenLetter, correctLetter, introLine, conceptHtml, diffComment, quickTip, contextMeta, sameSubtopicProvider }) {
    const wrap = document.createElement("div");
    wrap.className = "st-feedback-wrap";

    const banner = document.createElement("div");
    banner.className = `st-res-banner ${isCorrect ? "correct" : "wrong"}`;
    banner.innerHTML = `
      <div class="st-res-face">${isCorrect ? SMILE_SVG : ALERT_SVG}</div>
      <div class="st-res-copy">
        <h4>${isCorrect ? "恭喜答對！" : `差一點點！您的選擇：(${chosenLetter}) ｜ 正確答案：(${correctLetter})`}</h4>
        <p>${isCorrect ? "您的觀念非常正確，繼續保持！" : "別氣餒！現在抓出這個誘答盲點，段考與會考就穩穩拿分囉！"}</p>
      </div>
      ${isCorrect ? THUMB_WM : BULB_WM}
    `;
    wrap.appendChild(banner);

    const card = document.createElement("div");
    card.className = "st-tutor-card";

    const grid = document.createElement("div");
    grid.className = "st-tutor-grid";

    const avCol = document.createElement("div");
    avCol.className = "st-avatar-col";
    const avFrame = document.createElement("div");
    avFrame.className = "st-avatar-frame";
    avFrame.innerHTML = TUTOR_AVATAR_SVG;

    const roleTag = document.createElement("span");
    roleTag.className = "st-role-tag";
    roleTag.textContent = "AI 專屬家教";

    const ttsBtn = document.createElement("button");
    ttsBtn.type = "button";
    ttsBtn.className = "st-tts-btn";
    ttsBtn.textContent = "🔊 聽老師講";
    ttsBtn.addEventListener("click", () => {
      if (typeof window.speechSynthesis === "undefined") return;
      if (window.speechSynthesis.speaking) {
        window.speechSynthesis.cancel();
        ttsBtn.textContent = "🔊 聽老師講";
        return;
      }
      const u = new SpeechSynthesisUtterance(`${introLine}。${stripHtml(conceptHtml)}。${diffComment}`);
      u.lang = "zh-TW";
      u.rate = 1.06;
      ttsBtn.textContent = "⏹️ 停止";
      u.onend = () => { ttsBtn.textContent = "🔊 聽老師講"; };
      u.onerror = () => { ttsBtn.textContent = "🔊 聽老師講"; };
      window.speechSynthesis.speak(u);
    });

    avCol.append(avFrame, roleTag, ttsBtn);

    const spCol = document.createElement("div");
    spCol.className = "st-speech";

    const p1 = document.createElement("p");
    p1.textContent = introLine;

    const p2 = document.createElement("p");
    const b2 = document.createElement("strong");
    b2.textContent = isCorrect ? "觀念驗證：" : "觀念拆解：";
    const s2 = document.createElement("span");
    s2.innerHTML = conceptHtml;
    p2.append(b2, s2);

    const p3 = document.createElement("p");
    const b3 = document.createElement("strong");
    b3.textContent = "難度點評：";
    p3.append(b3, document.createTextNode(diffComment));

    spCol.append(p1, p2, p3);
    if (quickTip) {
      const tipBar = document.createElement("div");
      tipBar.className = "st-tip-bar";
      tipBar.textContent = `⚡ ${quickTip}`;
      spCol.appendChild(tipBar);
    }

    grid.append(avCol, spCol);
    card.appendChild(grid);

    // 聊天對話區
    const chatZone = document.createElement("div");
    chatZone.className = "st-chat-zone";

    const chatHead = document.createElement("div");
    chatHead.className = "st-chat-head";
    const cTitle = document.createElement("strong");
    cTitle.style.fontSize = "0.9rem";
    cTitle.textContent = "💬 不懂就問！跟 AI 專屬家教一對一對話";

    const pSel = document.createElement("select");
    pSel.className = "st-persona-sel";
    pSel.setAttribute("aria-label", "選擇家教風格");
    for (const [pk, pv] of Object.entries(PERSONAS)) {
      const op = document.createElement("option");
      op.value = pk;
      op.textContent = pv.label;
      if (state.persona === pk) op.selected = true;
      pSel.appendChild(op);
    }
    pSel.addEventListener("change", () => {
      state.persona = pSel.value;
      saveState();
    });
    chatHead.append(cTitle, pSel);

    const quickRow = document.createElement("div");
    quickRow.className = "st-quick-chips";
    const prompts = sameSubtopicProvider
      ? ["為什麼其他選項不能選？", "整理這題的破題關鍵與口訣！", "這題會考常怎麼考？", "幫我隨堂出一題同小節真題考考我！"]
      : ["為什麼其他選項不能選？", "可以用更白話的生活例子比喻嗎？", "幫我整理這題的必背重點！"];

    const logBox = document.createElement("div");
    logBox.className = "st-chat-log";

    const form = document.createElement("form");
    form.className = "st-chat-form";
    const inp = document.createElement("input");
    inp.type = "text";
    inp.className = "st-chat-in";
    inp.placeholder = "輸入問題問老師（例如：為什麼 B 不對？公式怎麼推？）";
    inp.maxLength = 240;
    const sendBtn = document.createElement("button");
    sendBtn.type = "submit";
    sendBtn.className = "st-chat-send";
    sendBtn.textContent = "問老師 →";
    form.append(inp, sendBtn);

    const renderChat = () => {
      logBox.replaceChildren();
      const hist = chatHist.get(qKey) || [];
      for (const m of hist) {
        const r = document.createElement("div");
        r.className = `st-msg ${m.role === "user" ? "user" : "tutor"}`;
        if (m.role !== "user") {
          const av = document.createElement("div");
          av.className = "st-mini-av";
          av.textContent = "師";
          r.appendChild(av);
        }
        const b = document.createElement("div");
        b.className = "st-bubble";
        b.textContent = m.text;
        r.appendChild(b);
        logBox.appendChild(r);
      }
      logBox.scrollTop = logBox.scrollHeight;
    };

    const askTutor = async (txt) => {
      const clean = txt.trim();
      if (!clean) return;
      const hist = chatHist.get(qKey) || [];
      hist.push({ role: "user", text: clean });
      chatHist.set(qKey, hist);
      inp.value = "";
      sendBtn.disabled = true;
      sendBtn.textContent = "思考中…";
      renderChat();

      const reply = await replyFromAIOrLocal(qKey, contextMeta, sameSubtopicProvider, hist, clean);
      hist.push({ role: "model", text: reply });
      chatHist.set(qKey, hist);
      sendBtn.disabled = false;
      sendBtn.textContent = "問老師 →";
      renderChat();
    };

    for (const pt of prompts) {
      const c = document.createElement("button");
      c.type = "button";
      c.className = "st-qchip";
      c.textContent = pt;
      c.addEventListener("click", () => askTutor(pt));
      quickRow.appendChild(c);
    }

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      askTutor(inp.value);
    });

    const hintNote = document.createElement("div");
    hintNote.style.cssText = "font-size:0.76rem;color:var(--muted);margin-top:7px";
    hintNote.textContent = getApiKey()
      ? "✨ Gemini 即時對話已啟用：可針對題目任意追問！"
      : "💡 內建智慧家教模式（免金鑰可追問或抽考真題）；點上方「🤖 AI 家教設定」貼上免費 Gemini API Key 可解鎖無限自由問答。";

    renderChat();
    chatZone.append(chatHead, quickRow, logBox, form, hintNote);
    card.appendChild(chatZone);
    wrap.appendChild(card);
    return wrap;
  }

  async function replyFromAIOrLocal(qKey, meta, sameSubtopicProvider, hist, userText) {
    const key = getApiKey();
    const persona = PERSONAS[state.persona] || PERSONAS.humorous;
    if (key) {
      try {
        const sys = `${persona.promptStyle}
你正在一對一指導台灣國中生解自然科題目。
單元：${meta.topic}
題幹：${meta.stem}
選項：${meta.optsText}
正確答案：(${meta.ansLetter})
學生選擇：(${meta.chosenLetter})（${meta.isCorrect ? "答對" : "答錯"}）
解析參考：${meta.expPlain}
請以繁體中文（台灣國中教材慣用語）自然親切回答，約 120～220 字；若學生請你出類似題，請現場出一題四選一單選題並先不公布答案讓學生作答。`;

        const contents = hist.map((m) => ({
          role: m.role === "user" ? "user" : "model",
          parts: [{ text: m.text }]
        }));
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(key)}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              systemInstruction: { parts: [{ text: sys }] },
              contents,
              generationConfig: { temperature: 0.7, maxOutputTokens: 600 }
            })
          }
        );
        if (res.ok) {
          const j = await res.json();
          const out = j?.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join("").trim();
          if (out) return out;
        }
      } catch (_) {}
    }

    // 內建本機智慧家教應答
    const t = userText.toUpperCase().trim();
    const pfx =
      state.persona === "warm"
        ? "別急別急，學姊帶你一起看 🥰：\n"
        : state.persona === "coach"
        ? "抓重點時間 🔥！直接看核心：\n"
        : "好問題！老師馬上幫你拆招 😎：\n";

    const pending = miniQuizMap.get(qKey);
    if (pending && /^[ABCD]$/.test(t)) {
      miniQuizMap.delete(qKey);
      return t === pending.ans
        ? `🎉 Bingo！！完全答對就是 (${pending.ans})！\n解析：${pending.exp}\n你已經把【${meta.topic}】徹底學通啦！`
        : `惜敗差一點點！你選 (${t})，這題正確答案是 (${pending.ans}) 喔！\n解析：${pending.exp}`;
    }

    if (sameSubtopicProvider && (t.includes("真題") || t.includes("類似題") || t.includes("考考我"))) {
      const mini = sameSubtopicProvider();
      if (mini) {
        miniQuizMap.set(qKey, mini);
        return `${pfx}馬上從【${meta.topic}】題庫抽出一題真題（#${mini.qid}）考考你👇\n\n${mini.stem}\n(A) ${mini.opts.A}\n(B) ${mini.opts.B}\n(C) ${mini.opts.C}\n(D) ${mini.opts.D}\n\n（直接在下方輸入 A、B、C 或 D 傳給我批改！）`;
      }
    }

    for (const ok of ["A", "B", "C", "D"]) {
      if (t.includes(ok) && ok !== meta.ansLetter && meta.wrongHooks?.[ok]) {
        return `${pfx}關於選項 (${ok})：\n👉 ${meta.wrongHooks[ok]}\n\n對照正確答案 (${meta.ansLetter}) 一起記就不怕混淆囉！`;
      }
    }

    return `${pfx}針對這題【${meta.topic}】的破題重點：\n${meta.expPlain || meta.core || ""}${meta.tip ? `\n\n⚡ 記憶口訣：${meta.tip}` : ""}\n（在上方「🤖 AI 家教設定」填入免費 Gemini API Key，還能針對任何延伸問題無限發問喔！）`;
  }

  // ===== 升級原站「📝 測驗」分頁作答回饋（讓原本 768 題也擁有 AI 專屬家教！） =====
  function enhanceQuizFeedback(origQ, chosenIdx, isCorrect, explEl) {
    if (!explEl) return;
    const letters = ["A", "B", "C", "D"];
    const ansLetter = letters[origQ.ans] || "A";
    const chosenLetter = letters[chosenIdx] || "A";
    const diff = origQ.diff || "中";
    const pool = PRAISE_BY_DIFF[diff] || PRAISE_BY_DIFF["中"];
    const intro = isCorrect
      ? pool[Math.floor(Math.random() * pool.length)]
      : `惜敗差一點點！你選了 (${chosenLetter})，這題正確答案是 (${ansLetter}) 喔！我們馬上把觀念順一次：`;

    const expClean = String(origQ.exp || "")
      .replace(/⟬([^|⟭]*)[|]([^⟭]*)⟭/g, '<span class="fr"><i>$1</i><i>$2</i></span>');

    const diffComment = `本題屬於【${origQ.sec || "重點測驗"}${origQ.src ? "｜" + origQ.src : ""}】，難度為「${diff}」。`;

    explEl.replaceChildren(
      createTutorFeedbackDOM({
        qKey: "orig_" + String(origQ.q).slice(0, 48),
        isCorrect,
        chosenLetter,
        correctLetter: ansLetter,
        introLine: intro,
        conceptHtml: expClean || `正確答案為 (${ansLetter}) ${origQ.opts[origQ.ans]}。`,
        diffComment,
        quickTip: "",
        contextMeta: {
          topic: origQ.sec || "自然科測驗",
          stem: stripHtml(origQ.q),
          optsText: origQ.opts.map((o, idx) => `(${letters[idx]}) ${stripHtml(o)}`).join(" ｜ "),
          ansLetter,
          chosenLetter,
          isCorrect,
          expPlain: stripHtml(expClean),
          wrongHooks: {}
        },
        sameSubtopicProvider: null
      })
    );
    explEl.classList.add("show");
  }

  // ===== 渲染「🤖 AI 刷題王」主面板 (#pane-shuati) =====
  function renderPane() {
    const host = document.getElementById("pane-shuati");
    if (!host) return;
    host.replaceChildren();

    // 頂部子選單
    const subnav = document.createElement("div");
    subnav.className = "st-subnav";
    const wrongCnt = state.wrongIds.length;
    subnav.innerHTML = `
      <div class="st-subnav-tabs">
        <button type="button" class="st-subbtn ${subView === "lobby" ? "active" : ""}" data-st-view="lobby">🏠 題本大廳</button>
        <button type="button" class="st-subbtn ${subView === "quiz" ? "active" : ""}" data-st-view="quiz">✍️ 作答練習</button>
        <button type="button" class="st-subbtn ${subView === "review" ? "active" : ""}" data-st-view="review">
          📕 刷題錯題與診斷${wrongCnt ? `<span class="st-badge">${wrongCnt}</span>` : ""}
        </button>
      </div>
      <span class="stat">${window.NAT_BRIDGE?.loggedIn?.() ? `☁ 雲端帳號同步中（${window.NAT_BRIDGE.acctName()}）` : "💡 於「錯題本」登入即可跨裝置同步刷題進度"}</span>
    `;
    subnav.querySelectorAll("[data-st-view]").forEach((b) => {
      b.addEventListener("click", async () => {
        subView = b.dataset.stView;
        if (subView === "quiz" && queue.length === 0) {
          const firstCh = getChapters(activeBookId)[0];
          if (firstCh) {
            await startFilteredQuiz({ chIds: [firstCh.id], titlePrefix: `${firstCh.code}｜${firstCh.title}` });
            return;
          }
        }
        renderPane();
      });
    });
    host.appendChild(subnav);

    if (subView === "lobby") renderLobby(host);
    else if (subView === "quiz") renderQuizView(host);
    else renderReviewView(host);
  }

  function estimateMatchCount() {
    const manifest = getManifest(activeBookId);
    const chapters = manifest.chapters || [];
    const categories = manifest.categories || [];
    const bank = getBank(activeBookId);
    if (filterSources.size === 0 || filterDiffs.size === 0) return 0;
    if (filterSources.size === categories.length && filterDiffs.size === 3) return manifest.totalQuestions || 0;
    let sum = 0;
    for (const ch of chapters) {
      if (bank[ch.id]) {
        sum += bank[ch.id].filter((q) => filterSources.has(q.sourceType) && filterDiffs.has(q.diff)).length;
      } else {
        const sCnt = Object.entries(ch.sources || {})
          .filter(([k]) => filterSources.has(k))
          .reduce((a, [, v]) => a + v, 0);
        const dRatio =
          Object.entries(ch.diffs || {})
            .filter(([k]) => filterDiffs.has(k))
            .reduce((a, [, v]) => a + v, 0) / Math.max(1, ch.total);
        sum += Math.round(sCnt * dRatio);
      }
    }
    return sum;
  }


  function openChapterDeck(ch) {
    let dlg = document.getElementById("stDeckDlg");
    if (!dlg) {
      dlg = document.createElement("dialog");
      dlg.id = "stDeckDlg";
      dlg.className = "st-deck-dlg";
      document.body.appendChild(dlg);
      dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); });
    }
    const escD = (s) => String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    const hlD = (s) => escD(s)
      .replace(/(「[^」]{2,32}」|【[^】]{2,28}】)/g, '<mark class="st-hl">$1</mark>')
      .replace(/((?:核心|重點|公式|口訣|原則|定義)[:：]\s*)([^；。\n]+)/g, '$1<mark class="st-hl">$2</mark>');
    const splitD = (s) => String(s || "")
      .replace(/([○◯✗✘×])\s+/g, "$1\n")
      .replace(/\s*[・•]\s*/g, "\n")
      .split(/\n|；|(?<=。)\s*(?=\S)|(?:\s+|^)／(?:\s+|$)/)
      .map((x) => x.trim()).filter(Boolean);
    const fmtD = (arr) => '<div class="st-deck-lines">' + arr.map((x) => {
      const m1 = x.match(/^(.*?)(?:\s*[○◯]\s*)$/);
      if (m1) return '<div class="st-deck-line ok">⭕ ' + hlD(m1[1].trim()) + '</div>';
      const m2 = x.match(/^(.*?)(?:\s*[✗✘×]\s*)$/);
      if (m2) return '<div class="st-deck-line bad">❌ ' + hlD(m2[1].trim()) + '</div>';
      return '<div class="st-deck-line">• ' + hlD(x) + '</div>';
    }).join("") + '</div>';

    const kbs = (ch.subSections || []).map((s) => {
      const kb = getSubtopicKB(activeBookId, s.code);
      return kb ? { name: kb.name || s.name, hint: kb.hint || "", core: kb.core || "", tip: kb.tip || "" } : null;
    }).filter(Boolean);

    // 每個小節獨立成 1 張單螢幕簡報卡（不需向下捲動）
    const pages = kbs.map((k, idx) => ({
      idx,
      name: k.name,
      hint: k.hint ? splitD(k.hint) : [],
      core: k.core ? splitD(k.core) : [],
      tip: k.tip ? splitD(k.tip) : []
    }));
    if (!pages.length) pages.push({ idx: 0, name: ch.title, hint: ["本章尚無重點摘要，可直接開始刷題。"], core: [], tip: [] });

    let cur = 0;
    const renderD = () => {
      const p = pages[cur];
      const tabs = pages.map((x, i) => '<button type="button" class="st-deck-tab' + (i === cur ? " active" : "") + '" data-i="' + i + '">' + (i + 1) + ". " + escD(x.name.replace(/^\d+-\d+\s*/, "").slice(0, 10)) + '</button>').join("");
      const dots = pages.map((_, i) => '<button type="button" class="st-deck-dot' + (i === cur ? " active" : "") + '" data-i="' + i + '" aria-label="第 ' + (i + 1) + ' 張"></button>').join("");
      let cardHtml = '<div class="st-deck-item st-deck-card" style="border-left:4px solid #6366f1">';
      cardHtml += '<div><span class="st-deck-tp">' + escD(p.name) + '</span></div>';
      if (p.hint.length) cardHtml += '<div><b style="font-size:.82rem;color:var(--brand)">📐 核心觀念</b>' + fmtD(p.hint) + '</div>';
      if (p.core.length) cardHtml += '<div><b style="font-size:.82rem;color:var(--brand)">📊 重點對照</b>' + fmtD(p.core) + '</div>';
      if (p.tip.length) cardHtml += '<div class="st-deck-trap"><b>💡 口訣／考點：</b>' + fmtD(p.tip) + '</div>';
      cardHtml += '</div>';

      dlg.innerHTML = '<div class="st-deck-hd"><div class="st-deck-title">📑 ' + escD(ch.code + "｜" + ch.title) + '（' + (cur + 1) + '/' + pages.length + '）</div><button type="button" class="st-deck-x" id="stDeckX">✕</button></div>'
        + '<div class="st-deck-tabs">' + tabs + '</div>'
        + cardHtml
        + '<div class="st-deck-ft"><button type="button" class="btn ghost sm" id="stDeckPrev"' + (cur === 0 ? " disabled" : "") + '>← 上一張</button><div class="st-deck-dots">' + dots + '</div><button type="button" class="btn primary sm" id="stDeckNext">' + (cur === pages.length - 1 ? "📝 刷本章 →" : "下一張 →") + '</button></div>';

      dlg.querySelector("#stDeckX").onclick = () => dlg.close();
      dlg.querySelectorAll(".st-deck-tab, .st-deck-dot").forEach((b) => (b.onclick = () => { cur = +b.dataset.i; renderD(); }));
      dlg.querySelector("#stDeckPrev").onclick = () => { if (cur > 0) { cur--; renderD(); } };
      dlg.querySelector("#stDeckNext").onclick = () => {
        if (cur < pages.length - 1) { cur++; renderD(); }
        else { dlg.close(); startFilteredQuiz({ chIds: [ch.id], titlePrefix: ch.code + "｜" + ch.title }); }
      };
    };
    renderD();
    dlg.showModal();
  }

  function renderLobby(host) {
    const def = getBookDef(activeBookId);
    const manifest = getManifest(activeBookId);
    const chapters = manifest.chapters || [];
    const categories = manifest.categories || [];

    // 學期分批切換列
    const semBar = document.createElement("div");
    semBar.className = "st-sem-bar";
    for (const b of BOOK_DEFS) {
      const m = window.SHUATI_MANIFESTS[b.id];
      const cntTxt = m && m.totalQuestions ? `・${m.totalQuestions.toLocaleString()} 題` : "";
      const pill = document.createElement("button");
      pill.type = "button";
      if (b.enabled) {
        pill.className = `st-sem-pill ${b.id === activeBookId ? "on" : ""}`;
        pill.textContent = `${b.id === activeBookId ? "📘 " : "📗 "}${b.label}${cntTxt} ✓`;
        pill.addEventListener("click", () => switchBook(b.id));
      } else {
        pill.className = "st-sem-pill todo-sem";
        pill.disabled = true;
        pill.textContent = `${b.label}（待匯入）`;
      }
      semBar.appendChild(pill);
    }
    host.appendChild(semBar);

    const recs = Object.values(state.records).filter((r) => (r.bk || "b5") === activeBookId);
    const doneCnt = recs.length;
    const okCnt = recs.filter((r) => r.c === 1).length;
    const acc = doneCnt ? `${Math.round((okCnt / doneCnt) * 100)}%` : "—";
    const totalQ = manifest.totalQuestions || 0;
    const subSecCount = chapters.reduce((accN, c) => accN + (c.subSections ? c.subSections.length : 0), 0);

    const hero = document.createElement("div");
    hero.className = "st-hero";
    hero.innerHTML = `
      <div>
        <h2>🤖 ${def.badge}公民｜全題本 ${totalQ.toLocaleString()} 題 × AI 專屬家教</h2>
        <p>${def.desc}（共 ${categories.length} 大題源、${subSecCount} 個小節）</p>
        <div class="st-hero-btns">
          <button type="button" class="st-btn-white" id="st-go-all">⚡ 依條件全冊抽考</button>
          <button type="button" class="st-btn-glass" id="st-go-lit">📖 素養題組特訓</button>
        </div>
      </div>
      <div class="st-stats-box">
        <div><div class="st-stat-v">${doneCnt}/${totalQ}</div><div class="st-stat-l">已刷題數</div></div>
        <div><div class="st-stat-v">${acc}</div><div class="st-stat-l">本冊正確率</div></div>
        <div><div class="st-stat-v">${state.streak} 🔥</div><div class="st-stat-l">連續答對</div></div>
      </div>
    `;
    hero.querySelector("#st-go-all").addEventListener("click", () =>
      startFilteredQuiz({ chIds: chapters.map((c) => c.id), titlePrefix: `${def.badge}全冊抽考` })
    );
    hero.querySelector("#st-go-lit").addEventListener("click", () =>
      startFilteredQuiz({ chIds: chapters.map((c) => c.id), forceSource: "literacy", titlePrefix: `${def.badge}素養題組特訓` })
    );
    host.appendChild(hero);

    // 篩選條件卡
    const fCard = document.createElement("div");
    fCard.className = "st-filter-card";
    const matchBadge = document.createElement("span");
    matchBadge.className = "src";
    matchBadge.style.cssText = "background:var(--gold);color:var(--brand-t,var(--brand));padding:3px 10px;border-radius:99px;font-weight:800;font-size:0.8rem";
    const refreshMatchText = () => {
      const m = estimateMatchCount();
      matchBadge.textContent = m > 0 ? `符合題數：約 ${m.toLocaleString()} 題` : "請至少勾選 1 種題源與難度";
    };
    refreshMatchText();

    const fHead = document.createElement("div");
    fHead.className = "st-filter-head";
    fHead.innerHTML = `<strong style="font-size:0.95rem">🎯 刷題篩選條件（套用於全冊、各章與各小節按鈕）</strong>`;
    fHead.appendChild(matchBadge);
    fCard.appendChild(fHead);

    const lblSrc = document.createElement("div");
    lblSrc.className = "st-filter-lbl";
    lblSrc.textContent = "📂 題本來源（可複選）";
    const srcWrap = document.createElement("div");
    srcWrap.className = "st-checks";
    for (const cat of categories) {
      const l = document.createElement("label");
      l.className = "st-check-chip";
      const cb = document.createElement("input");
      cb.type = "checkbox";
      cb.className = "st-native-cb";
      cb.checked = filterSources.has(cat.id);
      cb.addEventListener("change", () => {
        if (cb.checked) filterSources.add(cat.id);
        else filterSources.delete(cat.id);
        refreshMatchText();
      });
      const sp = document.createElement("span");
      sp.textContent = cat.name;
      l.append(cb, sp);
      srcWrap.appendChild(l);
    }

    const lblDiff = document.createElement("div");
    lblDiff.className = "st-filter-lbl";
    lblDiff.textContent = "📊 難易度（可複選）";
    const diffWrap = document.createElement("div");
    diffWrap.className = "st-checks";
    for (const [dKey, dText] of [["易", "🟢 易"], ["中", "🟡 中"], ["難", "🔴 難"]]) {
      const l = document.createElement("label");
      l.className = "st-check-chip";
      const cb = document.createElement("input");
      cb.type = "checkbox";
      cb.className = "st-native-cb";
      cb.checked = filterDiffs.has(dKey);
      cb.addEventListener("change", () => {
        if (cb.checked) filterDiffs.add(dKey);
        else filterDiffs.delete(dKey);
        refreshMatchText();
      });
      const sp = document.createElement("span");
      sp.textContent = dText;
      l.append(cb, sp);
      diffWrap.appendChild(l);
    }

    const bottomRow = document.createElement("div");
    bottomRow.style.cssText = "display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-top:12px;padding-top:10px;border-top:1px solid var(--line)";
    const sizeLbl = document.createElement("label");
    sizeLbl.style.cssText = "font-size:0.84rem;font-weight:800";
    sizeLbl.textContent = "每回出題數：";
    const sizeSel = document.createElement("select");
    sizeSel.className = "st-select";
    for (const [v, t] of [["10", "10 題（快速暖身）"], ["20", "20 題（標準段考量）"], ["40", "40 題（會考模擬量）"], ["100", "100 題（章節猛刷）"], ["all", "該範圍全部題目"]]) {
      const op = document.createElement("option");
      op.value = v;
      op.textContent = t;
      if (String(filterLimit) === v || (!Number.isFinite(filterLimit) && v === "all")) op.selected = true;
      sizeSel.appendChild(op);
    }
    sizeSel.addEventListener("change", () => {
      filterLimit = sizeSel.value === "all" ? Infinity : Number(sizeSel.value);
    });

    const unseenLbl = document.createElement("label");
    unseenLbl.className = "st-check-chip";
    const unseenCb = document.createElement("input");
    unseenCb.type = "checkbox";
    unseenCb.className = "st-native-cb";
    unseenCb.checked = filterUnseenFirst;
    unseenCb.addEventListener("change", () => {
      filterUnseenFirst = unseenCb.checked;
    });
    const unseenSp = document.createElement("span");
    unseenSp.textContent = "✨ 優先抽未做過的新題";
    unseenLbl.append(unseenCb, unseenSp);

    bottomRow.append(sizeLbl, sizeSel, unseenLbl);
    fCard.append(lblSrc, srcWrap, lblDiff, diffWrap, bottomRow);
    host.appendChild(fCard);

    // 章節卡片
    const chDone = {}, chRight = {};
    for (const r of recs) {
      if (r.ch) {
        chDone[r.ch] = (chDone[r.ch] || 0) + 1;
        if (r.c === 1) chRight[r.ch] = (chRight[r.ch] || 0) + 1;
      }
    }

    const chGrid = document.createElement("div");
    chGrid.className = "st-ch-grid";
    for (const ch of chapters) {
      const d = chDone[ch.id] || 0;
      const ok = chRight[ch.id] || 0;
      const pct = ch.total ? Math.round((d / ch.total) * 100) : 0;
      const accTxt = d ? `答對率 ${Math.round((ok / d) * 100)}%` : "尚未作答";

      const card = document.createElement("div");
      card.className = "st-ch-card";
      card.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center">
          <span class="wu" style="background:var(--gold);color:var(--brand-t,var(--brand));padding:2px 9px;border-radius:99px;font-size:0.76rem;font-weight:900">${ch.code} · ${ch.total} 題</span>
          <span class="stat" style="font-size:0.76rem">${def.badge}・${ch.category}</span>
        </div>
        <div style="font-size:1.05rem;font-weight:900">${ch.icon} ${ch.title}</div>
        <div class="st-subsec-wrap"></div>
        <div class="bar"><i style="width:${pct}%"></i></div>
        <div style="display:flex;justify-content:space-between;align-items:center;font-size:0.8rem;color:var(--muted)">
          <span>已刷 ${d}/${ch.total} · ${accTxt}</span>
          <button type="button" class="btn primary sm">刷本章 →</button>
        </div>
      `;
      const subWrap = card.querySelector(".st-subsec-wrap");
      for (const s of ch.subSections || []) {
        const sb = document.createElement("button");
        sb.type = "button";
        sb.className = "st-subsec-btn";
        sb.textContent = `${s.name} (${s.count})`;
        sb.addEventListener("click", () =>
          startFilteredQuiz({ chIds: [ch.id], subCode: s.code, titlePrefix: s.name })
        );
        subWrap.appendChild(sb);
      }
      const dBtn = card.querySelector(".st-deck-btn");
      if (dBtn) dBtn.addEventListener("click", () => openChapterDeck(ch));
      card.querySelector(".btn.primary").addEventListener("click", () =>
        startFilteredQuiz({ chIds: [ch.id], titlePrefix: `${ch.code}｜${ch.title}` })
      );
      chGrid.appendChild(card);
    }
    host.appendChild(chGrid);
  }

  function packSessionQuestions(pool, limit, unseenFirst) {
    const units = [];
    const gMap = new Map();
    for (const q of pool) {
      if (q.isGroup && q.groupId) {
        if (!gMap.has(q.groupId)) {
          const u = { items: [], unseen: false };
          gMap.set(q.groupId, u);
          units.push(u);
        }
        const u = gMap.get(q.groupId);
        u.items.push(q);
        if (!state.records[q.id]) u.unseen = true;
      } else {
        units.push({ items: [q], unseen: !state.records[q.id] });
      }
    }
    const shuf = (a) => {
      const c = [...a];
      for (let i = c.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [c[i], c[j]] = [c[j], c[i]];
      }
      return c;
    };
    const ord = unseenFirst
      ? [...shuf(units.filter((u) => u.unseen)), ...shuf(units.filter((u) => !u.unseen))]
      : shuf(units);
    const out = [];
    for (const u of ord) {
      if (out.length >= limit) break;
      for (const it of u.items) out.push(it);
    }
    return out;
  }

  async function startFilteredQuiz({ bookId = activeBookId, chIds, subCode = null, forceSource = null, titlePrefix }) {
    const effSrc = forceSource ? new Set([forceSource]) : filterSources;
    if (effSrc.size === 0 || filterDiffs.size === 0) {
      alert("請先勾選至少一種「題本來源」與「難易度」！");
      return;
    }
    await ensureManifestLoaded(bookId);
    await Promise.all(chIds.map((id) => ensureChapterLoaded(bookId, id)));
    const bank = getBank(bookId);
    const pool = [];
    for (const cid of chIds) {
      for (const q of bank[cid] || []) {
        if (subCode && q.subCode !== subCode) continue;
        if (!effSrc.has(q.sourceType)) continue;
        if (!filterDiffs.has(q.diff)) continue;
        pool.push(q);
      }
    }
    if (!pool.length) {
      alert("此篩選範圍內沒有對應題目，請放寬題源或難度條件！");
      return;
    }
    queue = packSessionQuestions(pool, filterLimit, filterUnseenFirst);
    queueTitle = `${titlePrefix}（共 ${queue.length} 題）`;
    curIdx = 0;
    sessionAns.clear();
    subView = "quiz";
    renderPane();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function renderQuizView(host) {
    const q = queue[curIdx];
    if (!q) return;
    const qBookId = q.bookId || activeBookId;
    const ch = getChapterMeta(qBookId, q.chapterId);
    const kb = getSubtopicKB(qBookId, q.subCode) || {
      name: q.subTopic || q.subCode,
      hint: "仔細閱讀題幹條件，先排除與基本定義矛盾的選項！",
      core: "掌握本節基本定義與單位換算即可破解。",
      tip: "看清題幹問的是「正確」還是「錯誤」！"
    };

    const topInfo = document.createElement("div");
    topInfo.style.cssText = "display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:8px";
    topInfo.innerHTML = `<strong>${ch ? ch.icon : "📘"} ${queueTitle}</strong><span class="topic">第 ${curIdx + 1} / ${queue.length} 題</span>`;
    host.appendChild(topInfo);

    const pills = document.createElement("div");
    pills.className = "st-pills";
    queue.forEach((it, idx) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "st-qpill";
      b.textContent = `Q${idx + 1}`;
      const a = sessionAns.get(it.id);
      if (idx === curIdx) b.classList.add("cur");
      if (a) b.classList.add(a.correct ? "ok" : "ng");
      b.addEventListener("click", () => {
        curIdx = idx;
        renderPane();
      });
      pills.appendChild(b);
    });
    host.appendChild(pills);

    const ans = sessionAns.get(q.id);
    const saved = state.bookmarkIds.includes(q.id);
    const qCard = document.createElement("div");
    qCard.className = "st-qcard";

    const meta = document.createElement("div");
    meta.style.cssText = "display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;margin-bottom:10px";
    meta.innerHTML = `
      <div style="display:flex;flex-wrap:wrap;gap:5px">
        <span class="src">${ch ? `${ch.code}｜${ch.title}` : "國三上"}</span>
        <span class="topic">${kb.name}</span>
        <span class="topic">${q.sourceBadge} #${q.qid}</span>
        <span class="topic">難度：${q.diff}</span>
      </div>
    `;
    const bmBtn = document.createElement("button");
    bmBtn.type = "button";
    bmBtn.className = "btn ghost sm";
    bmBtn.style.padding = "4px 11px";
    bmBtn.textContent = saved ? "★ 已收藏" : "☆ 收藏";
    bmBtn.addEventListener("click", () => {
      if (state.bookmarkIds.includes(q.id)) state.bookmarkIds = state.bookmarkIds.filter((x) => x !== q.id);
      else state.bookmarkIds.push(q.id);
      saveState();
      renderPane();
    });
    meta.appendChild(bmBtn);
    qCard.appendChild(meta);

    if (q.isGroup && q.groupHtml) {
      const gBox = document.createElement("div");
      gBox.className = "st-group-box";
      gBox.innerHTML = `<div class="st-group-title">${q.groupTitle || "📖 題組閱讀資料"}</div><div>${q.groupHtml.replace(/\n/g, "<br>")}</div>`;
      qCard.appendChild(gBox);
    }

    const stem = document.createElement("div");
    stem.style.cssText = "font-size:1.03rem;font-weight:800;line-height:1.8;margin-bottom:10px";
    stem.innerHTML = `${curIdx + 1}. ` + q.stemHtml.replace(/\n/g, "<br>");
    qCard.appendChild(stem);

    const hintDet = document.createElement("details");
    hintDet.className = "st-hint";
    const sum = document.createElement("summary");
    sum.textContent = "💡 思路導航（卡關時點我看破題方向，不直接暴雷答案！）";
    const hBody = document.createElement("div");
    hBody.className = "st-hint-body";
    hBody.textContent = kb.hint;
    hintDet.append(sum, hBody);
    qCard.appendChild(hintDet);

    const optsGrid = document.createElement("div");
    optsGrid.className = "st-opts-grid";
    for (const k of ["A", "B", "C", "D"]) {
      const ob = document.createElement("button");
      ob.type = "button";
      ob.className = "st-opt-btn";
      if (ans) {
        ob.disabled = true;
        if (k === q.answer) ob.classList.add("is-ok");
        else if (k === ans.selected) ob.classList.add("is-ng");
      }
      ob.innerHTML = `<span class="st-opt-k">${k}</span><span style="flex:1">${q.optionsHtml[k] || ""}</span>`;
      ob.addEventListener("click", () => chooseShuatiOpt(q, k));
      optsGrid.appendChild(ob);
    }
    qCard.appendChild(optsGrid);
    host.appendChild(qCard);

    if (ans) {
      const pool = PRAISE_BY_DIFF[q.diff] || PRAISE_BY_DIFF["中"];
      const hIdx = q.id.split("").reduce((a, c) => a + c.charCodeAt(0), 0) % pool.length;
      let intro;
      if (ans.correct) {
        intro = (state.streak >= 5 ? `🔥 連續答對 ${state.streak} 題！！` : "") + pool[hIdx];
      } else {
        const hook = q.wrongHooks?.[ans.selected];
        intro = hook
          ? `哎呀，差一點點！關於你剛剛選的 (${ans.selected})：${hook}。這題正確答案是 (${q.answer})，現在弄懂段考就穩拿分囉！`
          : `惜敗差一點點！你選了 (${ans.selected})，這題正確答案是 (${q.answer}) 喔！沒關係，老師帶你把【${kb.name}】關鍵觀念順一遍：`;
      }

      const conceptHtml = q.expHtml
        ? `${q.expHtml}<br><span style="color:var(--muted);font-size:0.88em">📌 本節核心補充：${kb.core}</span>`
        : `本題正確選項為 <strong>(${q.answer}) ${stripHtml(q.optionsHtml[q.answer])}</strong>。<br>${kb.core}`;

      const diffComment = `本題出自【${q.sourceBadge}｜${kb.name}】，命題系統難易度標定為「${q.diff}」。`;

      host.appendChild(
        createTutorFeedbackDOM({
          qKey: q.id,
          isCorrect: ans.correct,
          chosenLetter: ans.selected,
          correctLetter: q.answer,
          introLine: intro,
          conceptHtml,
          diffComment,
          quickTip: kb.tip,
          contextMeta: {
            topic: kb.name,
            stem: stripHtml(q.stemHtml),
            optsText: ["A", "B", "C", "D"].map((k) => `(${k}) ${stripHtml(q.optionsHtml[k]) || "[圖形選項]"}`).join(" ｜ "),
            ansLetter: q.answer,
            chosenLetter: ans.selected,
            isCorrect: ans.correct,
            expPlain: stripHtml(q.expHtml),
            core: kb.core,
            tip: kb.tip,
            wrongHooks: q.wrongHooks || {}
          },
          sameSubtopicProvider: () => {
            const list = ((window.SHUATI_BANK_B5 || window.SHUATI_BANKS?.b5 || {})[q.chapterId] || []).filter(
              (it) =>
                it.id !== q.id &&
                it.subCode === q.subCode &&
                !it.isGroup &&
                !it.stemHtml.includes("<img") &&
                !it.stemHtml.includes("<table") &&
                !Object.values(it.optionsHtml).some((v) => v.includes("<img"))
            );
            if (!list.length) return null;
            const pick = list[Math.floor(Math.random() * list.length)];
            return {
              qid: pick.qid,
              stem: stripHtml(pick.stemHtml),
              opts: {
                A: stripHtml(pick.optionsHtml.A),
                B: stripHtml(pick.optionsHtml.B),
                C: stripHtml(pick.optionsHtml.C),
                D: stripHtml(pick.optionsHtml.D)
              },
              ans: pick.answer,
              exp: stripHtml(pick.expHtml) || kb.core
            };
          }
        })
      );
    }

    const nav = document.createElement("div");
    nav.className = "nav";
    const prevBtn = document.createElement("button");
    prevBtn.type = "button";
    prevBtn.className = "btn ghost sm";
    prevBtn.textContent = "← 上一題";
    prevBtn.disabled = curIdx === 0;
    prevBtn.addEventListener("click", () => {
      if (curIdx > 0) {
        curIdx -= 1;
        renderPane();
      }
    });

    const nextBtn = document.createElement("button");
    nextBtn.type = "button";
    nextBtn.className = "btn primary sm";
    nextBtn.textContent = curIdx === queue.length - 1 ? "完成回題本大廳 ✓" : "下一題 →";
    nextBtn.addEventListener("click", () => {
      if (curIdx < queue.length - 1) {
        curIdx += 1;
        renderPane();
        window.scrollTo({ top: 0, behavior: "smooth" });
      } else {
        subView = "lobby";
        renderPane();
      }
    });
    nav.append(prevBtn, nextBtn);
    host.appendChild(nav);
  }

  function chooseShuatiOpt(q, key) {
    if (sessionAns.has(q.id)) return;
    const ok = key === q.answer;
    sessionAns.set(q.id, { selected: key, correct: ok });
    state.records[q.id] = { s: key, c: ok ? 1 : 0, ch: q.chapterId, bk: q.bookId || activeBookId };
    if (ok) {
      state.streak += 1;
      state.wrongIds = state.wrongIds.filter((id) => id !== q.id);
    } else {
      state.streak = 0;
      if (!state.wrongIds.includes(q.id)) state.wrongIds.unshift(q.id);
    }
    saveState();
    renderPane();
  }

  async function renderReviewView(host) {
    const def = getBookDef(activeBookId);
    const chapters = getChapters(activeBookId);
    const modeRow = document.createElement("div");
    modeRow.className = "row";
    for (const [mk, ml] of [["wrong", `📕 刷題錯題本 (${state.wrongIds.length})`], ["bookmark", `⭐ 重點收藏 (${state.bookmarkIds.length})`], ["diag", "📊 章節診斷"]]) {
      const c = document.createElement("button");
      c.type = "button";
      c.className = `chip ${reviewMode === mk ? "active" : ""}`;
      c.textContent = ml;
      c.addEventListener("click", () => {
        reviewMode = mk;
        renderPane();
      });
      modeRow.appendChild(c);
    }
    host.appendChild(modeRow);

    if (reviewMode === "diag") {
      const bk = BOOK_DEFS.some((b) => b.id === diagBook && b.enabled) ? diagBook : activeBookId;
      await ensureManifestLoaded(bk).catch(() => null);
      const cnt = {}, chDone = {}, chRight = {};
      for (const r of Object.values(state.records)) {
        const b = r.bk || "b5";
        cnt[b] = (cnt[b] || 0) + 1;
        if (b === bk && r.ch) {
          chDone[r.ch] = (chDone[r.ch] || 0) + 1;
          if (r.c === 1) chRight[r.ch] = (chRight[r.ch] || 0) + 1;
        }
      }
      diagRender(host, {
        books: BOOK_DEFS.filter((b) => b.enabled).map((b) => ({ id: b.id, label: b.badge, n: cnt[b.id] || 0, on: b.id === bk })),
        onBook: (id) => { diagBook = id; renderPane(); },
        chapters: getChapters(bk), done: chDone, right: chRight,
        onStart: async (ch) => {
          if (bk !== activeBookId) { // 題源篩選跟著冊別走，先切到那一冊
            activeBookId = bk;
            try { localStorage.setItem(ACTIVE_BOOK_STORAGE, bk); } catch (_) {}
            filterSources = new Set(getCategories(bk).map((c) => c.id));
          }
          startFilteredQuiz({ bookId: bk, chIds: [ch.id], titlePrefix: `${getBookDef(bk).badge} ${ch.code}｜${ch.title}` });
        }
      });
      return;
    }

    const ids = reviewMode === "wrong" ? state.wrongIds : state.bookmarkIds;
    if (ids.length) {
      const pairs = new Map();
      for (const id of ids) {
        const rec = state.records[id];
        const bk = rec?.bk || (id.startsWith("b") && /^b[1-6]-/.test(id) ? id.slice(0, 2) : "b5");
        if (rec?.ch) {
          pairs.set(`${bk}:${rec.ch}`, [bk, rec.ch]);
        } else {
          await ensureManifestLoaded(bk).catch(() => null);
          getChapters(bk).forEach((x) => pairs.set(`${bk}:${x.id}`, [bk, x.id]));
        }
      }
      await Promise.all([...pairs.values()].map(([bk, c]) => ensureChapterLoaded(bk, c).catch(() => null)));
    }
    const list = ids.map((id) => Q_MAP.get(id)).filter(Boolean);
    if (!list.length) {
      const empty = document.createElement("p");
      empty.className = "stat";
      empty.style.cssText = "text-align:center;margin:28px 0";
      empty.textContent = reviewMode === "wrong" ? "🎉 太棒了！目前沒有待訂正的刷題錯題！" : "尚未收藏題目，作答時可點右上角「☆ 收藏」！";
      host.appendChild(empty);
      return;
    }

    const topBar = document.createElement("div");
    topBar.className = "row";
    topBar.style.justifyContent = "space-between";
    topBar.innerHTML = `<span class="stat">共 ${list.length} 題（重測答對即自動移出錯題本）</span>`;
    const allBtn = document.createElement("button");
    allBtn.type = "button";
    allBtn.className = "btn primary sm";
    allBtn.textContent = `🔁 全部重測（${list.length} 題）`;
    allBtn.addEventListener("click", () => {
      queue = [...list];
      queueTitle = reviewMode === "wrong" ? `刷題錯題重測（${list.length} 題）` : `收藏重點特訓（${list.length} 題）`;
      curIdx = 0;
      sessionAns.clear();
      subView = "quiz";
      renderPane();
    });
    topBar.appendChild(allBtn);
    host.appendChild(topBar);

    for (const q of list.slice(0, 60)) {
      const rec = state.records[q.id];
      const qBk = q.bookId || rec?.bk || "b5";
      const subName = getSubtopicKB(qBk, q.subCode)?.name || q.subTopic || q.subCode;
      const box = document.createElement("div");
      box.className = "wrec";
      box.innerHTML = `
        <div class="wtop">
          <span class="wu">[${getBookDef(qBk).badge}] ${subName}</span>
          <span class="topic">${q.sourceBadge} #${q.qid}・${q.diff}</span>
        </div>
        <div class="wq">${q.stemHtml.replace(/\n/g, "<br>")}</div>
        <div class="wa" style="justify-content:space-between;align-items:center">
          <span>${rec ? `上次選 (${rec.s}) ｜ ` : ""}<b class="wok">正解 (${q.answer})</b></span>
          <button type="button" class="btn ghost sm">單題重練 & 問家教 →</button>
        </div>
      `;
      box.querySelector("button").addEventListener("click", () => {
        queue = [q];
        queueTitle = `${subName} 單題特訓`;
        curIdx = 0;
        sessionAns.clear();
        subView = "quiz";
        renderPane();
      });
      host.appendChild(box);
    }
  }

  // ===== 設定視窗與 PWA 安裝控制 =====
  function setupSettingsAndPWA() {
    const dlg = document.getElementById("st-settings-dialog");
    const openBtn = document.getElementById("st-open-settings");
    const keyIn = document.getElementById("st-api-key-in");
    const testBtn = document.getElementById("st-test-key-btn");
    const msgEl = document.getElementById("st-key-msg");
    const THEME_KEY = "nat_color_scheme";
    const metaScheme = document.querySelector('meta[name="color-scheme"]');
    const sysLbl = document.getElementById("st-theme-sys-lbl");
    const sysMq = window.matchMedia("(prefers-color-scheme: dark)");

    function syncThemeUI() {
      let stored = "light dark";
      try {
        const v = localStorage.getItem(THEME_KEY);
        if (v === "light" || v === "dark") stored = v;
      } catch (_) {}
      if (metaScheme) metaScheme.content = stored;
      if (sysLbl) sysLbl.textContent = `🖥️ 跟隨系統 (${sysMq.matches ? "深色" : "淺色"})`;
      document.querySelectorAll('input[name="st-theme-mode"]').forEach((r) => {
        r.checked = r.value === stored;
      });
    }

    syncThemeUI();
    sysMq.addEventListener("change", () => {
      if (sysLbl) sysLbl.textContent = `🖥️ 跟隨系統 (${sysMq.matches ? "深色" : "淺色"})`;
    });
    window.addEventListener("storage", (e) => {
      if (e.key === THEME_KEY) syncThemeUI();
    });
    document.querySelectorAll('input[name="st-theme-mode"]').forEach((r) => {
      r.addEventListener("change", () => {
        const val = r.value;
        try {
          if (val === "light" || val === "dark") localStorage.setItem(THEME_KEY, val);
          else localStorage.removeItem(THEME_KEY);
        } catch (_) {}
        if (metaScheme) metaScheme.content = val;
      });
    });

    if (dlg && openBtn) {
      if (!("closedBy" in HTMLDialogElement.prototype)) {
        const out = (e) => {
          const r = dlg.getBoundingClientRect();
          return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
        };
        let downOut = false;
        dlg.addEventListener("pointerdown", (e) => { downOut = e.target === dlg && out(e); });
        dlg.addEventListener("pointerup", (e) => { if (downOut && e.target === dlg && out(e)) dlg.close(); });
      }

      openBtn.addEventListener("click", () => {
        syncThemeUI();
        if (keyIn) keyIn.value = getApiKey();
        if (msgEl) msgEl.textContent = "";
        dlg.showModal();
      });

      dlg.addEventListener("close", () => {
        if (dlg.returnValue === "save" && keyIn) {
          try {
            const v = keyIn.value.trim();
            if (v) localStorage.setItem(API_KEY_STORAGE, v);
            else localStorage.removeItem(API_KEY_STORAGE);
          } catch (_) {}
          updateHeaderPill();
          if (document.getElementById("pane-shuati")?.classList.contains("show")) renderPane();
        }
        dlg.returnValue = "";
      });

      if (testBtn && keyIn && msgEl) {
        testBtn.addEventListener("click", async () => {
          const k = keyIn.value.trim();
          if (!k) {
            msgEl.style.color = "#b45309";
            msgEl.textContent = "請先貼上 Gemini API Key 再測試（留空儲存則使用內建智慧家教）。";
            return;
          }
          msgEl.style.color = "var(--muted)";
          msgEl.textContent = "測試連線中…";
          try {
            const r = await fetch(
              `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(k)}`,
              {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ contents: [{ parts: [{ text: "回覆OK" }] }] })
              }
            );
            if (r.ok) {
              msgEl.style.color = "#15803d";
              msgEl.textContent = "✅ 連線成功！按下方「儲存設定」即可啟用即時對話！";
            } else {
              msgEl.style.color = "#c62828";
              msgEl.textContent = `❌ 金鑰驗證未通過（HTTP ${r.status}）。`;
            }
          } catch (_) {
            msgEl.style.color = "#c62828";
            msgEl.textContent = "❌ 網路連線失敗，請檢查網路狀態。";
          }
        });
      }
    }

    // PWA Service Worker & Web Install / beforeinstallprompt
    if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
      navigator.serviceWorker.register("./sw.js").catch(() => {});
    }

    const installBtn = document.getElementById("install-app-btn");
    const installStatus = document.getElementById("install-status");
    const supportsWebInstall = typeof Navigator.prototype.install === "function";
    let deferredPrompt;

    if (installBtn) {
      if (supportsWebInstall) installBtn.hidden = false;
      window.addEventListener("beforeinstallprompt", (e) => {
        e.preventDefault();
        deferredPrompt = e;
        if (!supportsWebInstall) installBtn.hidden = false;
      });
      window.addEventListener("appinstalled", () => {
        deferredPrompt = undefined;
        installBtn.hidden = true;
        if (installStatus) installStatus.textContent = "已成功安裝自然科學習網 APP。";
      });
      installBtn.addEventListener("click", async () => {
        if (installBtn.getAttribute("aria-disabled") === "true") return;
        installBtn.setAttribute("aria-disabled", "true");
        try {
          if (supportsWebInstall) {
            await navigator.install();
            installBtn.hidden = true;
          } else if (deferredPrompt) {
            const pe = deferredPrompt;
            deferredPrompt = undefined;
            await pe.prompt();
            const { outcome } = await pe.userChoice;
            if (installStatus) installStatus.textContent = outcome === "accepted" ? "已安裝 APP。" : "已取消安裝。";
            if (!deferredPrompt) installBtn.hidden = true;
          }
        } catch (err) {
          if (err.name !== "AbortError") console.error(err);
        } finally {
          installBtn.removeAttribute("aria-disabled");
        }
      });
    }

    updateHeaderPill();

    // 支援網址參數 ?tab=shuati 直接開啟 AI 刷題王
    const params = new URLSearchParams(location.search);
    if (params.get("tab") === "shuati") {
      const t = document.querySelector('.tab[data-tab="shuati"]');
      if (t) t.click();
    }
  }

  window.NAT_SHUATI = {
    renderPane,
    enhanceQuizFeedback,
    pullCloudState
  };

  preloadEnabledManifests();
  setupSettingsAndPWA();
  pullCloudState();
  if (document.getElementById("pane-shuati")?.classList.contains("show")) {
    renderPane();
  }
})();

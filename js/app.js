/* 雅思阅读精修库 PWA */
let DATA = null;
let state = { part: "all", q: "" };
let sprintState = { part: "all", q: "", onlyUnread: true };
let highState = { album: "all", q: "", onlyUnread: false };
let viewMode = "read";
const DATA_VERSION = "20261203";

const recById = (id) => DATA.records.find((r) => r.id === id);

/* 高频文章：属于任一高频专辑（去重） */
function highIdAll() {
  return Object.keys(window.FREQ.unitAlbums).filter((uid) =>
    window.FREQ.unitAlbums[uid].some((a) =>
      window.FREQ.highAlbumIds.includes(a)));
}
function albumShort(aid) {
  return String(window.FREQ.albums[aid] || aid).replace("Z家阅读", "");
}

/* 已读进度，持久化到本机 localStorage */
const STORE_KEY = "ielts_read_ids_v1";
let readSet = new Set();
try {
  readSet = new Set(JSON.parse(localStorage.getItem(STORE_KEY) || "[]"));
} catch (e) { readSet = new Set(); }
function saveRead() {
  localStorage.setItem(STORE_KEY, JSON.stringify([...readSet]));
}
function toggleRead(id) {
  if (readSet.has(id)) readSet.delete(id);
  else readSet.add(id);
  saveRead();
}

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s == null ? "" : s)
  .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
  .replace(/"/g, "&quot;");

async function fetchJSON(url, tries) {
  let lastErr = null;
  for (let i = 0; i < tries; i++) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 15000);
    try {
      const sep = url.includes("?") ? "&" : "?";
      const r = await fetch(url + sep + "_r=" + i + "_" + Date.now(), { signal: ctrl.signal });
      clearTimeout(timer);
      if (!r.ok) throw new Error("HTTP " + r.status);
      return await r.json();
    } catch (e) {
      clearTimeout(timer);
      lastErr = e;
    }
  }
  throw lastErr || new Error("加载超时");
}

async function boot() {
  try {
    DATA = await fetchJSON("data/app_data.json?v=" + DATA_VERSION, 3);
    buildFilters();
    buildSprintFilters();
    buildHighFilters();
    bindEvents();
    renderList();
    if (location.hash) handleRoute();
  } catch (e) {
    $("loading").textContent = "加载失败：" + (e && e.message) + "，请刷新重试。";
    return;
  }
  $("loading").classList.add("hidden");
}

function buildFilters() {
  const pf = $("albumFilters")
  pf.innerHTML = chip("all", "全部", true) +
    ["Part 1", "Part 2", "Part 3"].map((p) => chip(p, p)).join("");
  $("typeFilters").innerHTML = "";

  pf.querySelectorAll(".chip").forEach((c) => {
    c.addEventListener("click", () => {
      pf.querySelectorAll(".chip").forEach((x) => x.classList.remove("active"));
      c.classList.add("active");
      state.part = c.dataset.val;
      renderList();
    });
  });
}

function chip(val, label, active) {
  return `<button class="chip${active ? " active" : ""}" data-val="${esc(val)}">${esc(label)}</button>`;
}

function buildSprintFilters() {
  const sf = $("sprintFilters");
  sf.innerHTML = chip("all", "全部", true) +
    ["Part 1", "Part 2", "Part 3"].map((p) => chip(p, p)).join("");
  sf.querySelectorAll(".chip").forEach((c) => {
    c.addEventListener("click", () => {
      sf.querySelectorAll(".chip").forEach((x) => x.classList.remove("active"));
      c.classList.add("active");
      sprintState.part = c.dataset.val;
      renderSprint();
    });
  });
}

function buildHighFilters() {
  const hf = $("highAlbumFilters");
  hf.innerHTML = chip("all", "全部高频", true) +
    window.FREQ.highAlbumIds.map((aid) => chip(aid, albumShort(aid))).join("");
  hf.querySelectorAll(".chip").forEach((c) => {
    c.addEventListener("click", () => {
      hf.querySelectorAll(".chip").forEach((x) => x.classList.remove("active"));
      c.classList.add("active");
      highState.album = c.dataset.val;
      renderHigh();
    });
  });
}

function bindEvents() {
  $("searchInput").addEventListener("input", (e) => {
    state.q = e.target.value.trim().toLowerCase();
    renderList();
  });
  $("sprintSearch").addEventListener("input", (e) => {
    sprintState.q = e.target.value.trim().toLowerCase();
    renderSprint();
  });
  $("sprintUnreadToggle").addEventListener("click", () => {
    sprintState.onlyUnread = !sprintState.onlyUnread;
    renderSprint();
  });
  $("highSearch").addEventListener("input", (e) => {
    highState.q = e.target.value.trim().toLowerCase();
    renderHigh();
  });
  $("highUnreadToggle").addEventListener("click", () => {
    highState.onlyUnread = !highState.onlyUnread;
    renderHigh();
  });
  $("modeRead").addEventListener("click", () => switchMode("read"));
  $("modeSprint").addEventListener("click", () => switchMode("sprint"));
  $("modeHigh").addEventListener("click", () => switchMode("high"));
  $("backBtn").addEventListener("click", () => { location.hash = ""; });
  window.addEventListener("hashchange", handleRoute);

  /* 冲刺卡片：折叠 + 已读，事件委托，避免重渲染丢失展开状态 */
  $("sprintList").addEventListener("click", (e) => {
    const card = e.target.closest(".sprint-card");
    if (!card) return;
    const act = e.target.closest("[data-act]");
    if (!act) return;
    if (act.dataset.act === "read") {
      e.stopPropagation();
      const wasRead = readSet.has(card.dataset.id);
      toggleRead(card.dataset.id);
      if (!wasRead && sprintState.onlyUnread) {
        card.remove();
        renderSprintProgress();
        updateSprintCount();
        if (!document.querySelectorAll("#sprintList .sprint-card").length) {
          $("sprintList").innerHTML =
            `<li class="sp-empty">🎉 这一部分已经全部读完啦</li>`;
        }
      } else {
        updateSprintCard(card);
        renderSprintProgress();
        updateSprintCount();
      }
    } else if (act.dataset.act === "full") {
      e.stopPropagation();
      location.hash = "p/" + card.dataset.id;
    } else if (act.dataset.act === "toggle") {
      const body = card.querySelector(".sp-body");
      const open = body.classList.toggle("hidden") === false;
      card.classList.toggle("is-open", open);
    }
  });

  /* 高频卡片：进详情 / 看要点 / 已读，事件委托 */
  $("highList").addEventListener("click", (e) => {
    const card = e.target.closest(".hf-card");
    if (!card) return;
    const act = e.target.closest("[data-act]");
    if (!act) return;
    if (act.dataset.act === "full") {
      location.hash = "p/" + card.dataset.id;
    } else if (act.dataset.act === "points") {
      const box = card.querySelector(".hf-points");
      const open = box.classList.toggle("hidden") === false;
      act.textContent = open ? "收起要点 ▴" : "查看要点 ▾";
    } else if (act.dataset.act === "read") {
      e.stopPropagation();
      const wasRead = readSet.has(card.dataset.id);
      toggleRead(card.dataset.id);
      if (!wasRead && highState.onlyUnread) {
        card.remove();
        renderHighProgress();
        updateHighCount();
        if (!document.querySelectorAll("#highList .hf-card").length) {
          $("highList").innerHTML =
            `<li class="sp-empty">🎉 这一部分高频题已经全部读完啦</li>`;
        }
      } else {
        updateHighCard(card);
        renderHighProgress();
        updateHighCount();
      }
    }
  });
}

function switchMode(mode) {
  if (mode === viewMode) return;
  viewMode = mode;
  $("modeRead").classList.toggle("active", mode === "read");
  $("modeSprint").classList.toggle("active", mode === "sprint");
  $("modeHigh").classList.toggle("active", mode === "high");
  if (location.hash) { location.hash = ""; return; }
  showHome();
}

function filtered() {
  return DATA.records.filter((r) => {
    if (state.part !== "all" && r.part !== state.part) return false;
    if (state.q && !(r.title.toLowerCase().includes(state.q) ||
      (r.titleZh || "").toLowerCase().includes(state.q))) return false;
    return true;
  });
}

function renderProgress() {
  const total = DATA.records.length;
  const read = DATA.records.reduce((n, r) => n + (readSet.has(r.id) ? 1 : 0), 0);
  const pct = total ? Math.round((read / total) * 100) : 0;
  $("totalCount").textContent = total;
  $("readCount").textContent = read;
  $("readPct").textContent = pct + "%";
  // 已有已读但百分比四舍五入为 0 时，给进度条一个最小可见宽度
  const barW = pct === 0 && read > 0 ? 2 : pct;
  $("progressFill").style.width = barW + "%";
}

function renderList() {
  const list = filtered();
  const readInList = list.reduce((n, r) => n + (readSet.has(r.id) ? 1 : 0), 0);
  $("countText").textContent = `共 ${list.length} 篇，本页已读 ${readInList} 篇`;
  renderProgress();
  $("articleList").innerHTML = list.map((r) => {
    const done = readSet.has(r.id);
    const partBadge = `<span class="badge album">${esc(r.part)}</span>`;
    const typeBadges = r.types.map((t) =>
      `<span class="badge">${esc(DATA.typeZh[t] || t)}</span>`).join("");
    const readBadge = done
      ? `<span class="badge done">已读 ✓</span>`
      : `<span class="badge undone">未读</span>`;
    return `<li class="article-card${done ? " is-done" : ""}" data-id="${esc(r.id)}">
      <div class="t">${esc(r.title)}</div>
      <div class="tz">${esc(r.titleZh || "")}</div>
      <div class="badges">${partBadge}${readBadge}${typeBadges}</div>
    </li>`;
  }).join("");
  document.querySelectorAll(".article-card").forEach((c) => {
    c.addEventListener("click", () => { location.hash = "p/" + c.dataset.id; });
  });
}

/* ---------- 首页视图切换 ---------- */
function showHome() {
  $("detailView").classList.add("hidden");
  $("backBtn").classList.add("hidden");
  $("modeBar").classList.remove("hidden");
  $("listView").classList.add("hidden");
  $("sprintView").classList.add("hidden");
  $("highView").classList.add("hidden");
  if (viewMode === "sprint") {
    $("sprintView").classList.remove("hidden");
    $("pageTitle").textContent = "冲刺速览";
    renderSprint();
  } else if (viewMode === "high") {
    $("highView").classList.remove("hidden");
    $("pageTitle").textContent = "高频题汇总";
    renderHigh();
  } else {
    $("listView").classList.remove("hidden");
    $("pageTitle").textContent = "雅思阅读精修库";
    renderList();
  }
}

/* ---------- 详情页 ---------- */
function handleRoute() {
  const m = location.hash.match(/^#p\/(.+)$/);
  if (m) {
    const r = DATA.records.find((x) => x.id === m[1]);
    if (r) { showDetail(r); return; }
  }
  showHome();
}

function showDetail(r) {
  $("listView").classList.add("hidden");
  $("sprintView").classList.add("hidden");
  $("highView").classList.add("hidden");
  $("modeBar").classList.add("hidden");
  $("backBtn").classList.remove("hidden");
  $("pageTitle").textContent = "文章详情";

  const sentencesHtml = r.sentences.map((s) => {
    const ms = r.marks[s.i];
    if (!ms) {
      return `<div class="sentence">
        <div class="en">${esc(s.en)}</div>
        <div class="zh">${esc(s.zh)}</div>
      </div>`;
    }
    const qs = [...new Set(ms.map((x) => x.q))].sort((a, b) => a - b);
    const stems = ms.filter((x) => x.stemZh)
      .map((x) => `<div class="stem-line"><span class="qnum">Q${x.q}</span>${esc(x.stemZh)}</div>`)
      .join("");
    return `<div class="sentence hl">
      <div class="en"><span class="qmark">Q${qs.join(",")}</span>${esc(s.en)}</div>
      <div class="zh">${esc(s.zh)}</div>
      ${stems ? `<button class="stem-toggle" data-open="0">查看题目中文 ▾</button>
        <div class="stem-box hidden">${stems}</div>` : ""}
    </div>`;
  }).join("");

  const summaryHtml = (r.summary || r.attitude) ? `
    <div class="article-insight">
      <div class="insight-title">📖 文章解读</div>
      ${r.summary ? `<div class="insight-row"><span class="insight-label">主要内容</span><div class="insight-text">${esc(r.summary)}</div></div>` : ""}
      ${r.attitude ? `<div class="insight-row"><span class="insight-label">作者态度</span><div class="insight-text">${esc(r.attitude)}</div></div>` : ""}
    </div>` : "";

  const done = readSet.has(r.id);
  $("detailView").innerHTML = `
    <div class="detail-head">
      <h2>${esc(r.title)}</h2>
      <div class="sub">${esc(r.titleZh || "")}</div>
    </div>
    <div class="section-label">文章（答案句已标黄，点开看题目中文）</div>
    ${sentencesHtml}
    ${summaryHtml}
    <div class="detail-actions">
      <button id="markReadBtn" class="mark-read-btn${done ? " is-done" : ""}">
        ${done ? "✓ 已读完（点此取消标记）" : "标记为已读完"}
      </button>
    </div>`;
  $("detailView").classList.remove("hidden");

  $("detailView").querySelectorAll(".stem-toggle").forEach((btn) => {
    btn.addEventListener("click", () => {
      const box = btn.nextElementSibling;
      const open = box.classList.toggle("hidden") === false;
      btn.textContent = open ? "收起题目 ▴" : "查看题目中文 ▾";
    });
  });

  $("markReadBtn").addEventListener("click", () => {
    toggleRead(r.id);
    const nowDone = readSet.has(r.id);
    const btn = $("markReadBtn");
    btn.classList.toggle("is-done", nowDone);
    btn.textContent = nowDone ? "✓ 已读完（点此取消标记）" : "标记为已读完";
    renderProgress();
    renderHighProgress();
  });
  window.scrollTo(0, 0);
}

/* ---------- 冲刺速览（独立板块） ---------- */
function sprintFiltered() {
  return DATA.records.filter((r) => {
    if (sprintState.part !== "all" && r.part !== sprintState.part) return false;
    if (sprintState.onlyUnread && readSet.has(r.id)) return false;
    if (sprintState.q && !(r.title.toLowerCase().includes(sprintState.q) ||
      (r.titleZh || "").toLowerCase().includes(sprintState.q))) return false;
    return true;
  });
}

function renderSprintProgress() {
  const total = DATA.records.length;
  const read = DATA.records.reduce((n, r) => n + (readSet.has(r.id) ? 1 : 0), 0);
  const pct = total ? Math.round((read / total) * 100) : 0;
  $("spRead").textContent = read;
  $("spTotal").textContent = total;
  $("spLeft").textContent = total - read;
  $("spProgressFill").style.width = (pct === 0 && read > 0 ? 2 : pct) + "%";
}

function updateSprintCount() {
  const list = sprintFiltered();
  if (sprintState.onlyUnread) {
    $("sprintCount").textContent = `本部分还剩 ${list.length} 篇未读`;
  } else {
    const readN = list.reduce((n, r) => n + (readSet.has(r.id) ? 1 : 0), 0);
    $("sprintCount").textContent =
      `本部分 ${list.length} 篇，已读 ${readN} 篇，剩 ${list.length - readN} 篇`;
  }
}

function updateUnreadToggle() {
  const btn = $("sprintUnreadToggle");
  if (!btn) return;
  btn.classList.toggle("active", sprintState.onlyUnread);
  btn.textContent = sprintState.onlyUnread ? "✅ 只看未读" : "显示全部";
}

function renderSprint() {
  renderSprintProgress();
  updateUnreadToggle();
  const list = sprintFiltered();
  updateSprintCount();
  if (!list.length) {
    $("sprintList").innerHTML =
      `<li class="sp-empty">🎉 ${sprintState.onlyUnread ? "这一部分已经全部读完啦" : "没有匹配的文章"}</li>`;
    return;
  }
  $("sprintList").innerHTML = list.map((r) => {
    const done = readSet.has(r.id);
    const points = r.points.map((p) =>
      `<li class="sp-point"><span class="sp-q">Q${esc(p.q)}</span>${esc(p.t)}</li>`).join("");
    return `<li class="sprint-card${done ? " is-done" : ""}" data-id="${esc(r.id)}">
      <div class="sp-head" data-act="toggle">
        <div class="sp-title">
          <span class="sp-t">${esc(r.title)}</span>
          <span class="sp-part">${esc(r.part)}</span>
        </div>
        <div class="sp-tz">${esc(r.titleZh || "")}</div>
        <div class="sp-gist">🎯 ${esc(r.gist || "")}</div>
        <span class="sp-chevron">▾</span>
      </div>
      <div class="sp-body hidden">
        <ul class="sp-points">${points}</ul>
        <button type="button" class="sp-full-btn" data-act="full">📖 查看完整中英对照文章</button>
        <button type="button" class="sp-read-btn${done ? " is-done" : ""}" data-act="read">
          ${done ? "✓ 已读完（点此取消）" : "标记已读完"}
        </button>
      </div>
    </li>`;
  }).join("");
}

function updateSprintCard(card) {
  const done = readSet.has(card.dataset.id);
  card.classList.toggle("is-done", done);
  const btn = card.querySelector(".sp-read-btn");
  btn.classList.toggle("is-done", done);
  btn.textContent = done ? "✓ 已读完（点此取消）" : "标记已读完";
}

/* ---------- 高频题汇总（独立板块） ---------- */
function highFiltered() {
  return highIdAll()
    .filter((uid) => {
      const r = recById(uid);
      if (!r) return false;
      const alids = window.FREQ.unitAlbums[uid];
      if (highState.album !== "all" && !alids.includes(highState.album)) return false;
      if (highState.onlyUnread && readSet.has(uid)) return false;
      if (highState.q && !(r.title.toLowerCase().includes(highState.q) ||
        (r.titleZh || "").toLowerCase().includes(highState.q))) return false;
      return true;
    })
    .map(recById);
}

function renderHighProgress() {
  const all = highIdAll();
  const read = all.filter((id) => readSet.has(id)).length;
  const pct = all.length ? Math.round((read / all.length) * 100) : 0;
  $("hfRead").textContent = read;
  $("hfTotal").textContent = all.length;
  $("hfPct").textContent = pct + "%";
  $("hfProgressFill").style.width = (pct === 0 && read > 0 ? 2 : pct) + "%";
}

function updateHighCount() {
  const list = highFiltered();
  const readN = list.filter((r) => readSet.has(r.id)).length;
  $("highCount").textContent =
    `本部分 ${list.length} 篇，已读 ${readN} 篇，剩 ${list.length - readN} 篇`;
  const btn = $("highUnreadToggle");
  btn.classList.toggle("active", highState.onlyUnread);
  btn.textContent = highState.onlyUnread ? "✅ 只看未读" : "只看未读";
}

function updateHighCard(card) {
  const done = readSet.has(card.dataset.id);
  card.classList.toggle("is-done", done);
  const btn = card.querySelector(".hf-read");
  btn.classList.toggle("is-done", done);
  btn.textContent = done ? "✓ 已读（点此取消）" : "标记已读";
}

function renderHigh() {
  renderHighProgress();
  const list = highFiltered();
  updateHighCount();
  if (!list.length) {
    $("highList").innerHTML =
      `<li class="sp-empty">🎉 ${highState.onlyUnread ? "这一部分高频题已经全部读完啦" : "没有匹配的文章"}</li>`;
    return;
  }
  $("highList").innerHTML = list.map((r) => {
    const done = readSet.has(r.id);
    const points = r.points.map((p) =>
      `<li class="sp-point"><span class="sp-q">Q${esc(p.q)}</span>${esc(p.t)}</li>`).join("");
    const tags = window.FREQ.unitAlbums[r.id]
      .filter((a) => window.FREQ.highAlbumIds.includes(a))
      .map((a) => `<span class="hf-tag">${esc(albumShort(a))}</span>`).join("");
    return `<li class="sprint-card hf-card${done ? " is-done" : ""}" data-id="${esc(r.id)}">
      <div class="hf-main" data-act="full">
        <div class="sp-title">
          <span class="sp-t">${esc(r.title)}</span>
          <span class="sp-part">${esc(r.part)}</span>
        </div>
        <div class="sp-tz">${esc(r.titleZh || "")}</div>
        <div class="sp-gist">🎯 ${esc(r.gist || "")}</div>
        <div class="hf-tags">${tags}</div>
      </div>
      <div class="hf-points hidden"><ul class="sp-points">${points}</ul></div>
      <div class="hf-actions">
        <button type="button" class="hf-points-btn" data-act="points">查看要点 ▾</button>
        <button type="button" class="hf-read${done ? " is-done" : ""}" data-act="read">
          ${done ? "✓ 已读（点此取消）" : "标记已读"}
        </button>
      </div>
    </li>`;
  }).join("");
}

boot();

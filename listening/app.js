/* 雅思听力冲刺 —— 交互逻辑 */
(function () {
  "use strict";

  var STORE_KEY = "ielts_listening_done_v1";
  var SHOW_KEY = "ielts_listening_showall_v1";

  var done = {};
  try { done = JSON.parse(localStorage.getItem(STORE_KEY)) || {}; } catch (e) { done = {}; }
  var showAll = localStorage.getItem(SHOW_KEY) === "1";

  var currentAudio = null;
  var currentAudioBtn = null;

  function saveDone() {
    localStorage.setItem(STORE_KEY, JSON.stringify(done));
  }

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  /* ---------------- 音频 ---------------- */
  function stopAudio() {
    if (currentAudio) {
      currentAudio.pause();
      currentAudio = null;
    }
    if (currentAudioBtn) {
      currentAudioBtn.classList.remove("playing");
      currentAudioBtn.textContent = "▶ 播放音频";
      currentAudioBtn = null;
    }
  }

  function toggleAudio(btn, url) {
    if (currentAudioBtn === btn && currentAudio) {
      stopAudio();
      return;
    }
    stopAudio();
    var a = new Audio(url);
    currentAudio = a;
    currentAudioBtn = btn;
    btn.classList.add("playing");
    btn.textContent = "⏸ 暂停";
    a.play().catch(function () {
      btn.classList.remove("playing");
      btn.textContent = "▶ 播放音频";
    });
    a.addEventListener("ended", function () {
      btn.classList.remove("playing");
      btn.textContent = "▶ 播放音频";
      currentAudio = null;
      currentAudioBtn = null;
    });
  }

  /* ---------------- Part 1 / Part 4 ---------------- */
  function renderFill(container, list) {
    var html = "";
    list.forEach(function (item) {
      var isDone = !!done[item.id];
      var qa = item.qa.map(function (r) {
        return (
          '<div class="qa-row">' +
            '<div class="qa-top">' +
              '<span class="qnum">' + esc(r.q) + '</span>' +
              '<span class="ask">' + esc(r.ask) + '</span>' +
            '</div>' +
            '<div class="answer">' +
              '<span class="ans-mask" data-ans="' + esc(r.ans) + '">' + esc(r.ans) + '</span>' +
              '<span class="tap-hint">点色块显示 / 再点隐藏</span>' +
            '</div>' +
          '</div>'
        );
      }).join("");

      html += (
        '<div class="card' + (isDone ? " done" : "") + '" data-id="' + esc(item.id) + '">' +
          '<button class="card-head" type="button">' +
            '<div class="card-title">' +
              '<h3>' + esc(item.title) + '</h3>' +
              '<span class="zh">' + esc(item.titleZh) + '</span>' +
              (isDone ? '<span class="badge-done">已读</span>' : "") +
              '<span class="chev">▼</span>' +
            '</div>' +
            '<p class="scene">' + esc(item.scene) + '</p>' +
          '</button>' +
          '<div class="card-tools">' +
            '<button class="audio-btn" type="button" data-audio="' + esc(item.audio) + '">▶ 播放音频</button>' +
            '<button class="mark-btn' + (isDone ? " marked" : "") + '" type="button">' +
              (isDone ? "✓ 已读" : "标记已读") +
            '</button>' +
          '</div>' +
          '<div class="card-body">' + qa + '</div>' +
        '</div>'
      );
    });
    container.innerHTML = html || '<div class="empty-note">没有匹配的内容</div>';
  }

  /* ---------------- 方位词库 ---------------- */
  function renderDirection(container) {
    var groups = "";
    Object.keys(window.DIRECTION).forEach(function (key) {
      var isSteps = key === "记忆四步法";
      var lis = window.DIRECTION[key].map(function (line, i) {
        return '<li' + (isSteps ? ' data-n="' + (i + 1) + '"' : "") + '>' + esc(line) + "</li>";
      }).join("");
      groups +=
        '<div class="dir-group' + (isSteps ? " dir-steps" : "") + '">' +
          "<h4>" + esc(key) + "</h4><ul>" + lis + "</ul>" +
        "</div>";
    });

    container.innerHTML =
      '<div class="dir-lib open">' +
        '<button class="dir-head" type="button">' +
          "<span>🧭 地图题万能方位词库（先背这个）</span><span class=\"chev\">▼</span>" +
        "</button>" +
        '<div class="dir-content">' + groups + "</div>" +
      "</div>";
  }

  /* ---------------- 地图 ---------------- */
  function renderMap(container, list) {
    var lib = document.createElement("div");
    renderDirection(lib);

    var html = "";
    list.forEach(function (item) {
      var isDone = !!done[item.id];
      var maps = item.maps.map(function (m) {
        var rows = m.items.map(function (it) {
          return (
            '<div class="map-item">' +
              '<div class="place">' +
                '<span class="letter" data-letter="' + esc(it.letter) + '">' + esc(it.letter) + "</span>" +
                "<span>" + esc(it.place) + "</span>" +
              "</div>" +
              '<p class="loc">' + esc(it.loc) + "</p>" +
              '<p class="sent">' + esc(it.sent) + "</p>" +
            "</div>"
          );
        }).join("");

        return (
          '<div class="map-img-wrap"><img src="' + esc(m.image) + '" alt="map" loading="lazy"></div>' +
          '<p class="map-range">' + esc(m.range || "") + "</p>" +
          rows
        );
      }).join("");

      html += (
        '<div class="card' + (isDone ? " done" : "") + '" data-id="' + esc(item.id) + '">' +
          '<button class="card-head" type="button">' +
            '<div class="card-title">' +
              "<h3>" + esc(item.title) + "</h3>" +
              '<span class="zh">' + esc(item.titleZh) + "</span>" +
              (isDone ? '<span class="badge-done">已读</span>' : "") +
              '<span class="chev">▼</span>' +
            "</div>" +
          "</button>" +
          '<div class="card-tools">' +
            '<button class="audio-btn" type="button" data-audio="' + esc(item.audio) + '">▶ 播放音频</button>' +
            '<button class="mark-btn' + (isDone ? " marked" : "") + '" type="button">' +
              (isDone ? "✓ 已读" : "标记已读") +
            "</button>" +
          "</div>" +
          '<div class="card-body">' + maps + "</div>" +
        "</div>"
      );
    });

    container.innerHTML = lib.innerHTML + html || '<div class="empty-note">没有匹配的内容</div>';
  }

  /* ---------------- 进度 ---------------- */
  var allIds = []
    .concat(window.P1_DATA.map(function (x) { return x.id; }))
    .concat(window.P4_DATA.map(function (x) { return x.id; }))
    .concat(window.MAP_DATA.map(function (x) { return x.id; }));

  function updateProgress() {
    var total = allIds.length;
    var n = allIds.filter(function (id) { return done[id]; }).length;
    var pct = total ? Math.round((n / total) * 100) : 0;
    document.getElementById("progressBar").style.width = pct + "%";
    document.getElementById("progressDone").textContent = n + " / " + total + " 篇";
    document.getElementById("progressPct").textContent = pct + "%";
  }

  /* ---------------- 过滤与重渲染 ---------------- */
  var currentTab = "p1";

  function visibleList(list) {
    var kw = (document.getElementById("searchInput").value || "").trim().toLowerCase();
    return list.filter(function (x) {
      var passRead = showAll || !done[x.id];
      var hay = (x.title + " " + (x.titleZh || "") + " " + (x.scene || "")).toLowerCase();
      var passKw = !kw || hay.indexOf(kw) !== -1;
      return passRead && passKw;
    });
  }

  function rerender() {
    var c = document.getElementById("panel-" + currentTab);
    if (currentTab === "p1") renderFill(c, visibleList(window.P1_DATA));
    else if (currentTab === "p4") renderFill(c, visibleList(window.P4_DATA));
    else renderMap(c, visibleList(window.MAP_DATA));
    updateProgress();
  }

  /* ---------------- 事件 ---------------- */
  document.querySelectorAll(".tab").forEach(function (tab) {
    tab.addEventListener("click", function () {
      stopAudio();
      document.querySelectorAll(".tab").forEach(function (t) { t.classList.remove("active"); });
      document.querySelectorAll(".panel").forEach(function (p) { p.classList.remove("active"); });
      tab.classList.add("active");
      currentTab = tab.dataset.tab;
      document.getElementById("panel-" + currentTab).classList.add("active");
      document.getElementById("searchInput").value = "";
      rerender();
    });
  });

  document.getElementById("searchInput").addEventListener("input", rerender);

  document.getElementById("toggleRead").addEventListener("click", function () {
    showAll = !showAll;
    localStorage.setItem(SHOW_KEY, showAll ? "1" : "0");
    this.textContent = showAll ? "只看未读" : "显示全部";
    rerender();
  });
  document.getElementById("toggleRead").textContent = showAll ? "只看未读" : "显示全部";

  /* 事件委托：卡片展开、答案、字母、音频、已读、词库 */
  document.querySelectorAll(".panel").forEach(function (panel) {
    panel.addEventListener("click", function (e) {
      var t = e.target;

      if (t.classList.contains("ans-mask")) {
        t.classList.toggle("revealed");
        return;
      }
      if (t.classList.contains("letter")) {
        t.classList.toggle("revealed");
        return;
      }
      if (t.classList.contains("dir-head")) {
        var lib = t.closest(".dir-lib");
        if (lib) lib.classList.toggle("open");
        return;
      }

      var audioBtn = t.closest(".audio-btn");
      if (audioBtn) {
        toggleAudio(audioBtn, audioBtn.dataset.audio);
        return;
      }

      var markBtn = t.closest(".mark-btn");
      if (markBtn) {
        var card = t.closest(".card");
        var id = card.dataset.id;
        if (done[id]) delete done[id]; else done[id] = true;
        saveDone();
        rerender();
        return;
      }

      if (t.closest(".card-head")) {
        var c2 = t.closest(".card");
        c2.classList.toggle("open");
      }
    });
  });

  rerender();
})();

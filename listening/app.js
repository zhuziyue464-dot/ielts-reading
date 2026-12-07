/* 雅思听力冲刺 —— 学习 / 测试双模式 + 自动判分 */
(function () {
  "use strict";

  var DONE_KEY = "ielts_listening_done_v2";
  var SHOW_KEY = "ielts_listening_showall_v2";
  var MODE_KEY = "ielts_listening_mode_v2";

  var done = {};
  try { done = JSON.parse(localStorage.getItem(DONE_KEY)) || {}; } catch (e) { done = {}; }
  var showAll = localStorage.getItem(SHOW_KEY) === "1";
  var mode = localStorage.getItem(MODE_KEY) || "learn";

  var currentTab = "p1";
  var currentAudio = null;
  var currentAudioBtn = null;

  /* 记录索引 */
  var RECORDS = {};
  [].concat(window.P1_DATA, window.P4_DATA, window.MAP_DATA).forEach(function (r) {
    RECORDS[r.id] = r;
  });

  function saveDone() { localStorage.setItem(DONE_KEY, JSON.stringify(done)); }

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function norm(s) {
    return String(s == null ? "" : s).trim().toLowerCase().replace(/\s+/g, " ");
  }

  var INPUT_RE = /<input\b[^>]*placeholder="(\d+)"[^>]*>/g;

  /* ---------------- 音频 ---------------- */
  function stopAudio() {
    if (currentAudio) { currentAudio.pause(); currentAudio = null; }
    if (currentAudioBtn) {
      currentAudioBtn.classList.remove("playing");
      currentAudioBtn.textContent = "▶ 播放音频";
      currentAudioBtn = null;
    }
  }

  function toggleAudio(btn, url) {
    if (currentAudioBtn === btn && currentAudio) { stopAudio(); return; }
    stopAudio();
    var a = new Audio(url);
    currentAudio = a; currentAudioBtn = btn;
    btn.classList.add("playing"); btn.textContent = "⏸ 暂停";
    a.play().catch(function () {
      btn.classList.remove("playing"); btn.textContent = "▶ 播放音频";
    });
    a.addEventListener("ended", function () {
      btn.classList.remove("playing"); btn.textContent = "▶ 播放音频";
      currentAudio = null; currentAudioBtn = null;
    });
  }

  /* ---------------- Part1 / Part4 单个 group ---------------- */
  function blankGroupHtml(g) {
    var html = g.contentHtml;
    if (mode === "learn") {
      html = html.replace(INPUT_RE, function (m, n) {
        return '<span class="ans-badge">' + esc(g.answers[n]) + "</span>";
      });
    } else {
      html = html.replace(INPUT_RE, function (m, n) {
        return '<input class="blank-input" data-q="' + n + '" autocomplete="off" ' +
          'autocapitalize="off" spellcheck="false" type="text">';
      });
    }
    return '<div class="group blank-group">' + html + "</div>";
  }

  function choiceQuestionHtml(q) {
    var opts = q.options.map(function (o) {
      return '<button type="button" class="opt" data-letter="' + esc(o.letter) + '">' +
        "<b>" + esc(o.letter) + "</b> " + esc(o.text) + "</button>";
    }).join("");
    return (
      '<div class="q-block" data-q="' + esc(q.q) + '">' +
        '<p class="q-stem"><span class="qnum">' + esc(q.q) + "</span> " + esc(q.question) + "</p>" +
        '<div class="opts">' + opts + "</div>" +
        '<div class="feedback"></div>' +
      "</div>"
    );
  }

  function choiceGroupHtml(g) {
    if (mode === "learn") {
      return '<div class="group choice-group learn-choice">' +
        g.questions.map(function (q) {
          var correct = g.answers[q.q];
          var opts = q.options.map(function (o) {
            var cls = "opt" + (o.letter === correct ? " correct" : "");
            return '<div class="' + cls + '"><b>' + esc(o.letter) + "</b> " + esc(o.text) + "</div>";
          }).join("");
          return (
            '<div class="q-block" data-q="' + esc(q.q) + '">' +
              '<p class="q-stem"><span class="qnum">' + esc(q.q) + "</span> " + esc(q.question) + "</p>" +
              '<div class="opts">' + opts + "</div>" +
            "</div>"
          );
        }).join("") + "</div>";
    }
    return '<div class="group choice-group">' +
      g.questions.map(choiceQuestionHtml).join("") + "</div>";
  }

  /* ---------------- Part1 / Part4 卡片 ---------------- */
  function fillCard(rec) {
    var groups = rec.groups.map(function (g) {
      return g.contentHtml ? blankGroupHtml(g) : choiceGroupHtml(g);
    }).join("");

    var gradeBar = mode === "test" ?
      '<div class="grade-bar">' +
        '<span class="score">待提交</span>' +
        '<button class="submit-grade" type="button">提交判分</button>' +
        '<button class="reset-grade" type="button">重做</button>' +
      "</div>" : "";

    return (
      '<div class="card open ' + mode + '-card' + (done[rec.id] ? " done" : "") + '" data-id="' + esc(rec.id) + '">' +
        cardHead(rec) +
        '<div class="card-tools">' +
          '<button class="audio-btn" type="button" data-audio="' + esc(rec.audio) + '">▶ 播放音频</button>' +
          markBtn(rec) +
        "</div>" +
        '<div class="card-body ' + mode + '-body">' + groups + "</div>" +
        gradeBar +
      "</div>"
    );
  }

  function cardHead(rec) {
    return (
      '<button class="card-head" type="button">' +
        '<div class="card-title">' +
          "<h3>" + esc(rec.title) + "</h3>" +
          '<span class="zh">' + esc(rec.titleZh) + "</span>" +
          (done[rec.id] ? '<span class="badge-done">已读</span>' : "") +
          '<span class="chev">▼</span>' +
        "</div>" +
        '<p class="scene">' + esc(rec.scene) + "</p>" +
      "</button>"
    );
  }

  function markBtn(rec) {
    return '<button class="mark-btn' + (done[rec.id] ? " marked" : "") + '" type="button">' +
      (done[rec.id] ? "✓ 已读" : "标记已读") + "</button>";
  }

  /* ---------------- 方位词库 ---------------- */
  function directionLib() {
    var groups = Object.keys(window.DIRECTION).map(function (key) {
      var isSteps = key === "记忆四步法";
      var lis = window.DIRECTION[key].map(function (line, i) {
        return "<li" + (isSteps ? ' data-n="' + (i + 1) + '"' : "") + ">" + esc(line) + "</li>";
      }).join("");
      return '<div class="dir-group' + (isSteps ? " dir-steps" : "") + '">' +
        "<h4>" + esc(key) + "</h4><ul>" + lis + "</ul></div>";
    }).join("");

    return (
      '<div class="dir-lib open">' +
        '<button class="dir-head" type="button"><span>🧭 地图题万能方位词库（先背这个）</span>' +
          '<span class="chev">▼</span></button>' +
        '<div class="dir-content">' + groups + "</div>" +
      "</div>"
    );
  }

  /* ---------------- 地图卡片 ---------------- */
  function mapCard(rec) {
    var maps = rec.maps.map(function (m) {
      var stage = '<div class="map-stage"><img src="' + esc(m.image) + '" alt="map" loading="lazy">';

      if (mode === "learn") {
        m.items.forEach(function (it) {
          var xy = m.labels[it.letter];
          if (!xy) return;
          stage += '<span class="map-pin" style="left:' + (xy[0] / 10) + "%;top:" + (xy[1] / 10) + '%">' +
            '<span class="pin-letter">' + esc(it.letter) + "</span>" +
            '<span class="pin-place">' + esc(it.place) + "</span></span>";
        });
      }
      stage += "</div>";
      stage += '<p class="map-range">' + esc(m.range) + "</p>";

      if (mode === "learn") {
        stage += '<div class="map-detail">' + m.items.map(function (it) {
          return (
            '<div class="map-item">' +
              '<div class="place"><span class="letter-badge">' + esc(it.letter) + "</span>" +
                "<span>" + esc(it.place) + "</span></div>" +
              '<p class="loc">' + esc(it.loc) + "</p>" +
              '<p class="sent">' + esc(it.sent) + "</p>" +
            "</div>"
          );
        }).join("") + "</div>";
      } else {
        stage += '<div class="map-answer">' + m.items.map(function (it) {
          return (
            '<div class="letter-row" data-q="' + esc(it.q) + '">' +
              '<span class="qnum">' + esc(it.q) + "</span>" +
              '<span class="place-name">' + esc(it.place) + "</span>" +
              '<input class="letter-input" maxlength="1" autocomplete="off" data-q="' +
                esc(it.q) + '" type="text">' +
              '<span class="feedback"></span>' +
            "</div>"
          );
        }).join("") + "</div>";
      }
      return stage;
    }).join("");

    var gradeBar = mode === "test" ?
      '<div class="grade-bar"><span class="score">待提交</span>' +
        '<button class="submit-grade" type="button">提交判分</button>' +
        '<button class="reset-grade" type="button">重做</button></div>' : "";

    return (
      '<div class="card open ' + mode + '-card' + (done[rec.id] ? " done" : "") + '" data-id="' + esc(rec.id) + '">' +
        cardHead(rec) +
        '<div class="card-tools">' +
          '<button class="audio-btn" type="button" data-audio="' + esc(rec.audio) + '">▶ 播放音频</button>' +
          markBtn(rec) +
        "</div>" +
        '<div class="card-body ' + mode + '-body">' + maps + "</div>" +
        gradeBar +
      "</div>"
    );
  }

  /* ---------------- 判分 ---------------- */
  function answerMap(rec) {
    var am = {};
    if (rec.maps) {
      rec.maps.forEach(function (m) {
        m.items.forEach(function (it) { am[it.q] = it.letter; });
      });
    }
    if (rec.groups) {
      rec.groups.forEach(function (g) {
        Object.keys(g.answers).forEach(function (k) { am[k] = g.answers[k]; });
      });
    }
    return am;
  }

  function isLetterAnswer(rec, q) {
    if (rec.maps) return true;
    var found = false;
    rec.groups.forEach(function (g) {
      if (g.type !== "fill-in-the-blank" && g.answers[q] != null) found = true;
    });
    return found;
  }

  function grade(card) {
    var rec = RECORDS[card.dataset.id];
    var am = answerMap(rec);
    var total = Object.keys(am).length;
    var correct = 0;

    /* 填空输入框 */
    card.querySelectorAll(".blank-input").forEach(function (inp) {
      var q = inp.dataset.q;
      inp.classList.remove("right", "wrong");
      var old = inp.parentNode.querySelector(".inline-fb");
      if (old) old.parentNode.removeChild(old);
      var ok = norm(inp.value) === norm(am[q]);
      inp.classList.add(ok ? "right" : "wrong");
      if (ok) { correct++; }
      var fb = document.createElement("span");
      fb.className = "inline-fb " + (ok ? "ok" : "no");
      fb.textContent = ok ? "✓" : "✗ 答案：" + am[q];
      inp.parentNode.appendChild(fb);
    });

    /* 选择题（点击选项） */
    card.querySelectorAll(".q-block").forEach(function (blk) {
      var q = blk.dataset.q;
      var sel = blk.querySelector(".opt.selected");
      var user = sel ? sel.dataset.letter : "";
      blk.classList.remove("right", "wrong");
      var fbel = blk.querySelector(".feedback");
      fbel.innerHTML = "";
      var ok = user.toUpperCase() === String(am[q]).toUpperCase();
      blk.classList.add(ok ? "right" : "wrong");
      if (ok) { correct++; }
      fbel.innerHTML = ok ? '<span class="ok">✓ 正确</span>' :
        '<span class="no">✗ 正确答案：' + esc(am[q]) + "</span>";
    });

    /* 地图字母输入框 */
    card.querySelectorAll(".letter-input").forEach(function (inp) {
      var q = inp.dataset.q;
      inp.classList.remove("right", "wrong");
      var fbel = inp.parentNode.querySelector(".feedback");
      fbel.innerHTML = "";
      var ok = norm(inp.value) === norm(am[q]);
      inp.classList.add(ok ? "right" : "wrong");
      if (ok) { correct++; }
      fbel.innerHTML = ok ? '<span class="ok">✓</span>' :
        '<span class="no">✗ ' + esc(am[q]) + "</span>";
    });

    var score = card.querySelector(".score");
    if (score) {
      score.textContent = "得分 " + correct + " / " + total;
      score.classList.toggle("full", correct === total);
    }
  }

  /* ---------------- 进度 ---------------- */
  var allIds = Object.keys(RECORDS);
  function updateProgress() {
    var n = allIds.filter(function (id) { return done[id]; }).length;
    var pct = Math.round((n / allIds.length) * 100);
    document.getElementById("progressBar").style.width = pct + "%";
    document.getElementById("progressDone").textContent = n + " / " + allIds.length + " 篇";
    document.getElementById("progressPct").textContent = pct + "%";
  }

  /* ---------------- 过滤与渲染 ---------------- */
  function visible(list) {
    var kw = (document.getElementById("searchInput").value || "").trim().toLowerCase();
    return list.filter(function (x) {
      var passRead = showAll || !done[x.id];
      var hay = (x.title + " " + (x.titleZh || "") + " " + (x.scene || "")).toLowerCase();
      return passRead && (!kw || hay.indexOf(kw) !== -1);
    });
  }

  function rerender() {
    var c = document.getElementById("panel-" + currentTab);
    var html = "";
    if (currentTab === "p1") {
      html = visible(window.P1_DATA).map(fillCard).join("");
    } else if (currentTab === "p4") {
      html = visible(window.P4_DATA).map(fillCard).join("");
    } else {
      var list = visible(window.MAP_DATA);
      html = directionLib() + list.map(mapCard).join("");
    }
    c.innerHTML = html || '<div class="empty-note">没有匹配的内容</div>';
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

  document.querySelectorAll(".mode-btn").forEach(function (b) {
    b.classList.toggle("active", b.dataset.mode === mode);
    b.addEventListener("click", function () {
      mode = b.dataset.mode;
      localStorage.setItem(MODE_KEY, mode);
      document.querySelectorAll(".mode-btn").forEach(function (x) {
        x.classList.toggle("active", x.dataset.mode === mode);
      });
      stopAudio();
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

  document.querySelectorAll(".panel").forEach(function (panel) {
    panel.addEventListener("click", function (e) {
      var t = e.target;

      /* 测试模式选择题选项 */
      var opt = t.closest(".opt");
      if (opt && opt.closest(".choice-group") && !opt.closest(".learn-choice")) {
        var blk = opt.closest(".q-block");
        blk.querySelectorAll(".opt").forEach(function (o) { o.classList.remove("selected"); });
        opt.classList.add("selected");
        return;
      }

      if (t.closest(".dir-head")) {
        var lib = t.closest(".dir-lib");
        if (lib) lib.classList.toggle("open");
        return;
      }

      var audioBtn = t.closest(".audio-btn");
      if (audioBtn) { toggleAudio(audioBtn, audioBtn.dataset.audio); return; }

      var mark = t.closest(".mark-btn");
      if (mark) {
        var id = mark.closest(".card").dataset.id;
        if (done[id]) delete done[id]; else done[id] = true;
        saveDone(); rerender(); return;
      }

      var submit = t.closest(".submit-grade");
      if (submit) { grade(submit.closest(".card")); return; }

      var reset = t.closest(".reset-grade");
      if (reset) { rerender(); return; }

      if (t.closest(".card-head")) {
        t.closest(".card").classList.toggle("open");
      }
    });
  });

  rerender();
})();

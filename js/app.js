/* Giardino delle Abitudini — logica dell'app (dati solo in localStorage) */
(function () {
  'use strict';

  var STORAGE_KEY = 'giardino-abitudini-v1';
  var MAX_LEAVES_DRAWN = 11;

  var COLORS = {
    rosa:    { petal: '#f06a97', fruit: '#e2504c', label: 'Rosa' },
    giallo:  { petal: '#f7c744', fruit: '#f2a51f', label: 'Giallo' },
    viola:   { petal: '#9a7fe0', fruit: '#8a63d2', label: 'Viola' },
    rosso:   { petal: '#ec5b57', fruit: '#d93b37', label: 'Rosso' },
    arancio: { petal: '#f5964a', fruit: '#f08a3c', label: 'Arancio' },
    azzurro: { petal: '#63b3e6', fruit: '#4a8fd0', label: 'Azzurro' }
  };

  /* Soglie di crescita: ogni giorno fatto aggiunge una foglia. */
  var STAGES = [
    { key: 'seme',      name: 'Seme',      min: 0,  target: 1 },
    { key: 'germoglio', name: 'Germoglio', min: 1,  target: 3 },
    { key: 'foglie',    name: 'Foglie',    min: 3,  target: 7 },
    { key: 'fiore',     name: 'Fiore',     min: 7,  target: 14 },
    { key: 'frutto',    name: 'Frutto',    min: 14, target: null }
  ];

  var MONTHS = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno',
    'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
  var WEEKDAYS_SHORT = ['L', 'M', 'M', 'G', 'V', 'S', 'D'];
  var WEEKDAYS_LONG = ['lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato', 'domenica'];

  var ICON_CHECK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var ICON_TRASH = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  /* ---------- Date helpers (sempre ora locale) ---------- */

  function dateKey(d) {
    var y = d.getFullYear();
    var m = String(d.getMonth() + 1).padStart(2, '0');
    var day = String(d.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + day;
  }

  function addDays(d, n) {
    var x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    x.setDate(x.getDate() + n);
    return x;
  }

  function todayDate() {
    var n = new Date();
    return new Date(n.getFullYear(), n.getMonth(), n.getDate());
  }

  function monthKey(y, m, d) {
    return dateKey(new Date(y, m, d));
  }

  /* ---------- Stato e salvataggio ---------- */

  function defaultState() {
    return { version: 1, habits: [] };
  }

  function loadState() {
    try {
      var raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultState();
      var data = JSON.parse(raw);
      if (!data || !Array.isArray(data.habits)) return defaultState();
      data.habits = data.habits.filter(function (h) {
        return h && typeof h.id === 'string' && typeof h.name === 'string';
      }).map(function (h) {
        var done = Array.isArray(h.done) ? h.done.filter(function (k) {
          return typeof k === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(k);
        }) : [];
        return {
          id: h.id,
          name: String(h.name).slice(0, 40),
          color: COLORS[h.color] ? h.color : 'rosa',
          createdAt: typeof h.createdAt === 'string' ? h.createdAt : dateKey(todayDate()),
          done: Array.from(new Set(done)).sort()
        };
      });
      return data;
    } catch (e) {
      return defaultState();
    }
  }

  var state = loadState();

  function saveState() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      showToast('Non riesco a salvare i dati su questo dispositivo.');
    }
  }

  /* ---------- Utilità ---------- */

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function hashString(str) {
    var h = 5381;
    for (var i = 0; i < str.length; i++) {
      h = ((h << 5) + h + str.charCodeAt(i)) | 0;
    }
    return Math.abs(h) || 7;
  }

  function stageIndexFor(total) {
    var idx = 0;
    for (var i = 0; i < STAGES.length; i++) {
      if (total >= STAGES[i].min) idx = i;
    }
    return idx;
  }

  function currentStreak(done) {
    var set = {};
    done.forEach(function (k) { set[k] = true; });
    var d = todayDate();
    if (!set[dateKey(d)]) d = addDays(d, -1);
    var streak = 0;
    while (set[dateKey(d)]) {
      streak++;
      d = addDays(d, -1);
    }
    return streak;
  }

  function bestStreak(done) {
    var set = {};
    done.forEach(function (k) { set[k] = true; });
    var best = 0;
    var cur = 0;
    var prev = null;
    done.slice().sort().forEach(function (k) {
      var parts = k.split('-').map(Number);
      var d = new Date(parts[0], parts[1] - 1, parts[2]);
      if (prev && dateKey(addDays(prev, 1)) === k) cur++;
      else cur = 1;
      if (cur > best) best = cur;
      prev = d;
    });
    return best;
  }

  function daysInMonth(y, m) {
    return new Date(y, m + 1, 0).getDate();
  }

  /* ---------- Disegno SVG della pianta ---------- */

  function plantSVG(habit) {
    var total = habit.done.length;
    var stageIdx = stageIndexFor(total);
    var nLeaves = Math.min(total, MAX_LEAVES_DRAWN);
    var pal = COLORS[habit.color] || COLORS.rosa;
    var seed = hashString(habit.id || habit.name);
    var rnd = function (i) {
      var x = Math.sin(seed * 0.017 + i * 12.9898) * 43758.5453;
      return x - Math.floor(x);
    };
    var lean = Math.round((rnd(1) - 0.5) * 12);
    var baseY = 167;
    var topY = nLeaves === 0 ? baseY : 164 - (26 + nLeaves * 8);
    var midY = (baseY + topY) / 2;
    var p = [];

    /* ombra e vaso */
    p.push('<ellipse cx="100" cy="213" rx="48" ry="5" fill="rgba(29,74,45,.10)"/>');
    p.push('<path d="M62 177 H138 L130 207 Q100 214 70 207 Z" fill="#c9714b"/>');
    p.push('<path d="M128 180 L138 177 L130 207 Q120 210 111 210 Z" fill="rgba(90,40,20,.18)"/>');
    p.push('<rect x="55" y="164" width="90" height="16" rx="6" fill="#d9825a"/>');
    p.push('<ellipse cx="100" cy="166" rx="39" ry="6" fill="#6b4a33"/>');

    if (nLeaves === 0) {
      /* stadio Seme */
      p.push('<ellipse cx="100" cy="161" rx="6.5" ry="8.5" fill="#9a6a3a" transform="rotate(-18 100 161)"/>');
      p.push('<path d="M96 158 Q100 155 104 158" stroke="#c79a63" stroke-width="2" fill="none" stroke-linecap="round"/>');
    } else {
      /* fusto */
      p.push('<path d="M100 ' + baseY + ' Q ' + (100 + lean) + ' ' + midY.toFixed(1) + ' ' + (100 + lean) + ' ' + topY.toFixed(1) +
        '" stroke="#3f8f47" stroke-width="5" fill="none" stroke-linecap="round"/>');

      /* foglie: una per ogni giorno fatto (fino a 11 disegnate) */
      for (var i = 0; i < nLeaves; i++) {
        var t = (i + 1) / (nLeaves + 1);
        var x = 100 + (2 * t - t * t) * lean;
        var y = (1 - t) * (1 - t) * baseY + 2 * t * (1 - t) * midY + t * t * topY;
        var right = i % 2 === 0;
        var angle = right ? -30 + (rnd(i + 10) - 0.5) * 16 : 210 + (rnd(i + 10) - 0.5) * 16;
        var scale = 0.9 - 0.3 * t + rnd(i + 30) * 0.06;
        var green = i % 2 === 0 ? '#3f9d4f' : '#57b45f';
        p.push('<g transform="translate(' + x.toFixed(1) + ' ' + y.toFixed(1) + ') rotate(' + angle.toFixed(1) + ') scale(' + scale.toFixed(2) + ')">' +
          '<path d="M0 0 C 10 -15 30 -18 46 -3 C 32 10 12 10 0 0 Z" fill="' + green + '"/>' +
          '<path d="M5 -1 Q 24 -8 40 -4" stroke="rgba(255,255,255,.45)" stroke-width="2" fill="none" stroke-linecap="round"/>' +
          '</g>');
      }

      /* fiore (da 7 giorni in su) */
      if (stageIdx >= 3) {
        var fx = 100 + lean;
        var petals = '';
        for (var k = 0; k < 6; k++) {
          petals += '<ellipse cx="0" cy="-15" rx="9.5" ry="15" fill="' + pal.petal + '" transform="rotate(' + (k * 60) + ')"/>';
        }
        p.push('<g transform="translate(' + fx + ' ' + topY + ')">' + petals +
          '<circle r="8" fill="#ffd23f"/><circle r="4" fill="#eeb021"/></g>');
      }

      /* frutti (da 14 giorni in su) */
      if (stageIdx >= 4) {
        var fruits = [
          { x: 100 + lean - 21, y: topY + 32, r: 11 },
          { x: 100 + lean + 19, y: topY + 50, r: 9.5 }
        ];
        fruits.forEach(function (f) {
          p.push('<g transform="translate(' + f.x + ' ' + f.y.toFixed(1) + ')">' +
            '<circle r="' + f.r + '" fill="' + pal.fruit + '"/>' +
            '<path d="M0 ' + (-f.r) + ' Q 2 -' + (f.r + 5) + ' 6 -' + (f.r + 7) + '" stroke="#5a3a1e" stroke-width="2.5" fill="none" stroke-linecap="round"/>' +
            '<ellipse cx="-4" cy="-4" rx="3.2" ry="2" fill="rgba(255,255,255,.55)" transform="rotate(-30 -4 -4)"/>' +
            '</g>');
        });
      }
    }

    var label = 'Pianta di ' + habit.name + ': stadio ' + STAGES[stageIdx].name + ', ' + total + (total === 1 ? ' giorno fatto' : ' giorni fatti');
    return '<svg viewBox="0 0 200 220" role="img" aria-label="' + esc(label) + '">' + p.join('') + '</svg>';
  }

  /* ---------- Rendering ---------- */

  var el = {
    form: document.getElementById('habit-form'),
    nameInput: document.getElementById('habit-name'),
    formError: document.getElementById('form-error'),
    garden: document.getElementById('giardino'),
    empty: document.getElementById('empty-state'),
    todayLabel: document.getElementById('today-label'),
    statPlants: document.getElementById('stat-plants'),
    statMonth: document.getElementById('stat-month'),
    statBest: document.getElementById('stat-best'),
    calendar: document.getElementById('calendar'),
    monthLabel: document.getElementById('month-label'),
    monthPrev: document.getElementById('month-prev'),
    monthNext: document.getElementById('month-next'),
    monthFacts: document.getElementById('month-facts'),
    habitMonthList: document.getElementById('habit-month-list'),
    toast: document.getElementById('toast')
  };

  var today = todayDate();
  var todayK = dateKey(today);
  var reportMonth = new Date(today.getFullYear(), today.getMonth(), 1);
  var toastTimer = null;

  function showToast(msg) {
    var t = el.toast;
    t.textContent = msg;
    t.hidden = false;
    /* riavvia l'animazione */
    t.style.animation = 'none';
    void t.offsetWidth;
    t.style.animation = '';
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.hidden = true; }, 3200);
  }

  function renderTodayLabel() {
    el.todayLabel.textContent = 'Oggi è ' + WEEKDAYS_LONG[(today.getDay() + 6) % 7] + ' ' +
      today.getDate() + ' ' + MONTHS[today.getMonth()] + ' ' + today.getFullYear() + '.';
  }

  function renderSummary() {
    var monthPrefix = todayK.slice(0, 7);
    var monthCount = 0;
    var best = 0;
    state.habits.forEach(function (h) {
      h.done.forEach(function (k) { if (k.indexOf(monthPrefix) === 0) monthCount++; });
      best = Math.max(best, bestStreak(h.done));
    });
    el.statPlants.textContent = String(state.habits.length);
    el.statMonth.textContent = String(monthCount);
    el.statBest.textContent = String(best);
  }

  function progressInfo(total, stageIdx) {
    var stage = STAGES[stageIdx];
    if (stage.target === null) {
      return { pct: 100, text: 'Hai raccolto il frutto! Continua a coltivare.' };
    }
    var next = STAGES[stageIdx + 1];
    var left = stage.target - total;
    var pct = Math.round(((total - stage.min) / (stage.target - stage.min)) * 100);
    return {
      pct: Math.max(0, Math.min(100, pct)),
      text: 'Ancora ' + left + (left === 1 ? ' giorno' : ' giorni') + ' per lo stadio ' + next.name + '.'
    };
  }

  function renderGarden() {
    el.empty.hidden = state.habits.length > 0;
    el.garden.innerHTML = state.habits.map(function (h) {
      var total = h.done.length;
      var stageIdx = stageIndexFor(total);
      var stage = STAGES[stageIdx];
      var streak = currentStreak(h.done);
      var best = bestStreak(h.done);
      var doneToday = h.done.indexOf(todayK) !== -1;
      var prog = progressInfo(total, stageIdx);
      var nameEsc = esc(h.name);

      return '<article class="plant-card" data-id="' + esc(h.id) + '">' +
        '<div class="plant-stage">' +
          '<span class="stage-badge">' + stage.name + '</span>' +
          '<div class="plant-art">' + plantSVG(h) + '</div>' +
        '</div>' +
        '<div class="plant-body">' +
          '<div class="plant-title-row">' +
            '<h3 class="plant-name">' + nameEsc + '</h3>' +
            '<button type="button" class="btn-remove" data-action="remove" aria-label="Rimuovi ' + nameEsc + '">' + ICON_TRASH + '</button>' +
          '</div>' +
          '<div class="plant-stats">' +
            '<span class="chip">Giorni fatti: <strong>' + total + '</strong></span>' +
            '<span class="chip' + (streak > 0 ? ' streak-active' : '') + '">Serie: <strong>' + streak + '</strong> ' + (streak === 1 ? 'giorno' : 'giorni') + '</span>' +
            '<span class="chip">Record: <strong>' + best + '</strong></span>' +
          '</div>' +
          '<div class="progress-wrap' + (stage.target === null ? ' is-complete' : '') + '">' +
            '<span class="progress-text">' + prog.text + '</span>' +
            '<div class="progress-bar" role="progressbar" aria-label="Crescita verso lo stadio successivo" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + prog.pct + '">' +
              '<div class="progress-fill" style="width:' + prog.pct + '%"></div>' +
            '</div>' +
          '</div>' +
          '<button type="button" class="btn-today" data-action="toggle" aria-pressed="' + (doneToday ? 'true' : 'false') + '">' +
            (doneToday ? ICON_CHECK + '<span>Fatto oggi</span>' : '<span>Segna oggi come fatto</span>') +
          '</button>' +
        '</div>' +
      '</article>';
    }).join('');
  }

  function bestStreakInMonth(done, y, m) {
    var set = {};
    done.forEach(function (k) { set[k] = true; });
    var days = daysInMonth(y, m);
    var best = 0, cur = 0;
    for (var d = 1; d <= days; d++) {
      if (set[monthKey(y, m, d)]) {
        cur++;
        if (cur > best) best = cur;
      } else {
        cur = 0;
      }
    }
    return best;
  }

  function renderReport() {
    var y = reportMonth.getFullYear();
    var m = reportMonth.getMonth();
    var days = daysInMonth(y, m);
    var isCurrentMonth = (y === today.getFullYear() && m === today.getMonth());
    var isFutureMonth = reportMonth > new Date(today.getFullYear(), today.getMonth(), 1);
    var offset = (new Date(y, m, 1).getDay() + 6) % 7; /* lunedì = 0 */
    var habitCount = state.habits.length;
    var monthPrefix = y + '-' + String(m + 1).padStart(2, '0');

    el.monthLabel.textContent = MONTHS[m] + ' ' + y;
    el.monthNext.disabled = isFutureMonth || isCurrentMonth;

    /* conteggio per giorno */
    var counts = {};
    var totalMarks = 0;
    state.habits.forEach(function (h) {
      h.done.forEach(function (k) {
        if (k.indexOf(monthPrefix) === 0) {
          counts[k] = (counts[k] || 0) + 1;
          totalMarks++;
        }
      });
    });

    var html = WEEKDAYS_SHORT.map(function (w, i) {
      return '<div class="cal-day-name" role="columnheader" aria-label="' + WEEKDAYS_LONG[i] + '">' + w + '</div>';
    }).join('');

    for (var b = 0; b < offset; b++) {
      html += '<div class="cal-cell blank" aria-hidden="true"></div>';
    }

    var elapsed = 0, activeDays = 0, perfectDays = 0;
    for (var d = 1; d <= days; d++) {
      var k = monthKey(y, m, d);
      var isFuture = k > todayK;
      var c = counts[k] || 0;
      var classes = ['cal-cell'];
      var aria = d + ' ' + MONTHS[m] + ': ' + c + (habitCount > 0 ? ' di ' + habitCount : '') + (c === 1 ? ' abitudine fatta' : ' abitudini fatte');
      if (isFuture) {
        classes.push('future');
      } else {
        elapsed++;
        if (habitCount > 0) {
          var ratio = c / habitCount;
          if (ratio >= 1) { perfectDays++; classes.push('lv4'); }
          else if (ratio > 0.5) classes.push('lv3');
          else if (ratio > 0.25) classes.push('lv2');
          else if (ratio > 0) classes.push('lv1');
        }
        if (c > 0) activeDays++;
      }
      if (k === todayK) classes.push('today');
      html += '<div class="' + classes.join(' ') + '" role="gridcell" aria-label="' + esc(aria) + '"' + (k === todayK ? ' aria-current="date"' : '') + '>' +
        '<span>' + d + '</span>' +
        (c > 0 ? '<span class="cal-count" aria-hidden="true">' + c + '</span>' : '') +
        '</div>';
    }
    el.calendar.innerHTML = html;

    /* fatti del mese */
    var bestInMonth = 0;
    state.habits.forEach(function (h) { bestInMonth = Math.max(bestInMonth, bestStreakInMonth(h.done, y, m)); });

    el.monthFacts.innerHTML =
      '<div class="fact"><span class="fact-value">' + activeDays + ' / ' + elapsed + '</span><span class="fact-label">Giorni attivi (su giorni trascorsi)</span></div>' +
      '<div class="fact"><span class="fact-value">' + perfectDays + '</span><span class="fact-label">Giorni completi (tutte le piante)</span></div>' +
      '<div class="fact"><span class="fact-value">' + totalMarks + '</span><span class="fact-label">Attività segnate nel mese</span></div>' +
      '<div class="fact"><span class="fact-value">' + bestInMonth + '</span><span class="fact-label">Serie più lunga nel mese</span></div>';

    /* riga per ogni abitudine */
    if (state.habits.length === 0) {
      el.habitMonthList.innerHTML = '<li class="report-empty">Pianta un\'abitudine per vedere qui il suo resoconto.</li>';
      return;
    }

    el.habitMonthList.innerHTML = state.habits.map(function (h) {
      var set = {};
      var count = 0;
      h.done.forEach(function (k) {
        if (k.indexOf(monthPrefix) === 0) { set[k] = true; count++; }
      });
      var dots = '';
      for (var day = 1; day <= days; day++) {
        var dk = monthKey(y, m, day);
        var cls = 'day-dot';
        if (set[dk]) cls += ' on';
        if (dk > todayK) cls += ' future';
        if (dk === todayK) cls += ' today';
        dots += '<span class="' + cls + '" title="' + day + ' ' + MONTHS[m] + (set[dk] ? ': fatto' : ': non fatto') + '"></span>';
      }
      var pal = COLORS[h.color] || COLORS.rosa;
      return '<li class="habit-month-row">' +
        '<div class="habit-month-top">' +
          '<span class="habit-month-name"><span class="habit-dot-color" style="background:' + pal.petal + '"></span>' + esc(h.name) + '</span>' +
          '<span class="habit-month-count">' + count + ' / ' + days + ' giorni</span>' +
        '</div>' +
        '<div class="day-strip" style="--days:' + days + '" aria-hidden="true">' + dots + '</div>' +
      '</li>';
    }).join('');
  }

  function renderAll() {
    renderSummary();
    renderGarden();
    renderReport();
  }

  /* ---------- Azioni ---------- */

  function newId() {
    return 'h' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  function handleSubmit(ev) {
    ev.preventDefault();
    var name = el.nameInput.value.trim().replace(/\s+/g, ' ');
    if (!name) {
      el.formError.textContent = 'Scrivi un nome per l\'abitudine.';
      el.formError.hidden = false;
      el.nameInput.focus();
      return;
    }
    if (name.length > 40) name = name.slice(0, 40);

    var checked = el.form.querySelector('input[name="color"]:checked');
    var color = checked && COLORS[checked.value] ? checked.value : 'rosa';

    state.habits.push({
      id: newId(),
      name: name,
      color: color,
      createdAt: todayK,
      done: []
    });
    saveState();
    el.formError.hidden = true;
    el.form.reset();
    el.nameInput.focus();
    renderAll();
    showToast('Hai piantato «' + name + '». Segna oggi per far spuntare il germoglio!');
  }

  function toggleToday(id) {
    var habit = null;
    for (var i = 0; i < state.habits.length; i++) {
      if (state.habits[i].id === id) { habit = state.habits[i]; break; }
    }
    if (!habit) return;

    var now = dateKey(todayDate());
    var idx = habit.done.indexOf(now);
    if (idx !== -1) {
      habit.done.splice(idx, 1);
      saveState();
      renderAll();
      showToast('Giorno di oggi rimosso da «' + habit.name + '».');
      return;
    }

    var before = habit.done.length;
    habit.done.push(now);
    habit.done.sort();
    saveState();
    var after = habit.done.length;
    var stageBefore = stageIndexFor(before);
    var stageAfter = stageIndexFor(after);
    renderAll();

    if (stageAfter > stageBefore) {
      showToast('«' + habit.name + '» è cresciuta! Nuovo stadio: ' + STAGES[stageAfter].name + '.');
    } else {
      var streak = currentStreak(habit.done);
      if (streak > 1) {
        showToast('Fatto! Serie di ' + streak + ' giorni per «' + habit.name + '».');
      } else {
        showToast('Fatto! Prima foglia per «' + habit.name + '».');
      }
    }
  }

  function removeHabit(id) {
    var habit = null;
    for (var i = 0; i < state.habits.length; i++) {
      if (state.habits[i].id === id) { habit = state.habits[i]; break; }
    }
    if (!habit) return;
    var ok = window.confirm('Vuoi rimuovere «' + habit.name + '»? I suoi giorni fatti saranno persi.');
    if (!ok) return;
    state.habits = state.habits.filter(function (h) { return h.id !== id; });
    saveState();
    renderAll();
    showToast('«' + habit.name + '» è stata rimossa dal giardino.');
  }

  function shiftMonth(delta) {
    var next = new Date(reportMonth.getFullYear(), reportMonth.getMonth() + delta, 1);
    var limit = new Date(today.getFullYear(), today.getMonth(), 1);
    if (next > limit) return;
    reportMonth = next;
    renderReport();
  }

  /* ---------- Eventi ---------- */

  el.form.addEventListener('submit', handleSubmit);
  el.nameInput.addEventListener('input', function () {
    if (!el.formError.hidden) el.formError.hidden = true;
  });

  el.garden.addEventListener('click', function (ev) {
    var btn = ev.target.closest ? ev.target.closest('[data-action]') : null;
    if (!btn) return;
    var card = btn.closest('.plant-card');
    if (!card) return;
    var id = card.getAttribute('data-id');
    var action = btn.getAttribute('data-action');
    if (action === 'toggle') toggleToday(id);
    else if (action === 'remove') removeHabit(id);
  });

  el.monthPrev.addEventListener('click', function () { shiftMonth(-1); });
  el.monthNext.addEventListener('click', function () { shiftMonth(1); });

  /* se il giorno cambia mentre l'app è aperta, aggiorna */
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden) {
      var now = todayDate();
      if (dateKey(now) !== todayK) {
        today = now;
        todayK = dateKey(now);
        reportMonth = new Date(now.getFullYear(), now.getMonth(), 1);
        renderTodayLabel();
        renderAll();
      }
    }
  });

  /* ---------- Avvio ---------- */

  renderTodayLabel();
  renderAll();
})();

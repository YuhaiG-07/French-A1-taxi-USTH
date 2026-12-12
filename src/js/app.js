/* =====================================================================
 * app.js — SPA Router + 5 màn hình: Dashboard, Bài học, Thi thử, Công cụ, Báo cáo
 * Dữ liệu học thuật nạp động từ ../data/*.json (không hard-code câu hỏi/từ vựng).
 * ===================================================================== */
(function () {
  'use strict';

  const { Store, Speech, Grader, Components: C, VisualVocab } = window;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const shuffle = a => { const r = a.slice(); for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; } return r; };
  const sum = a => a.reduce((x, y) => x + y, 0);
  const pct = (n, d) => (d ? Math.round(100 * n / d) : 0);
  const rand = a => a[Math.floor(Math.random() * a.length)];
  const LESSON_IDS = [0, 1, 2, 3, 4, 5, 6];
  const EXAM_IDS = ['mock_exam_01', 'mock_exam_02', 'mock_exam_03'];
  const speakBtns = C.speakBtns;

  const Data = { lessons: {}, exams: [], examMap: {}, exam: null, qIndex: new Map() };
  let actions = {};          // handler data-action của view hiện tại
  let keyHandler = null;     // handler phím của view hiện tại
  let cleanupFn = null;
  let timers = [];
  let drawerNext = null;
  let appEl = null;

  /* =====================================================================
   * 0. TIỆN ÍCH CHUNG
   * ===================================================================== */
  function toast(msg, type, ms) {
    const box = $('#toasts'); if (!box) return;
    const el = document.createElement('div');
    el.className = 'toast ' + (type || 'info'); el.textContent = msg; el.setAttribute('role', 'status');
    box.appendChild(el);
    setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 400); }, ms || 3500);
  }
  function refreshHeader() {
    const s = $('#hdr-streak'), x = $('#hdr-xp');
    if (s) s.textContent = Store.currentStreak();
    if (x) x.textContent = Store.profile().totalXP;
  }
  function announceBadges() {
    Store.checkBadges().forEach(b => toast(`${b.icon} Huy hiệu mới: ${b.name} — ${b.desc}`, 'success', 6000));
  }
  function masteryClass(m) { return m >= 80 ? 'good' : (m >= 50 ? 'mid' : 'low'); }
  function bar(p, cls) { return `<div class="bar ${cls || masteryClass(p)}" role="progressbar" aria-valuenow="${p}" aria-valuemin="0" aria-valuemax="100"><span style="width:${Math.max(0, Math.min(100, p))}%"></span></div>`; }
  function stripLessonPrefix(t) { return String(t || '').replace(/^Leçon \d+\s*:\s*/, ''); }
  function fmtDate(d) { return d ? d.split('-').reverse().join('/') : ''; }
  function fmtTime(sec) { sec = Math.max(0, Math.round(sec)); return String(Math.floor(sec / 60)).padStart(2, '0') + ':' + String(sec % 60).padStart(2, '0'); }
  /** Chuẩn bị chuỗi để đọc: bỏ IPA [..], mũi tên ngữ điệu, phần chú giải tiếng Việt sau " — ". */
  function speechOf(t) {
    return String(t || '').replace(/\s+[—–-]\s+[^.?!]*$/u, '').replace(/\[[^\]]*\]/g, ' ').replace(/\([↘↗]\)/g, ' ').replace(/[≠]/g, ', ').replace(/\s+/g, ' ').trim();
  }
  function gradeSpeech(s) { return String(s || '').replace(/_{2,}/g, ' … '); }

  function genderBadges(g) {
    const m = { m: ['M'], f: ['F'], pl: ['PL'], 'm.pl': ['M', 'PL'], 'f.pl': ['F', 'PL'], 'm/f': ['M', 'F'] }[g] || [];
    const cls = { M: 'g-m', F: 'g-f', PL: 'g-pl' };
    const title = { M: 'Masculin (giống đực)', F: 'Féminin (giống cái)', PL: 'Pluriel (số nhiều)' };
    return m.map(x => `<span class="gbadge ${cls[x]}" title="${title[x]}">${x}</span>`).join('');
  }

  /* ---------- Bottom Feedback Drawer ---------- */
  function showDrawer(o) {
    const d = $('#drawer');
    d.className = 'drawer show ' + o.status;
    d.innerHTML = `<div class="drawer-inner"><div class="drawer-main"><div class="drawer-title">${o.title}</div><div class="drawer-body">${o.html || ''}</div></div>` +
      `<button type="button" class="btn btn-lg drawer-btn" data-action="drawer-next" id="drawer-next">${esc(o.btn || 'Tiếp tục')}</button></div>`;
    drawerNext = o.onNext; document.body.classList.add('has-drawer');
    const b = $('#drawer-next'); if (b) b.focus({ preventScroll: true });
  }
  function hideDrawer() {
    const d = $('#drawer'); if (!d) return;
    d.className = 'drawer'; d.innerHTML = ''; drawerNext = null; document.body.classList.remove('has-drawer');
  }

  /* ---------- Sự kiện toàn cục (delegation) ---------- */
  document.addEventListener('click', e => {
    const sp = e.target.closest && e.target.closest('.speak');
    if (sp) {
      e.preventDefault();
      Speech.speak(sp.getAttribute('data-say'), parseFloat(sp.getAttribute('data-rate')) || 1);
      sp.classList.add('playing'); setTimeout(() => sp.classList.remove('playing'), 900);
      return;
    }
    const el = e.target.closest && e.target.closest('[data-action]');
    if (!el) return;
    const name = el.getAttribute('data-action');
    if (name === 'drawer-next') { const fn = drawerNext; hideDrawer(); if (fn) fn(); return; }
    const fn = actions[name];
    if (fn) fn(el, e);
  });
  document.addEventListener('keydown', e => { if (keyHandler) keyHandler(e); });
  document.addEventListener('input', e => { if (e.target && e.target.id === 'qw-input' && cur) QW.onInput(e.target); });

  /* =====================================================================
   * 1. DỮ LIỆU
   * ===================================================================== */
  const jsonCache = new Map();
  async function fetchJSON(url) {
    if (jsonCache.has(url)) return jsonCache.get(url);
    const res = await fetch(url, { cache: 'no-cache' });
    if (!res.ok) throw new Error(`HTTP ${res.status} khi tải ${url}`);
    const j = await res.json();
    jsonCache.set(url, j);
    return j;
  }
  async function loadData() {
    const [lessons, exams] = await Promise.all([
      Promise.all(LESSON_IDS.map(i => fetchJSON(`../data/lesson_${i}.json`))),
      Promise.all(EXAM_IDS.map(id => fetchJSON(`../data/${id}.json`)))
    ]);
    lessons.forEach(l => { Data.lessons[l.lesson_id] = l; });
    Data.exams = exams;
    Data.examMap = {};
    exams.forEach(ex => { Data.examMap[ex.exam_id] = ex; });
    Data.exam = exams[0] || null;
    Data.qIndex = new Map();
    lessons.forEach(l => l.exercises.forEach(q => Data.qIndex.set(q.id, q)));
    exams.forEach(ex => ex.sections.forEach(s => s.questions.forEach(q => {
      if (q.type !== 'short_writing' && q.type !== 'bio_writing') Data.qIndex.set(q.id, q);
    })));
  }
  function buildCatalog() {
    const cat = {};
    LESSON_IDS.forEach(i => {
      const l = Data.lessons[i];
      cat[i] = { exerciseIds: l.exercises.map(e => e.id), vocabIds: l.vocabulary.map(v => v.id) };
    });
    return cat;
  }
  function showServerHelp(reason) {
    const isFile = reason === 'file';
    appEl.innerHTML = `<section class="card help-card"><h2>${isFile ? 'Cần chạy bằng máy chủ HTTP cục bộ' : 'Không tải được dữ liệu học tập'}</h2>
      <p>${isFile ? 'Bạn đang mở trực tiếp bằng <code>file://</code>. Trình duyệt chặn đọc các file <code>data/*.json</code> theo cách này.' :
        'Ứng dụng cần đọc <code>data/lesson_0.json … lesson_6.json</code> và <code>data/mock_exam_01.json … mock_exam_03.json</code>.'}</p>
      ${isFile ? '' : `<p class="err-detail">Chi tiết lỗi: <code>${esc(reason && reason.message ? reason.message : reason)}</code></p>`}
      <h3>Cách mở đúng</h3>
      <ol><li>Mở terminal tại <b>thư mục gốc dự án</b> (thư mục chứa <code>src/</code> và <code>data/</code>).</li>
      <li>Chạy: <pre><code>python -m http.server 8000</code></pre> (hoặc <code>npx serve .</code>)</li>
      <li>Mở trình duyệt: <a href="http://localhost:8000/src/">http://localhost:8000/src/</a></li></ol>
      <p class="muted small">Lưu ý: phải chạy server ở thư mục gốc (không phải trong <code>src/</code>) để đường dẫn <code>../data/</code> hoạt động.</p></section>`;
  }

  /* =====================================================================
   * 2. ROUTER
   * ===================================================================== */
  function parseHash() {
    const h = (location.hash || '').replace(/^#\/?/, '') || 'dashboard';
    const parts = h.split('/');
    return { route: parts[0], args: parts.slice(1) };
  }
  function resetView() {
    if (cleanupFn) { try { cleanupFn(); } catch (e) { /* ignore */ } cleanupFn = null; }
    timers.forEach(clearInterval); timers = [];
    actions = {}; keyHandler = null; cur = null;
    hideDrawer(); Speech.stop();
  }
  function route() {
    resetView();
    const { route: r, args } = parseHash();
    $$('.nav-link').forEach(a => a.classList.toggle('active', a.getAttribute('data-route') === r));
    try {
      switch (r) {
        case 'dashboard': viewDashboard(); break;
        case 'lesson': viewLesson(parseInt(args[0], 10), args[1]); break;
        case 'visual-vocab': viewVisualVocab(args[0]); break;
        case 'exam': viewExam(); break;
        case 'tools': viewTools(args[0]); break;
        case 'analytics': viewAnalytics(); break;
        default: location.hash = '#dashboard'; return;
      }
    } catch (err) {
      console.error(err);
      appEl.innerHTML = `<section class="card help-card"><h2>Đã xảy ra lỗi hiển thị</h2><p><code>${esc(err.message)}</code></p><a class="btn btn-primary" href="#dashboard">Về Dashboard</a></section>`;
    }
    refreshHeader();
    window.scrollTo(0, 0);
    appEl.focus({ preventScroll: true });
  }

  /* =====================================================================
   * 3. DASHBOARD
   * ===================================================================== */
  function ringSVG(score, sub) {
    const r = 52, c = 2 * Math.PI * r, off = c * (1 - score / 100);
    const color = score >= 90 ? '#2563EB' : score >= 75 ? '#10B981' : score >= 50 ? '#F59E0B' : '#EF4444';
    return `<svg viewBox="0 0 120 120" class="ring" role="img" aria-label="Điểm ${score} trên 100"><circle cx="60" cy="60" r="${r}" class="ring-bg"/>` +
      `<circle cx="60" cy="60" r="${r}" class="ring-fg" stroke="${color}" stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${off.toFixed(1)}" transform="rotate(-90 60 60)"/>` +
      `<text x="60" y="62" class="ring-num">${score}</text><text x="60" y="80" class="ring-sub">${esc(sub || '/100')}</text></svg>`;
  }

  function buildSuggestions() {
    const out = [];
    const due = LESSON_IDS.map(i => ({ i, n: Store.countDue(i) }));
    const totalDue = sum(due.map(d => d.n));
    if (totalDue > 0) {
      const top = due.slice().sort((a, b) => b.n - a.n)[0];
      out.push({ icon: '🃏', title: `Ôn ${totalDue} thẻ Flashcard đến hạn`, sub: `Nhiều nhất ở Leçon ${top.i} (${top.n} thẻ)`, href: `#lesson/${top.i}/vocab` });
    }
    const groups = Store.mistakesByTag();
    if (groups.length) {
      const g = groups[0];
      out.push({ icon: '🩹', title: `Vá lỗi lặp lại: ${Grader.skillLabel(g.tag)}`, sub: `${g.total} lần sai — mở Sổ tay lỗi sai để luyện lại`, href: '#tools/mistakes' });
    }
    const weak = LESSON_IDS.map(i => ({ i, m: Store.getMastery(i), c: Store.isCompleted(i) })).filter(x => !x.c).sort((a, b) => a.m - b.m);
    if (weak.length) {
      const w = weak[0];
      out.push({ icon: '📘', title: `${w.m > 0 ? 'Ôn tiếp' : 'Bắt đầu'} Leçon ${w.i}`, sub: `Mastery hiện tại ${w.m}% — ${stripLessonPrefix(Data.lessons[w.i].title_vi || '')}`, href: `#lesson/${w.i}` });
    }
    const extras = [];
    if (Store.avgMastery() >= 70) extras.push({ icon: '📝', title: 'Làm Đề thi thử 45 phút', sub: 'Mastery trung bình đã ≥ 70% — đủ điều kiện thi thử tổng hợp', href: '#exam' });
    else extras.push({ icon: '⏱️', title: 'Kiểm tra nhanh 15 phút', sub: 'Chọn 1 Leçon để tự đánh giá', href: '#exam' });
    extras.push({ icon: '🔢', title: 'Luyện số đếm 1–69 & số điện thoại', sub: 'Nghe và gõ lại số kiểu Pháp', href: '#tools/numbers' });
    extras.push({ icon: '🧩', title: 'Bảng chia động từ', sub: 'être, avoir, s\'appeler, aller… kèm phát âm', href: '#tools/verbs' });
    extras.forEach(x => { if (out.length < 3) out.push(x); });
    return out.slice(0, 3);
  }

  function viewDashboard() {
    const p = Store.profile(), rd = Store.computeReadiness(), days = Store.daysUntilExam();
    const info = LESSON_IDS.map(i => ({ i, ...Store.lessonInfo(i) }));
    const nextIdx = (info.find(x => !x.completed) || { i: -1 }).i;
    const earned = new Set(Store.earnedBadgeIds());
    const done = Store.completedCount();
    const countdown = days == null ? { big: '—', sub: 'Chưa đặt ngày thi' } : days > 0 ? { big: days, sub: 'ngày nữa là thi' } : days === 0 ? { big: 'Hôm nay', sub: 'là ngày thi — chúc may mắn!' } : { big: 'Đã qua', sub: `${-days} ngày trước` };
    const sugg = buildSuggestions();
    const avg = Store.avgMastery();

    appEl.innerHTML = `
    <section class="hero">
      <div><h1>Bonjour, ${esc(p.name)} ! 👋</h1><p class="lead">En route pour l'examen ! — <span class="muted">Tiếng Pháp A1 · Le Nouveau Taxi! 1 · Leçon 0–6</span></p></div>
    </section>

    <section class="stat-grid">
      <article class="card stat readiness">
        <div class="stat-ring">${ringSVG(rd.score)}</div>
        <div><h2 class="stat-title">Điểm sẵn sàng thi</h2><span class="chip band-${rd.band.id}">${esc(rd.band.label)}</span>
        <p class="muted small">Mastery TB ${rd.avgMastery}% · Thi thử ${rd.hasMock ? rd.mock + '/100' : 'chưa có'} · Vá lỗi ${rd.resolutionRate}%</p></div>
      </article>
      <article class="card stat"><div class="stat-icon">🔥</div><div class="stat-num">${Store.currentStreak()}</div><div class="stat-label">ngày liên tiếp (Streak)<br><span class="muted small">Kỷ lục: ${p.bestStreak || 0}</span></div></article>
      <article class="card stat"><div class="stat-icon">⭐</div><div class="stat-num">${p.totalXP}</div><div class="stat-label">điểm kinh nghiệm (XP)<br><span class="muted small">${done}/7 bài hoàn thành</span></div></article>
      <article class="card stat"><div class="stat-icon">📅</div><div class="stat-num ${typeof countdown.big === 'string' && countdown.big.length > 3 ? 'small-num' : ''}">${countdown.big}</div>
        <div class="stat-label">${countdown.sub}<br><label class="date-field"><span class="sr-only">Ngày thi</span><input type="date" id="exam-date" value="${esc(p.examDate || '')}" min="2020-01-01"></label></div></article>
    </section>

    <section class="card today">
      <h2>🎯 Gợi ý học hôm nay</h2>
      <div class="suggest-list">${sugg.map((s, k) => `<a class="suggest" href="${s.href}"><span class="suggest-n">${k + 1}</span><span class="suggest-ico">${s.icon}</span><span><b>${esc(s.title)}</b><br><span class="muted small">${esc(s.sub)}</span></span><span class="go">→</span></a>`).join('')}</div>
    </section>

    <section>
      <h2 class="section-title">🚕 Bản đồ lộ trình — 7 trạm</h2>
      <div class="route-map">${info.map(x => stationCard(x, nextIdx)).join('')}</div>
    </section>

    <section class="two-col">
      <article class="card"><h2>🏅 Huy hiệu</h2><div class="badge-list">${Store.BADGES.map(b => `<div class="badge-card ${earned.has(b.id) ? 'earned' : 'locked'}"><span class="badge-ico">${earned.has(b.id) ? b.icon : '🔒'}</span><div><b>${esc(b.name)}</b><br><span class="muted small">${esc(b.desc)}</span></div></div>`).join('')}</div></article>
      <article class="card"><h2>📝 Phòng thi thử &amp; Từ điển Hình ảnh</h2><p>${avg >= 70 ? '✅ Mastery trung bình của bạn đã đạt <b>' + Math.round(avg) + '%</b> — hãy thử đề tổng hợp 45 phút (100 điểm).' : 'Nên đạt mastery trung bình <b>≥ 70%</b> trước khi làm đề tổng hợp (hiện tại <b>' + Math.round(avg) + '%</b>). Bạn vẫn có thể làm Kiểm tra nhanh 15 phút theo từng bài.'}</p>
        <div class="btn-row"><a class="btn btn-primary" href="#exam">Vào Phòng thi thử</a> <a class="btn btn-outline" href="#visual-vocab">🖼️ Từ vựng Hình ảnh (L0–L6)</a> <a class="btn btn-ghost" href="#analytics">Xem báo cáo tiến độ</a></div></article>
    </section>`;

    actions['noop'] = () => { };
    const ed = $('#exam-date');
    ed.addEventListener('change', () => { Store.updateProfile({ examDate: ed.value || null }); toast(ed.value ? 'Đã lưu ngày thi: ' + fmtDate(ed.value) : 'Đã xóa ngày thi', 'success'); viewDashboard(); });
  }

  function stationCard(x, nextIdx) {
    const L = Data.lessons[x.i], due = Store.countDue(x.i);
    const started = x.attempted > 0 || x.mastery > 0;
    const status = x.completed ? 'done' : (started ? 'doing' : 'todo');
    const label = { done: '✔ Hoàn thành', doing: 'Đang học', todo: 'Chưa học' }[status];
    return `<article class="station ${status}${x.i === nextIdx ? ' next' : ''}">
      <div class="station-pin" aria-hidden="true">${x.i}</div>
      <div class="station-body">
        <div class="station-head"><h3>Leçon ${x.i}</h3><span class="chip chip-${status}">${label}</span></div>
        <p class="fr-text station-title">${esc(stripLessonPrefix(L.title_fr))}</p><p class="muted small">${esc(L.title_vi)}</p>
        ${bar(x.mastery)}
        <div class="station-meta">Mastery <b>${x.mastery}%</b> · ${x.attempted}/${x.total} bài tập${due ? ` · 🃏 ${due} thẻ đến hạn` : ''}</div>
        <a class="btn ${x.i === nextIdx ? 'btn-primary' : 'btn-outline'} btn-sm" href="#lesson/${x.i}">${started ? 'Ôn tiếp' : 'Học ngay'} →</a>
      </div></article>`;
  }

  /* =====================================================================
   * 4. WIDGET CÂU HỎI (dùng chung: luyện tập, thi thử, sổ tay lỗi sai)
   * ===================================================================== */
  let cur = null; // { q, st, rerender(), onChange() }
  const CHOICE = ['mcq', 'odd_one_out', 'visual_identify'];
  const TEXTY = ['fill_blank', 'transform', 'accent_fix', 'image_write', 'question_formulation', 'bio_writing', 'short_writing'];
  const PAIR_COLORS = 6;
  const wordCount = t => String(t || '').trim().split(/\s+/).filter(Boolean).length;

  const QW = {
    init(q) {
      const st = { sel: null, tf: null, text: '', map: {}, pick: null, order: null, rights: null, locked: false, res: null, touched: false };
      if (q.type === 'ordering') {
        let o = shuffle(q.items_in_correct_order), g = 0;
        while (o.every((x, k) => x === q.items_in_correct_order[k]) && g++ < 20) o = shuffle(q.items_in_correct_order);
        st.order = o;
      }
      if (q.type === 'matching') st.rights = shuffle(q.pairs.map(p => p.right));
      if (q.type === 'accent_fix') {
        const m = /^[^:]*:\s*([\s\S]+)$/.exec(q.prompt_fr);
        if (m) st.text = m[1].trim(); // điền sẵn đoạn văn không dấu để người học sửa trực tiếp
      }
      return st;
    },
    answer(q, st) {
      if (CHOICE.includes(q.type)) return st.sel;
      if (q.type === 'true_false') return st.tf;
      if (q.type === 'matching') return st.map;
      if (q.type === 'ordering') return st.order;
      return st.text;
    },
    answered(q, st) {
      if (q.type === 'ordering' || q.type === 'accent_fix') return st.touched;
      return Grader.isAnswered(q, QW.answer(q, st));
    },
    html(q, st) {
      const L = st.locked;
      if (CHOICE.includes(q.type)) {
        return `<div class="options">${q.options.map((o, i) => {
          let cls = 'opt'; if (st.sel === o) cls += ' selected';
          if (L) { if (o === q.answer) cls += ' correct'; else if (st.sel === o) cls += ' wrong'; }
          return `<button type="button" class="${cls}" data-action="qw-opt" data-i="${i}" ${L ? 'disabled' : ''}><span class="opt-key">${i + 1}</span><span class="opt-text fr-text">${esc(o)}</span></button>`;
        }).join('')}</div>`;
      }
      if (q.type === 'true_false') {
        const truth = q.answer === true || q.answer === 'true';
        const b = (v, label) => {
          let cls = 'opt tf'; if (st.tf === v) cls += ' selected';
          if (L) { if (v === truth) cls += ' correct'; else if (st.tf === v) cls += ' wrong'; }
          return `<button type="button" class="${cls}" data-action="qw-tf" data-v="${v}" ${L ? 'disabled' : ''}><span class="opt-key">${v ? 1 : 2}</span><span class="opt-text">${label}</span></button>`;
        };
        return `<div class="options tf-row">${b(true, 'Vrai <small>(Đúng)</small>')}${b(false, 'Faux <small>(Sai)</small>')}</div>`;
      }
      if (TEXTY.includes(q.type)) {
        const multi = q.type !== 'fill_blank' && q.type !== 'image_write' && q.type !== 'question_formulation';
        const isBio = q.type === 'bio_writing';
        const isLong = q.type === 'short_writing' || isBio;
        const ph = isBio ? 'Viết đoạn văn giới thiệu nhân vật bằng tiếng Pháp (40–70 từ, ngôi Il / Elle)…'
          : (q.type === 'short_writing' ? 'Viết e-mail của bạn bằng tiếng Pháp (40–60 từ)…'
          : (q.type === 'question_formulation' ? 'Viết câu hỏi tiếng Pháp tương ứng với câu trả lời trên…'
          : (q.type === 'accent_fix' ? 'Sửa lại đoạn văn: thêm dấu & viết hoa…'
          : (q.type === 'image_write' ? 'Nhìn hình và gõ từ/cụm từ tiếng Pháp…' : 'Gõ đáp án tiếng Pháp…'))));
        let preBox = '';
        if (q.type === 'question_formulation' && q.given_answer_fr) {
          preBox = `<div class="given-answer-box"><span class="small muted">💬 Câu trả lời cho sẵn:</span><div class="fr-text"><b>${esc(q.given_answer_fr)}</b> ${L ? '' : `<span class="speak-row">${speakBtns(q.given_answer_fr)}</span>`}</div></div>`;
        } else if (isBio && q.profile_card) {
          const rows = Object.keys(q.profile_card).map(k => `<tr><th>${esc(k)}</th><td>${esc(q.profile_card[k])}</td></tr>`).join('');
          preBox = `<div class="bio-card"><div class="bio-portrait">${C.renderQuestionVisual(q)}</div><div class="bio-card-info"><h3>🪪 Fiche d'identité</h3><table class="tbl bio-tbl"><tbody>${rows}</tbody></table></div></div>`;
        }
        const field = multi
          ? `<textarea id="qw-input" class="txt fr-text" rows="${isLong ? 8 : 3}" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="${ph}" ${L ? 'readonly' : ''}>${esc(st.text)}</textarea>`
          : `<input id="qw-input" class="txt fr-text" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="${ph}" value="${esc(st.text)}" ${L ? 'readonly' : ''}>`;
        return preBox + (L ? '' : C.accentBar('qw-input')) + field + (isLong ? '<div class="wc" id="wc" aria-live="polite"></div>' : '');
      }
      if (q.type === 'matching') {
        const lefts = q.pairs.map(p => p.left);
        const wrongSet = new Set((st.res && st.res.wrongPairs) || []);
        const lcol = lefts.map((l, i) => {
          let cls = 'mt';
          if (st.map[l] != null) cls += ' paired pc' + (i % PAIR_COLORS);
          if (st.pick === l) cls += ' picking';
          if (L) cls += wrongSet.has(l) ? ' wrong' : ' correct';
          return `<button type="button" class="${cls}" data-action="qw-left" data-i="${i}" ${L ? 'disabled' : ''}><span class="fr-text">${esc(l)}</span></button>`;
        }).join('');
        const rcol = st.rights.map((r, j) => {
          const li = lefts.findIndex(l => st.map[l] === r);
          let cls = 'mt'; if (li >= 0) cls += ' paired pc' + (li % PAIR_COLORS);
          return `<button type="button" class="${cls}" data-action="qw-right" data-j="${j}" ${L ? 'disabled' : ''}><span class="fr-text">${esc(r)}</span></button>`;
        }).join('');
        return `<p class="muted small">Bấm 1 mục ở cột trái, rồi bấm mục tương ứng ở cột phải. Bấm lại mục đã nối để gỡ.</p><div class="match"><div class="match-col">${lcol}</div><div class="match-col">${rcol}</div></div>`;
      }
      if (q.type === 'ordering') {
        return `<p class="muted small">Dùng nút ▲ ▼ để sắp xếp các câu theo đúng thứ tự.</p><ol class="order-list">${st.order.map((it, i) =>
          `<li class="order-item${L ? (it === q.items_in_correct_order[i] ? ' correct' : ' wrong') : ''}"><span class="order-n">${i + 1}</span><span class="fr-text order-text">${esc(it)}</span>` +
          (L ? '' : `<span class="order-btns"><button type="button" class="icon-btn" data-action="qw-up" data-i="${i}" aria-label="Chuyển lên" ${i === 0 ? 'disabled' : ''}>▲</button><button type="button" class="icon-btn" data-action="qw-down" data-i="${i}" aria-label="Chuyển xuống" ${i === st.order.length - 1 ? 'disabled' : ''}>▼</button></span>`) + '</li>').join('')}</ol>`;
      }
      return '<p class="muted">Dạng câu hỏi chưa được hỗ trợ.</p>';
    },
    onInput(el) {
      cur.st.text = el.value; cur.st.touched = true;
      QW.updateWc(); cur.onChange();
    },
    updateWc() {
      const w = $('#wc'); if (!w || !cur) return;
      const isBio = cur.q && cur.q.type === 'bio_writing';
      const minW = (cur.q && cur.q.writing_rubric && cur.q.writing_rubric.word_count_min) || 40;
      const maxW = (cur.q && cur.q.writing_rubric && cur.q.writing_rubric.word_count_max) || (isBio ? 70 : 60);
      const n = wordCount(cur.st.text), ok = n >= minW && n <= maxW;
      w.className = 'wc ' + (ok ? 'ok' : (n === 0 ? '' : 'warn'));
      w.textContent = `${n} từ — yêu cầu ${minW}–${maxW} từ ${ok ? '✔' : ''}`;
    },
    reveal(q, st, res) {
      st.locked = true; st.res = res;
      if (TEXTY.includes(q.type)) {
        const inp = $('#qw-input'); if (inp) { inp.readOnly = true; inp.classList.add('res-' + res.status.toLowerCase()); }
        const b = $('.accent-bar'); if (b) b.hidden = true;
      } else if (cur) cur.rerender();
    }
  };

  const QW_ACTIONS = {
    'qw-opt': el => { if (!cur || cur.st.locked) return; cur.st.sel = cur.q.options[+el.getAttribute('data-i')]; cur.rerender(); cur.onChange(); },
    'qw-tf': el => { if (!cur || cur.st.locked) return; cur.st.tf = el.getAttribute('data-v') === 'true'; cur.rerender(); cur.onChange(); },
    'qw-left': el => {
      if (!cur || cur.st.locked) return;
      const l = cur.q.pairs[+el.getAttribute('data-i')].left;
      if (cur.st.map[l] != null) { delete cur.st.map[l]; cur.st.pick = null; }
      else cur.st.pick = (cur.st.pick === l ? null : l);
      cur.rerender(); cur.onChange();
    },
    'qw-right': el => {
      if (!cur || cur.st.locked) return;
      const r = cur.st.rights[+el.getAttribute('data-j')];
      const owner = Object.keys(cur.st.map).find(k => cur.st.map[k] === r);
      if (owner) delete cur.st.map[owner];
      else if (cur.st.pick != null) { cur.st.map[cur.st.pick] = r; cur.st.pick = null; }
      cur.rerender(); cur.onChange();
    },
    'qw-up': el => { if (!cur || cur.st.locked) return; const i = +el.getAttribute('data-i'), o = cur.st.order; if (i > 0) { [o[i - 1], o[i]] = [o[i], o[i - 1]]; cur.st.touched = true; } cur.rerender(); cur.onChange(); },
    'qw-down': el => { if (!cur || cur.st.locked) return; const i = +el.getAttribute('data-i'), o = cur.st.order; if (i < o.length - 1) { [o[i + 1], o[i]] = [o[i], o[i + 1]]; cur.st.touched = true; } cur.rerender(); cur.onChange(); }
  };
  const isTyping = t => !!(t && t.closest && t.closest('input,textarea,select'));

  /** Phím tắt chung cho widget: 1–9 chọn đáp án (trắc nghiệm / Đúng-Sai). */
  function widgetKey(e) {
    if (!cur || cur.st.locked || isTyping(e.target) || e.ctrlKey || e.metaKey || e.altKey) return false;
    if (/^[1-9]$/.test(e.key)) {
      const n = parseInt(e.key, 10);
      if (CHOICE.includes(cur.q.type) && cur.q.options[n - 1] != null) { cur.st.sel = cur.q.options[n - 1]; cur.rerender(); cur.onChange(); return true; }
      if (cur.q.type === 'true_false' && (n === 1 || n === 2)) { cur.st.tf = n === 1; cur.rerender(); cur.onChange(); return true; }
    }
    return false;
  }

  /* =====================================================================
   * 5. RUNNER LUYỆN TẬP (Bottom Feedback Drawer, chấm 3 mức)
   * ===================================================================== */
  function feedbackDrawer(q, res, xp, last, onNext) {
    const exp = q.explanation_vi ? `<p class="fb-exp">💡 ${esc(q.explanation_vi)}</p>` : '';
    const spk = q.type === 'image_write' ? ` <span class="speak-row">${speakBtns(res.correct)}</span>` : '';
    const user = res.user ? `<p class="fb-user">Bạn trả lời: <span class="fr-text">${esc(res.user)}</span></p>` : '';
    const btn = last ? 'Xem kết quả' : 'Tiếp tục';
    if (res.status === 'EXACT') return { status: 'ok', title: '✔ Chính xác !' + (xp ? ` <span class="xp-pop">+${xp} XP</span>` : ''), html: (q.type === 'image_write' ? `<p>Phát âm chuẩn: <b class="fr-text">${esc(res.correct)}</b>${spk}</p>` : '') + exp, btn, onNext };
    if (res.status === 'ACCENT_WARNING') return { status: 'warn', title: `⚠ Gần đúng — nhớ thêm dấu ! <span class="xp-pop">+${xp} XP</span>`, html: `<p class="fb-hint">${esc(res.hint)}${spk}</p>` + user + exp, btn, onNext };
    return {
      status: 'bad', title: '✘ Chưa đúng',
      html: `<p>Đáp án đúng : <b class="fr-text">${esc(res.correct)}</b>${spk}</p>` + user + (res.hint ? `<p class="fb-hint">👉 ${esc(res.hint)}</p>` : '') + exp,
      btn, onNext
    };
  }

  /** o: {el, list, onExit, exitLabel} — chạy lần lượt từng câu, có chấm + ghi Store. */
  function createRunner(o) {
    let list = o.list.slice(), i = 0, q = null, st = null, checked = false, xpTotal = 0, results = [];
    Object.assign(actions, QW_ACTIONS);

    const body = () => { const b = $('#qw-body'); if (b) { b.innerHTML = QW.html(q, st); QW.updateWc(); } };
    const canCheck = () => !checked && QW.answered(q, st);
    const updateCheck = () => { const b = $('#check-btn'); if (b) b.disabled = !canCheck(); };

    function render() {
      if (i >= list.length) return summary();
      q = list[i]; st = QW.init(q); checked = false;
      const lesson = q.lesson != null ? q.lesson : q.lesson_ref;
      o.el.innerHTML = `<div class="runner">
        <div class="runner-top"><button type="button" class="icon-btn" data-action="run-exit" aria-label="Thoát" title="Thoát">✕</button>${bar(pct(i, list.length), 'brand')}<span class="runner-count">${i + 1}/${list.length}</span></div>
        <article class="q-card">
          <div class="q-meta"><div class="q-meta-chips"><span class="chip">${esc(Grader.TYPE_LABELS[q.type] || q.type)}</span><span class="chip chip-soft">Leçon ${lesson} · ${esc(Grader.skillLabel(q.skill_tag))}</span></div></div>
          ${q.type !== 'bio_writing' ? C.renderQuestionVisual(q) : ''}
          <p class="q-vi">${esc(q.prompt_vi)}</p>
          <p class="q-fr fr-text">${esc(q.prompt_fr)}${q.type === 'accent_fix' || q.type === 'image_write' || q.type === 'question_formulation' ? '' : ` <span class="speak-row">${speakBtns(gradeSpeech(q.prompt_fr))}</span>`}</p>
          <div id="qw-body" class="qw-body"></div>
        </article>
        <div class="runner-actions"><button type="button" class="btn btn-primary btn-lg" id="check-btn" data-action="run-check" disabled>Kiểm tra</button></div></div>`;
      cur = { q, st, rerender: body, onChange: updateCheck };
      body(); updateCheck();
      const inp = $('#qw-input');
      if (inp) { inp.focus(); try { inp.setSelectionRange(inp.value.length, inp.value.length); } catch (e) { /* ignore */ } }
    }

    function check() {
      if (!canCheck()) return;
      checked = true;
      const res = Grader.grade(q, QW.answer(q, st));
      const rec = Grader.record(q, res, { source: q.lesson != null ? 'lesson' : 'exam' });
      xpTotal += rec.xp; results.push({ q, res });
      QW.reveal(q, st, res); updateCheck();
      refreshHeader(); announceBadges();
      const last = i === list.length - 1;
      showDrawer(feedbackDrawer(q, res, rec.xp, last, () => { i++; render(); }));
    }

    function summary() {
      cur = null;
      const full = results.filter(r => r.res.score === 1).length, half = results.filter(r => r.res.score === 0.5).length;
      const wrong = results.filter(r => r.res.score < 1);
      const acc = pct(sum(results.map(r => r.res.score)), results.length);
      o.el.innerHTML = `<div class="runner"><article class="card summary">
        <div class="summary-ring">${ringSVG(acc, '% đúng')}</div>
        <h2>${acc >= 80 ? 'Tuyệt vời ! 🎉' : acc >= 50 ? 'Khá tốt — cố lên ! 💪' : "Đừng nản — ôn lại nhé ! 📚"}</h2>
        <p>${full}/${results.length} câu đúng hoàn toàn${half ? `, ${half} câu đúng nhưng thiếu dấu` : ''} · <b class="xp-pop">+${xpTotal} XP</b></p>
        ${wrong.length ? `<h3>Các câu cần xem lại</h3><ul class="wrong-list">${wrong.map(r => `<li><span class="fr-text">${esc(r.q.prompt_fr)}</span><br><span class="muted small">Đáp án: </span><b class="fr-text">${esc(r.res.correct)}</b></li>`).join('')}</ul>` : '<p class="ok-text">Không có câu nào sai 🎉</p>'}
        <div class="btn-row">
          ${wrong.length ? '<button type="button" class="btn btn-primary" data-action="run-retry">Luyện lại câu sai</button>' : ''}
          <button type="button" class="btn btn-outline" data-action="run-again">Làm lại từ đầu</button>
          <button type="button" class="btn btn-ghost" data-action="run-exit">${esc(o.exitLabel || 'Thoát')}</button></div></article></div>`;
      keyHandler = null;
    }

    actions['run-check'] = check;
    actions['run-exit'] = () => { hideDrawer(); o.onExit(); };
    actions['run-again'] = () => { list = shuffle(o.list); i = 0; results = []; xpTotal = 0; installKeys(); render(); };
    actions['run-retry'] = () => { list = results.filter(r => r.res.score < 1).map(r => r.q); i = 0; results = []; xpTotal = 0; installKeys(); render(); };

    function installKeys() {
      keyHandler = e => {
        const drawerOpen = !!$('.drawer.show');
        if (e.key === 'Enter') {
          if (drawerOpen) { if (!(e.target.id === 'drawer-next')) { e.preventDefault(); const b = $('#drawer-next'); if (b) b.click(); } return; }
          if (!cur) return;
          const t = e.target, onBtn = t.closest && t.closest('button,a,select');
          const selectedOpt = t.classList && t.classList.contains('opt') && t.classList.contains('selected');
          if (!onBtn || selectedOpt) { if (canCheck()) { e.preventDefault(); check(); } }
          return;
        }
        if (!drawerOpen && widgetKey(e)) e.preventDefault();
      };
    }
    installKeys();
    render();
  }

  /* =====================================================================
   * 6. MÀN HÌNH BÀI HỌC (#lesson/:id/:tab)
   * ===================================================================== */
  const POS_LABEL = { noun: 'Danh từ', verb: 'Động từ', adj: 'Tính từ', adv: 'Trạng từ', prep: 'Giới từ', pron: 'Đại từ', phrase: 'Cụm từ / câu', number: 'Số' };
  const UNIT_LABEL = { 0: 'Leçon 0 · Khởi động', 1: 'Unité 1 · Rencontres', 2: 'Unité 2 · Portraits' };
  let vocabUI = { lesson: -1, mode: 'list', filter: 'all' };

  function viewLesson(id, tab) {
    if (!(id >= 0 && id <= 6)) { location.hash = '#dashboard'; return; }
    const L = Data.lessons[id];
    const hasVisual = id === 5 || id === 6;
    const tabs = [['grammar', '📖 Lý thuyết & Ngữ pháp'], ['vocab', '🃏 Từ vựng & Flashcards'], ['visual-vocab', '🖼️ Từ vựng Hình ảnh'], ['exercises', '✍️ Luyện tập']];
    if (hasVisual) tabs.push(['visual', id === 5 ? '🏠 Căn phòng 2D' : '🧑‍🎨 Portrait-robot']);
    if (!tabs.some(t => t[0] === tab)) tab = 'grammar';
    if (vocabUI.lesson !== id) vocabUI = { lesson: id, mode: 'list', filter: 'all' };
    const info = Store.lessonInfo(id);

    appEl.innerHTML = `
      <nav class="crumbs" aria-label="Đường dẫn"><a href="#dashboard">Dashboard</a> › Leçon ${id}</nav>
      <header class="lesson-head card">
        <div class="lesson-head-main"><span class="chip">${esc(UNIT_LABEL[L.unit])}</span>
          <h1 class="fr-title">${esc(L.title_fr)}</h1><p class="lead">${esc(L.title_vi)}</p>
          <ul class="objectives">${L.objectives.map(o => `<li>${esc(o)}</li>`).join('')}</ul></div>
        <div class="lesson-side"><div class="side-label">Mastery</div><div class="side-num">${info.mastery}%</div>${bar(info.mastery)}
          <div class="muted small">${info.attempted}/${info.total} bài tập đã làm${info.completed ? ' · ✔ hoàn thành' : ''}</div></div>
      </header>
      <div class="tabs" role="tablist" aria-label="Nội dung bài học">${tabs.map(t => `<a role="tab" class="tab${t[0] === tab ? ' active' : ''}" aria-selected="${t[0] === tab}" href="#lesson/${id}/${t[0]}">${t[1]}</a>`).join('')}</div>
      <div id="tab-body" class="tab-body"></div>
      <nav class="lesson-nav">${id > 0 ? `<a class="btn btn-outline" href="#lesson/${id - 1}/${tab}">← Leçon ${id - 1}</a>` : '<span></span>'}${id < 6 ? `<a class="btn btn-outline" href="#lesson/${id + 1}/${tab}">Leçon ${id + 1} →</a>` : '<a class="btn btn-primary" href="#exam">Sang Phòng thi thử →</a>'}</nav>`;

    const body = $('#tab-body');
    ({ grammar: tabGrammar, vocab: tabVocab, 'visual-vocab': tabVisualVocab, exercises: tabExercises, visual: tabVisual }[tab])(L, body);
  }

  function mountVisualStudio(el, items, scopeLesson) {
    if (!VisualVocab) { el.innerHTML = '<section class="card"><p class="muted">Đang tải module Từ vựng Hình ảnh…</p></section>'; return; }
    VisualVocab.mountStudio(el, {
      items,
      scopeLesson,
      esc,
      genderBadges,
      speakBtns,
      onXP: xp => { Store.touchStudy(); Store.addXP(xp); refreshHeader(); announceBadges(); },
      setKeyHandler: fn => { keyHandler = fn; }
    });
  }

  function tabVisualVocab(L, el) {
    const items = L.vocabulary.filter(v => v.visual_svg_key).map(v => Object.assign({ lesson_id: L.lesson_id }, v));
    mountVisualStudio(el, items, L.lesson_id);
  }

  function viewVisualVocab(arg) {
    const allItems = [];
    LESSON_IDS.forEach(i => {
      Data.lessons[i].vocabulary.forEach(v => {
        if (v.visual_svg_key) allItems.push(Object.assign({ lesson_id: i }, v));
      });
    });
    appEl.innerHTML = `
      <header class="page-head">
        <h1>🖼️ Học Từ Vựng Qua Hình Ảnh (Leçon 0 – Leçon 6)</h1>
        <p class="lead">Ghi nhớ <b>${allItems.length}</b> từ vựng cốt lõi kèm mạo từ, giống (M/F/PL), phát âm <code>fr-FR</code> và chế độ Nhìn hình đoán từ.</p>
      </header>
      <div id="vv-page-mount"></div>`;
    mountVisualStudio($('#vv-page-mount'), allItems, null);
  }

  /* ---------- Tab 1: Lý thuyết & Ngữ pháp ---------- */
  function ruleHTML(rule) {
    const parts = String(rule || '').split(/\s*•\s*/).map(s => s.trim()).filter(Boolean);
    if (parts.length > 1 || /^•/.test(String(rule || '').trim())) {
      const hasIntro = !/^•/.test(String(rule).trim());
      return (hasIntro ? `<p>${esc(parts.shift())}</p>` : '') + `<ul class="rule-list">${parts.map(p => `<li>${esc(p)}</li>`).join('')}</ul>`;
    }
    return `<p>${esc(rule)}</p>`;
  }
  function tabGrammar(L, el) {
    const ph = L.phonetics_focus;
    const hasAudio = Array.isArray(L.audio_tracks) && L.audio_tracks.length > 0;
    el.innerHTML = `
      ${hasAudio ? '<section class="card" id="audio-mount"></section>' : ''}
      ${ph ? `<section class="card phon"><h2>🎧 Prononcez — <span class="fr-title">${esc(ph.topic_fr)}</span></h2><p class="muted">${esc(ph.topic_vi)}</p><p>${esc(ph.tips_vi)}</p>
        <p class="small muted">Bấm 🔊 để nghe tốc độ chuẩn (1.0x), 🐢 để nghe chậm (0.7x).</p>
        <ul class="ex-list">${(ph.examples || []).map(x => `<li><span class="fr-text">${esc(x)}</span><span class="speak-row">${speakBtns(speechOf(x))}</span></li>`).join('')}</ul></section>` : ''}
      ${L.grammar_points.map(g => `<section class="card gram">
        <h2><span class="fr-title">${esc(g.title_fr)}</span></h2><p class="muted">${esc(g.title_vi)}</p>
        <div class="rule">${ruleHTML(g.rule_vi)}</div>
        <h4>Ví dụ</h4><ul class="ex-list">${g.examples.map(x => `<li><div><span class="fr-text">${esc(x.fr)}</span><br><span class="muted">${esc(x.vi)}</span></div><span class="speak-row">${speakBtns(speechOf(x.fr))}</span></li>`).join('')}</ul>
        ${g.common_trap_vi ? `<div class="trap"><b>⚠ Bẫy hay mất điểm khi đi thi</b><p>${esc(g.common_trap_vi)}</p></div>` : ''}
      </section>`).join('')}
      <div class="cta-row"><a class="btn btn-primary" href="#lesson/${L.lesson_id}/vocab">Tiếp: Từ vựng & Flashcards →</a></div>`;
    if (hasAudio) cleanupFn = C.mountAudioPlayer($('#audio-mount'), L.audio_tracks);
  }

  /* ---------- Tab 2: Từ vựng & Flashcards ---------- */
  function tabVocab(L, el) {
    const stats = { new: 0, due: 0, learning: 0, mature: 0 };
    L.vocabulary.forEach(v => { stats[Store.cardState(v.id)]++; });
    const dueN = stats.due, newN = stats.new;
    const head = `<section class="card"><div class="vocab-head">
        <div class="seg"><button type="button" class="seg-btn${vocabUI.mode === 'list' ? ' active' : ''}" data-action="v-mode" data-v="list">📋 Danh sách</button>
        <button type="button" class="seg-btn${vocabUI.mode === 'flash' ? ' active' : ''}" data-action="v-mode" data-v="flash">🃏 Học Flashcard (SRS)</button></div>
        <div class="srs-stats"><span class="chip">Mới ${newN}</span><span class="chip chip-warn">Đến hạn ${dueN}</span><span class="chip">Đang học ${stats.learning}</span><span class="chip chip-done">Đã thuộc ${stats.mature}</span></div></div></section>`;
    actions['v-mode'] = b => { vocabUI.mode = b.getAttribute('data-v'); tabVocab(L, el); };

    if (vocabUI.mode === 'flash') {
      el.innerHTML = head + '<div id="flash-mount"></div>';
      startFlash($('#flash-mount'), L, () => { vocabUI.mode = 'list'; tabVocab(L, el); });
      return;
    }
    const posList = Array.from(new Set(L.vocabulary.map(v => v.pos)));
    const items = L.vocabulary.filter(v => vocabUI.filter === 'all' || v.pos === vocabUI.filter);
    const stateLabel = { new: ['Mới', 'st-new'], due: ['Đến hạn', 'st-due'], learning: ['Đang học', 'st-learning'], mature: ['Đã thuộc', 'st-mature'] };
    el.innerHTML = head + `<section class="card"><div class="filter-row"><span class="muted small">Lọc theo loại từ:</span>
      <button type="button" class="chip-btn${vocabUI.filter === 'all' ? ' active' : ''}" data-action="v-filter" data-v="all">Tất cả (${L.vocabulary.length})</button>
      ${posList.map(p => `<button type="button" class="chip-btn${vocabUI.filter === p ? ' active' : ''}" data-action="v-filter" data-v="${p}">${POS_LABEL[p] || p} (${L.vocabulary.filter(v => v.pos === p).length})</button>`).join('')}</div>
      <div class="legend"><span class="gbadge g-m">M</span> Masculin <span class="gbadge g-f">F</span> Féminin <span class="gbadge g-pl">PL</span> Pluriel</div>
      <ul class="vocab-list">${items.map(v => {
        const s = stateLabel[Store.cardState(v.id)];
        return `<li class="vocab-row"><div class="v-main"><span class="fr-text v-term">${esc(v.term_fr)}</span>${genderBadges(v.gender)}<span class="chip chip-pos">${POS_LABEL[v.pos] || v.pos}</span></div>
          <div class="v-vi">${esc(v.meaning_vi)}</div><div class="ipa">${esc(v.ipa || '')}</div>
          <div class="v-ex"><span class="fr-text">${esc(v.example_fr || '')}</span> <span class="muted">— ${esc(v.example_vi || '')}</span></div>
          <div class="v-tools"><span class="speak-row">${speakBtns(v.term_fr)}</span><span class="srs-chip ${s[1]}">${s[0]}</span></div></li>`;
      }).join('')}</ul></section>`;
    actions['v-filter'] = b => { vocabUI.filter = b.getAttribute('data-v'); tabVocab(L, el); };
  }

  /** Flashcard SRS (SM-2). Space = lật thẻ, 1–4 = Quên/Khó/Tốt/Dễ. */
  function startFlash(el, L, onExit) {
    const byId = new Map(L.vocabulary.map(v => [v.id, v]));
    let queue = shuffle(Store.dueCards(L.lesson_id).map(c => byId.get(c.cardId)).filter(Boolean))
      .concat(L.vocabulary.filter(v => !Store.getCard(v.id)).slice(0, 10));
    let practice = false, flipped = false, reviewed = 0;
    const RATES = [['again', 'Quên', '1'], ['hard', 'Khó', '2'], ['good', 'Tốt', '3'], ['easy', 'Dễ', '4']];
    const ivLabel = (id, r) => { const d = Store.previewInterval(id, r); return d === 0 ? 'ôn lại ngay' : d === 1 ? '1 ngày' : d + ' ngày'; };

    function finish() {
      keyHandler = null; announceBadges(); refreshHeader();
      el.innerHTML = `<section class="card summary"><h2>${reviewed ? 'Hoàn thành phiên ôn thẻ ! 🎉' : 'Hôm nay không còn thẻ đến hạn ✨'}</h2>
        <p>${reviewed ? `Bạn đã ôn <b>${reviewed}</b> thẻ.` : 'Bạn đã ôn xong mọi thẻ đến hạn của bài này.'} Thẻ sẽ tự xuất hiện lại đúng ngày theo thuật toán SM-2.</p>
        <div class="btn-row"><button type="button" class="btn btn-primary" data-action="fl-more">Luyện thêm 10 thẻ ngẫu nhiên</button><button type="button" class="btn btn-outline" data-action="fl-exit">Quay lại danh sách</button></div></section>`;
    }
    function render() {
      if (!queue.length) return finish();
      const v = queue[0], total = reviewed + queue.length;
      el.innerHTML = `<div class="flash">
        <div class="flash-top"><button type="button" class="icon-btn" data-action="fl-exit" aria-label="Thoát">✕</button>${bar(pct(reviewed, total), 'brand')}<span class="runner-count">${reviewed}/${total}</span></div>
        <div class="flip-wrap"><div class="flip${flipped ? ' flipped' : ''}" id="flip" data-action="fl-flip" tabindex="0" role="button" aria-label="Lật thẻ (phím Space)">
          <div class="face front"><div class="fr-big fr-text">${esc(v.term_fr)}</div><div class="gb-row">${genderBadges(v.gender)}</div>
            <div class="speak-row big">${speakBtns(v.term_fr)}</div><div class="muted small hint">Nhẩm nghĩa rồi bấm thẻ hoặc nhấn <kbd>Space</kbd> để lật</div></div>
          <div class="face back"><div class="meaning">${esc(v.meaning_vi)}</div><div class="ipa">${esc(v.ipa || '')}</div>
            <div class="ex fr-text">${esc(v.example_fr || '')}</div><div class="muted">${esc(v.example_vi || '')}</div>
            <div class="speak-row">${v.example_fr ? speakBtns(v.example_fr) : ''}</div></div></div></div>
        <div class="rate-row${flipped ? '' : ' invisible'}">${RATES.map(r => `<button type="button" class="btn rate rate-${r[0]}" data-action="fl-rate" data-r="${r[0]}"><span class="rate-name">${r[1]}</span><span class="rate-sub">${ivLabel(v.id, r[0])}</span><kbd>${r[2]}</kbd></button>`).join('')}</div></div>`;
    }
    actions['fl-exit'] = () => { onExit(); };
    actions['fl-more'] = () => { practice = true; queue = shuffle(L.vocabulary).slice(0, 10); reviewed = 0; flipped = false; installKeys(); render(); };
    actions['fl-flip'] = () => {
      flipped = !flipped;
      const f = $('#flip'); if (f) f.classList.toggle('flipped', flipped);
      const r = $('.rate-row'); if (r) r.classList.toggle('invisible', !flipped);
    };
    actions['fl-rate'] = b => {
      if (!flipped || !queue.length) return;
      const v = queue.shift(), r = b.getAttribute('data-r');
      Store.rateCard(v.id, L.lesson_id, r);
      if (r === 'again') queue.splice(Math.min(3, queue.length), 0, v); else reviewed++;
      flipped = false; refreshHeader(); render();
    };
    function installKeys() {
      keyHandler = e => {
        if (isTyping(e.target) || e.ctrlKey || e.metaKey || e.altKey) return;
        if ((e.key === ' ' || e.code === 'Space') && !(e.target.closest && e.target.closest('button'))) { e.preventDefault(); actions['fl-flip'](); return; }
        if (flipped && /^[1-4]$/.test(e.key)) { e.preventDefault(); actions['fl-rate']({ getAttribute: () => RATES[parseInt(e.key, 10) - 1][0] }); }
      };
    }
    installKeys(); render();
  }

  /* ---------- Tab 3: Luyện tập tương tác ---------- */
  function tabExercises(L, el) {
    const lp = Store.lessonProgress(L.lesson_id) || { exercises: {} };
    const ex = lp.exercises || {};
    const done = L.exercises.filter(q => typeof ex[q.id] === 'number').length;
    const perfect = L.exercises.filter(q => ex[q.id] === 1).length;
    const todo = L.exercises.filter(q => ex[q.id] !== 1);
    const types = {};
    L.exercises.forEach(q => { types[q.type] = (types[q.type] || 0) + 1; });
    el.innerHTML = `<section class="card"><h2>✍️ Luyện tập tương tác — Leçon ${L.lesson_id}</h2>
      <p>${L.exercises.length} câu · ${Object.keys(types).length} dạng bài. Đã làm <b>${done}</b>/${L.exercises.length}, đúng hoàn toàn <b>${perfect}</b>.</p>
      <div class="chips">${Object.keys(types).map(t => `<span class="chip">${esc(Grader.TYPE_LABELS[t] || t)} × ${types[t]}</span>`).join('')}</div>
      <ul class="tips"><li>Chấm 3 mức: <b class="c-ok">Đúng</b> · <b class="c-warn">Đúng nhưng thiếu dấu</b> (0.5đ) · <b class="c-bad">Sai</b> (tự lưu vào Sổ tay lỗi sai).</li>
      <li>Phím tắt: <kbd>1</kbd>–<kbd>4</kbd> chọn đáp án · <kbd>Enter</kbd> kiểm tra / tiếp tục. Thanh gõ dấu nằm ngay trên ô nhập.</li></ul>
      <div class="btn-row"><button type="button" class="btn btn-primary btn-lg" data-action="ex-all">Bắt đầu (${L.exercises.length} câu)</button>
      <button type="button" class="btn btn-outline" data-action="ex-todo" ${todo.length ? '' : 'disabled'}>Chỉ câu chưa đúng / chưa làm (${todo.length})</button>
      <button type="button" class="btn btn-ghost" data-action="ex-shuffle">🔀 Xáo trộn</button></div>
      ${L.lesson_id >= 5 ? `<p class="muted small">Gợi ý: sau khi luyện, thử tab <a href="#lesson/${L.lesson_id}/visual">${L.lesson_id === 5 ? 'Căn phòng 2D' : 'Portrait-robot'}</a> để luyện trực quan.</p>` : ''}</section>`;
    const run = list => { createRunner({ el, list, exitLabel: 'Về bài học', onExit: () => route() }); window.scrollTo(0, 0); };
    actions['ex-all'] = () => run(L.exercises);
    actions['ex-todo'] = () => run(todo);
    actions['ex-shuffle'] = () => run(shuffle(L.exercises));
  }

  /* ---------- Tab 4: Trực quan đặc thù (L5 & L6) ---------- */
  function tabVisual(L, el) {
    const isRoom = L.lesson_id === 5;
    el.innerHTML = `<section class="card"><h2>${isRoom ? '🏠 RoomPrepositionCanvas — Luyện giới từ vị trí' : '🧑‍🎨 PortraitRobotBuilder — Mô tả nhân vật'}</h2>
      <p class="muted">${isRoom ? 'Căn phòng 2D gồm mur, fenêtre, étagère, lit, table, chaise, fauteuil cùng các đồ vật chat, livre, vase, chapeau, blouson, ordinateur, téléphone… Luyện 12 giới từ: sur, sous, dans, contre, à gauche de, à droite de, entre, devant, derrière, au-dessus de, au-dessous de, à côté de.' :
        'Tạo nhân vật (vóc dáng, tóc, kính, trang phục & màu sắc) hoặc đọc mô tả để nhận diện. Chú ý hợp giống/số: <i>une robe verte</i>, <i>des baskets noires</i>, <i>ne porte pas de lunettes</i>.'}</p>
      <div id="visual-mount"></div></section>`;
    const hooks = { onResult: (ok, tag) => { Store.touchStudy(); Store.recordSkill(tag, ok ? 1 : 0); if (ok) Store.addXP(5); refreshHeader(); } };
    if (isRoom) C.mountRoom($('#visual-mount'), hooks); else C.mountPortrait($('#visual-mount'), hooks);
  }

  /* =====================================================================
   * 7. PHÒNG THI THỬ (#exam)
   * ===================================================================== */
  function viewExam() {
    const avg = Math.round(Store.avgMastery()), rawHist = Store.examHistory(), hist = rawHist.slice().reverse();
    const examMeta = {
      mock_exam_01: { label: 'Đề 01 · Chuẩn 5 phần L0–L6', focus: 'Nghe (À l\'institut + Tìm đồ vật L5), 20 MCQ ngữ pháp, 2 bài đọc (correspond@nce + phòng Paul), 5 câu đặt câu hỏi & viết tiểu sử Camille Laurent.' },
      mock_exam_02: { label: 'Đề 02 · Giao tiếp & Nghề nghiệp (L1–L4)', focus: 'Nghe (Hỏi thăm L3 + Lấy chìa khóa phòng 23), 20 MCQ ngữ pháp, 2 bài đọc (Lễ tân Genève + Dakar), 5 câu đặt câu hỏi & viết tiểu sử Kenji Sato.' },
      mock_exam_03: { label: 'Đề 03 · Căn phòng & Chân dung (L4–L6)', focus: 'Nghe (Bingo-Bingo + Portrait-robot L6), 20 MCQ ngữ pháp, 2 bài đọc (Phòng Sophie + Hai chân dung), 5 câu đặt câu hỏi & viết tiểu sử Sofia Rossi.' }
    };
    const bestFor = id => {
      const tries = rawHist.filter(h => h.examId === id);
      if (!tries.length) return null;
      return Math.max(...tries.map(t => t.score));
    };

    appEl.innerHTML = `
      <header class="page-head"><h1>📝 Phòng Thi Thử (Mock Exam Chuẩn 5 Phần)</h1><p class="lead">Tự đánh giá năng lực Leçon 0 – Leçon 6 theo đúng cấu trúc đề thi chính thức (${Data.exams.length} đề tổng hợp 60 phút + kiểm tra nhanh 15 phút).</p></header>
      <section class="card readiness-note">
        <span class="chip ${avg >= 70 ? 'chip-done' : 'chip-warn'}">${avg >= 70 ? '✅ Khuyến nghị: Sẵn sàng làm đề tổng hợp 60 phút' : `💡 Mastery trung bình ${avg}% (khuyến nghị ≥ 70% trước khi thi thử)`}</span>
        <span class="muted small">Cấu trúc <b>100 điểm</b> (5 phần): <b>1.</b> Nghe hiểu 2 bài × tối đa 3 lượt (20đ) · <b>2.</b> 20 câu MCQ Ngữ pháp (30đ) · <b>3.</b> 2 bài Đọc hiểu (20đ) · <b>4.</b> Viết đặt 5 câu hỏi (15đ) · <b>5.</b> Viết giới thiệu nhân vật kèm chân dung (15đ).</span>
      </section>
      <div class="exam-grid">
        ${Data.exams.map((ex, idx) => {
          const meta = examMeta[ex.exam_id] || { label: `Đề 0${idx + 1}`, focus: ex.title };
          const best = bestFor(ex.exam_id);
          const qTotal = sum(ex.sections.map(s => s.questions.length));
          return `<article class="card exam-card">
            <div class="exam-card-top"><span class="chip chip-soft">${esc(meta.label)}</span>
              <span class="chip ${best == null ? 'chip-todo' : (best >= 80 ? 'chip-done' : 'chip-warn')}">${best == null ? 'Chưa làm' : `✔ Cao nhất: ${best}/100 (${(best / 5).toFixed(1)}/20)`}</span></div>
            <h2>Đề thi thử 0${idx + 1} — ${ex.duration_minutes} phút</h2>
            <p class="muted small">${esc(meta.focus)}</p>
            <p class="small"><b>${qTotal}</b> câu hỏi · Đủ 5 phần chuẩn · Tự chấm + Transcript</p>
            <div class="exam-card-actions">
              <button type="button" class="btn ${best == null ? 'btn-primary' : 'btn-outline'} btn-lg exam-go" data-action="exm-start-mock" data-exam-id="${esc(ex.exam_id)}">${best == null ? `Bắt đầu Đề 0${idx + 1} →` : `Làm lại Đề 0${idx + 1} →`}</button>
              <button type="button" class="btn btn-ghost btn-sm" data-action="exm-print" data-exam-id="${esc(ex.exam_id)}">🖨 In / Lưu PDF Đề thi</button>
            </div>
          </article>`;
        }).join('')}
      </div>
      <article class="card exam-card">
        <div class="vocab-head"><div><span class="chip">⚡ Ôn nhanh theo bài</span>
          <h2>Kiểm tra nhanh — 15 phút</h2>
          <p class="muted">15 câu ngẫu nhiên chọn lọc từ 1 Leçon tùy chọn (thang điểm 100).</p></div></div>
        <div class="inline-row"><label class="field inline-field"><span class="sr-only">Chọn bài học kiểm tra</span>
          <select id="quick-lesson" class="select">${LESSON_IDS.map(i => `<option value="${i}">Leçon ${i} — ${esc(stripLessonPrefix(Data.lessons[i].title_fr))}</option>`).join('')}</select>
        </label>
        <button type="button" class="btn btn-outline btn-lg" data-action="exm-start-quick">Bắt đầu kiểm tra 15 phút →</button></div>
      </article>
      <section class="card"><h2>📊 Lịch sử làm đề (${hist.length})</h2>
        ${hist.length ? `<div class="table-wrap"><table class="tbl"><thead><tr><th>Ngày</th><th>Chế độ</th><th>Nội dung</th><th>Điểm /100</th><th>Quy đổi /20</th></tr></thead><tbody>
          ${hist.slice(0, 12).map(h => `<tr><td>${esc(fmtDate(h.date))}</td><td><span class="chip">${h.mode === 'mock' ? 'Tổng hợp 5 phần' : 'Nhanh 15p'}</span></td><td>${esc(h.title || h.examId)}</td><td><b>${h.score}</b>/100</td><td><b>${(h.score / 5).toFixed(1)}</b>/20</td></tr>`).join('')}
        </tbody></table></div>` : '<p class="muted">Bạn chưa hoàn thành bài thi thử nào.</p>'}
      </section>`;

    actions['exm-start-mock'] = b => {
      const ex = Data.examMap[b.getAttribute('data-exam-id')] || Data.exams[0];
      const flat = [];
      ex.sections.forEach(s => s.questions.forEach(q => flat.push({ q, sec: s })));
      startExam({ mode: 'mock', examId: ex.exam_id, title: ex.title, durationSec: ex.duration_minutes * 60, items: flat });
    };
    actions['exm-print'] = b => {
      const ex = Data.examMap[b.getAttribute('data-exam-id')] || Data.exams[0];
      renderPrintableExam(ex);
    };
    actions['exm-start-quick'] = () => {
      const lid = parseInt($('#quick-lesson').value, 10), L = Data.lessons[lid];
      const qs = shuffle(L.exercises).slice(0, 15);
      const pts = +(100 / qs.length).toFixed(4);
      const sec = { section_id: 'quick', name_fr: `Contrôle rapide : Leçon ${lid}`, name_vi: `Kiểm tra nhanh Leçon ${lid}`, max_points: 100 };
      startExam({ mode: 'quick', examId: `quick_L${lid}`, title: `Kiểm tra nhanh 15 phút — Leçon ${lid}`, durationSec: 15 * 60, items: qs.map(q => ({ q, sec, customPts: pts })) });
    };
  }

  function splitPassageBlocks(raw) {
    const blocks = String(raw || '').split(/===\s*([^=]+?)\s*===/g).map(s => s.trim()).filter(Boolean);
    const out = [];
    if (blocks.length >= 2) {
      for (let k = 0; k < blocks.length; k += 2) out.push({ title: blocks[k], body: blocks[k + 1] || '' });
    } else if (raw) {
      out.push({ title: 'Văn bản đọc hiểu', body: String(raw).trim() });
    }
    return out;
  }

  function formatPassages(rawFr, rawVi, passageState, forceAll) {
    const frBlocks = splitPassageBlocks(rawFr);
    const viBlocks = splitPassageBlocks(rawVi);
    return frBlocks.map((b, k) => {
      const vi = viBlocks[k] || null;
      const pk = 'p' + k;
      const open = !!(forceAll || (passageState && passageState[pk]));
      const btn = vi ? `<button type="button" class="btn-translate-toggle${open ? ' active' : ''}" data-action="exm-toggle-passage" data-pk="${pk}" aria-expanded="${open}">🌐 ${open ? 'Ẩn dịch' : 'Dịch đề'}</button>` : '';
      const trBox = vi ? `<div class="tr-box${open ? ' open' : ''}" data-tr-passage="${pk}"><div class="tr-box-inner"><div class="tr-card-body"><div class="tr-label">🇻🇳 Bản dịch tiếng Việt — ${esc(vi.title)}</div><p class="tr-q-text">${esc(vi.body).replace(/\n/g, '<br>')}</p></div></div></div>` : '';
      return `<div class="passage-box"><div class="passage-head"><b>${esc(b.title)}</b><div class="rev-head-actions">${speakBtns(b.body)}${btn}</div></div><p class="fr-text passage-txt">${esc(b.body).replace(/\n/g, '<br>')}</p>${trBox}</div>`;
    }).join('');
  }

  function startExam(cfg) {
    const items = cfg.items, states = items.map(it => QW.init(it.q));
    let idx = 0, secLeft = cfg.durationSec, submitted = false;
    const trState = { all: false, passages: {}, questions: {} };

    // Bộ đếm tối đa 3 lượt nghe cho mỗi bài nghe Phần 1
    const listeningMap = {};
    const listeningOrder = [];
    items.forEach(it => {
      (it.sec.listening_passages || []).forEach(lp => {
        if (!listeningMap[lp.id]) {
          listeningMap[lp.id] = lp;
          listeningOrder.push(lp);
        }
      });
    });
    const audioState = { playsLeft: {}, playingId: null, audioEl: null, cancelTts: null };
    listeningOrder.forEach(lp => { audioState.playsLeft[lp.id] = lp.max_plays || 3; });

    function stopExamAudio() {
      if (audioState.audioEl) {
        try { audioState.audioEl.pause(); audioState.audioEl.removeAttribute('src'); } catch (e) { /* ignore */ }
        audioState.audioEl = null;
      }
      if (audioState.cancelTts) {
        try { audioState.cancelTts(); } catch (e) { /* ignore */ }
        audioState.cancelTts = null;
      }
      Speech.stop();
      audioState.playingId = null;
    }
    cleanupFn = stopExamAudio;
    Object.assign(actions, QW_ACTIONS);

    const syncCur = () => {
      const it = items[idx], st = states[idx];
      cur = { q: it.q, st, rerender: () => renderBody(), onChange: () => updateNavDot(idx) };
    };
    const isItemDone = k => QW.answered(items[k].q, states[k]);
    const updateNavDot = k => {
      const btn = $(`.qnav-btn[data-i="${k}"]`);
      if (btn) btn.classList.toggle('answered', isItemDone(k));
    };

    function renderBody() {
      const b = $('#qw-body');
      if (b) { b.innerHTML = QW.html(items[idx].q, states[idx]); QW.updateWc(); }
    }

    function applyTrBtnState(btn, open) {
      if (!btn) return;
      btn.classList.toggle('active', open);
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      btn.textContent = open ? '🌐 Ẩn dịch' : '🌐 Dịch đề';
    }

    function refreshAudioCardUI(pid, statusMsg) {
      const left = audioState.playsLeft[pid] || 0;
      const lp = listeningMap[pid];
      const maxP = (lp && lp.max_plays) || 3;
      const isPlaying = audioState.playingId === pid;
      const badge = $(`#lp-left-${pid}`);
      if (badge) {
        badge.className = 'chip ' + (left > 0 ? 'chip-soft' : 'chip-bad');
        badge.textContent = left > 0 ? `Còn ${left}/${maxP} lượt nghe` : `🔒 Đã hết ${maxP} lượt nghe`;
      }
      const btn = $(`[data-action="exm-play-audio"][data-pid="${pid}"]`);
      if (btn) {
        btn.disabled = isPlaying || left <= 0;
        btn.classList.toggle('locked', left <= 0 && !isPlaying);
        btn.textContent = isPlaying ? '🔊 Đang phát bài nghe…' : (left > 0 ? `▶ Nghe hội thoại (còn ${left}/${maxP} lượt)` : `🔒 Đã hết ${maxP} lượt nghe`);
      }
      const stEl = $(`#lp-status-${pid}`);
      if (stEl && statusMsg !== undefined) stEl.textContent = statusMsg;
    }

    function renderListeningCard(lp) {
      const left = audioState.playsLeft[lp.id] || 0;
      const maxP = lp.max_plays || 3;
      const isPlaying = audioState.playingId === lp.id;
      const hasAnyPlaying = !!audioState.playingId;
      return `<section class="card listening-card" data-lp-id="${esc(lp.id)}">
        <div class="listen-head">
          <div><b class="fr-title">🎧 ${esc(lp.title_fr)}</b><div class="muted small">${esc(lp.title_vi)}</div></div>
          <span class="chip ${left > 0 ? 'chip-soft' : 'chip-bad'}" id="lp-left-${esc(lp.id)}">${left > 0 ? `Còn ${left}/${maxP} lượt nghe` : `🔒 Đã hết ${maxP} lượt nghe`}</span>
        </div>
        <div class="listen-controls">
          <button type="button" class="btn btn-primary btn-sm listen-btn${left <= 0 && !isPlaying ? ' locked' : ''}" data-action="exm-play-audio" data-pid="${esc(lp.id)}" ${(isPlaying || hasAnyPlaying || left <= 0) ? 'disabled' : ''}>
            ${isPlaying ? '🔊 Đang phát bài nghe…' : (left > 0 ? `▶ Nghe hội thoại (còn ${left}/${maxP} lượt)` : `🔒 Đã hết ${maxP} lượt nghe`)}
          </button>
          <span class="muted small" id="lp-status-${esc(lp.id)}">${isPlaying ? 'Đang phát…' : 'Lời thoại được ẩn trong lúc làm bài thi.'}</span>
        </div>
      </section>`;
    }

    function renderFrame() {
      const it = items[idx], q = it.q, sec = it.sec;
      const pts = it.customPts != null ? Math.round(it.customPts * 10) / 10 : q.points;
      const lesson = q.lesson != null ? q.lesson : q.lesson_ref;
      const answeredTotal = items.filter((_, k) => isItemDone(k)).length;
      const qOpen = !!(trState.all || trState.questions[q.id]);
      const qTrText = q.question_vi || q.prompt_vi;
      const lp = q.passage_ref ? listeningMap[q.passage_ref] : null;
      const hidePromptSpeak = ['accent_fix', 'short_writing', 'bio_writing', 'question_formulation', 'image_write'].includes(q.type) || sec.section_id === 'comprehension_orale';

      appEl.innerHTML = `<div class="exam-shell">
        <div class="exam-bar card">
          <div><div class="small muted">${esc(cfg.title)}</div><b>Câu ${idx + 1}/${items.length}</b> · <span class="muted small">Đã làm ${answeredTotal}/${items.length}</span></div>
          <div class="exam-bar-right"><span class="timer${secLeft <= 300 ? ' low' : ''}" id="exam-timer" aria-live="off">⏱ ${fmtTime(secLeft)}</span>
            <button type="button" class="btn btn-ghost btn-sm btn-translate-all${trState.all ? ' active' : ''}" id="exm-tr-all" data-action="exm-toggle-all-tr" aria-pressed="${trState.all}">🌐 ${trState.all ? 'Ẩn dịch toàn bộ' : 'Dịch toàn bộ đề'}</button>
            <button type="button" class="btn btn-primary btn-sm" data-action="exm-submit">Nộp bài</button>
            <button type="button" class="btn btn-ghost btn-sm" data-action="exm-quit">Thoát</button></div>
        </div>
        <div class="exam-layout">
          <div class="exam-main">
            ${lp ? renderListeningCard(lp) : ''}
            ${sec.reading_passage_fr ? `<details class="card passage-card" open><summary>📖 Bài đọc hiểu (${esc(sec.name_fr)})</summary>${sec.section_instruction_vi ? `<div class="tr-box${trState.all ? ' open' : ''}" data-tr-sec-instr="1"><div class="tr-box-inner"><div class="tr-card-body"><div class="tr-sec-note">📌 <b>Yêu cầu phần thi:</b> ${esc(sec.section_instruction_vi)}</div></div></div></div>` : ''}${formatPassages(sec.reading_passage_fr, sec.reading_passage_vi, trState.passages, trState.all)}</details>` : ''}
            <article class="q-card">
              <div class="q-meta">
                <div class="q-meta-chips"><span class="chip">${esc(sec.name_vi || sec.name_fr)}</span><span class="chip chip-soft">${pts} điểm · Leçon ${lesson} · ${esc(Grader.TYPE_LABELS[q.type] || q.type)}</span></div>
                <button type="button" class="btn-translate-toggle${qOpen ? ' active' : ''}" data-action="exm-toggle-q" data-qid="${esc(q.id)}" aria-expanded="${qOpen}">🌐 ${qOpen ? 'Ẩn dịch' : 'Dịch đề'}</button>
              </div>
              ${q.type !== 'bio_writing' ? C.renderQuestionVisual(q) : ''}
              <p class="q-fr fr-text">${esc(q.prompt_fr)}${hidePromptSpeak ? '' : ` <span class="speak-row">${speakBtns(gradeSpeech(q.prompt_fr))}</span>`}</p>
              <div class="tr-box${qOpen ? ' open' : ''}" data-tr-q="${esc(q.id)}"><div class="tr-box-inner"><div class="tr-card-body">
                ${sec.section_instruction_vi ? `<div class="tr-sec-note">📌 ${esc(sec.section_instruction_vi)}</div>` : ''}
                <p class="tr-q-text">🇻🇳 ${esc(qTrText)}</p>
              </div></div></div>
              <div id="qw-body" class="qw-body"></div>
            </article>
            <div class="exam-pager">
              <button type="button" class="btn btn-outline" data-action="exm-prev" ${idx === 0 ? 'disabled' : ''}>← Câu trước</button>
              <button type="button" class="btn btn-primary" data-action="exm-next" ${idx === items.length - 1 ? 'disabled' : ''}>Câu tiếp theo →</button>
            </div>
          </div>
          <aside class="card exam-nav"><h3>Bảng câu hỏi</h3><div class="qnav-grid">${items.map((_, k) =>
            `<button type="button" class="qnav-btn${k === idx ? ' active' : ''}${isItemDone(k) ? ' answered' : ''}" data-action="exm-jump" data-i="${k}">${k + 1}</button>`).join('')}</div>
            <p class="muted small">Màu xanh: đã trả lời · Viền đậm: đang xem.</p></aside>
        </div></div>`;
      syncCur(); renderBody();
    }

    actions['exm-play-audio'] = b => {
      const pid = b.getAttribute('data-pid');
      const lp = listeningMap[pid];
      if (!lp || audioState.playingId || (audioState.playsLeft[pid] || 0) <= 0) return;

      stopExamAudio();
      audioState.playsLeft[pid]--;
      audioState.playingId = pid;
      refreshAudioCardUI(pid, 'Đang phát hội thoại…');

      const finishPlayback = () => {
        audioState.audioEl = null;
        audioState.cancelTts = null;
        audioState.playingId = null;
        const leftNow = audioState.playsLeft[pid] || 0;
        refreshAudioCardUI(pid, leftNow > 0 ? `Đã phát xong lượt vừa rồi. Còn ${leftNow} lượt nghe.` : 'Đã dùng hết cả 3 lượt nghe.');
      };

      const startTtsFallback = () => {
        const totalLines = (lp.dialogue_lines || []).length;
        audioState.cancelTts = Speech.playDialogue(lp.dialogue_lines, {
          onLine: li => refreshAudioCardUI(pid, `Đang đọc lượt ${li + 1}/${totalLines}…`),
          onEnd: finishPlayback,
          onUnsupported: () => toast('Thiết bị không có giọng đọc — đang chạy bộ đếm mô phỏng lượt nghe.', 'info', 3000)
        });
      };

      if (lp.audio_src) {
        const aud = new Audio(lp.audio_src);
        audioState.audioEl = aud;
        aud.addEventListener('ended', finishPlayback);
        aud.addEventListener('error', () => {
          if (audioState.audioEl === aud) {
            audioState.audioEl = null;
            startTtsFallback();
          }
        });
        const p = aud.play();
        if (p && p.catch) {
          p.catch(() => {
            if (audioState.audioEl === aud) {
              audioState.audioEl = null;
              startTtsFallback();
            }
          });
        }
      } else {
        startTtsFallback();
      }
    };

    actions['exm-toggle-q'] = b => {
      const qid = b.getAttribute('data-qid');
      const curOpen = !!(trState.all || trState.questions[qid]);
      const nextOpen = !curOpen;
      if (trState.all && !nextOpen) trState.all = false;
      trState.questions[qid] = nextOpen;
      const box = $(`[data-tr-q="${qid}"]`);
      if (box) box.classList.toggle('open', nextOpen);
      applyTrBtnState(b, nextOpen);
      const allBtn = $('#exm-tr-all');
      if (allBtn && !trState.all) {
        allBtn.classList.remove('active');
        allBtn.setAttribute('aria-pressed', 'false');
        allBtn.textContent = '🌐 Dịch toàn bộ đề';
      }
    };
    actions['exm-toggle-passage'] = b => {
      const pk = b.getAttribute('data-pk');
      const curOpen = !!(trState.all || trState.passages[pk]);
      const nextOpen = !curOpen;
      if (trState.all && !nextOpen) trState.all = false;
      trState.passages[pk] = nextOpen;
      const box = $(`[data-tr-passage="${pk}"]`);
      if (box) box.classList.toggle('open', nextOpen);
      applyTrBtnState(b, nextOpen);
      const allBtn = $('#exm-tr-all');
      if (allBtn && !trState.all) {
        allBtn.classList.remove('active');
        allBtn.setAttribute('aria-pressed', 'false');
        allBtn.textContent = '🌐 Dịch toàn bộ đề';
      }
    };
    actions['exm-toggle-all-tr'] = b => {
      trState.all = !trState.all;
      if (!trState.all) { trState.passages = {}; trState.questions = {}; }
      b.classList.toggle('active', trState.all);
      b.setAttribute('aria-pressed', trState.all ? 'true' : 'false');
      b.textContent = trState.all ? '🌐 Ẩn dịch toàn bộ' : '🌐 Dịch toàn bộ đề';
      $$('[data-tr-q], [data-tr-passage], [data-tr-sec-instr]').forEach(el => el.classList.toggle('open', trState.all));
      $$('[data-action="exm-toggle-q"], [data-action="exm-toggle-passage"]').forEach(btn => applyTrBtnState(btn, trState.all));
    };

    function submit(auto) {
      if (submitted) return;
      const missed = items.filter((_, k) => !isItemDone(k)).length;
      if (!auto && missed > 0 && !confirm(`Bạn còn ${missed} câu chưa trả lời. Vẫn muốn nộp bài?`)) return;
      submitted = true;
      stopExamAudio();
      timers.forEach(clearInterval); timers = []; keyHandler = null; cur = null;

      let objScore = 0, bioAutoScore = 0;
      const secMap = {};
      const reviewed = items.map((it, k) => {
        const q = it.q, st = states[k], pts = it.customPts != null ? it.customPts : (q.points || 0);
        const sid = it.sec.section_id;
        if (!secMap[sid]) secMap[sid] = { id: sid, name: it.sec.name_vi || it.sec.name_fr, earned: 0, max: it.sec.max_points || 100 };
        if (q.type === 'short_writing') {
          return { q, st, pts, res: { status: 'MANUAL', score: 0, user: st.text, correct: '' }, earned: 0 };
        }
        if (q.type === 'bio_writing') {
          const bRes = Grader.gradeBioWriting(q, st.text);
          bioAutoScore = bRes.earned;
          secMap[sid].earned += bRes.earned;
          return { q, st, pts, res: bRes, earned: bRes.earned };
        }
        const ans = QW.answer(q, st);
        const res = isItemDone(k) ? Grader.grade(q, ans) : { status: 'INCORRECT', score: 0, user: '', correct: Grader.correctText(q), hint: 'Bạn bỏ trống câu này.' };
        const earned = pts * res.score;
        objScore += earned; secMap[sid].earned += earned;
        Grader.record(q, res, { source: 'exam', noXP: true });
        return { q, st, pts, res, earned };
      });

      Store.addXP(25);
      const totalRounded = Math.round(objScore + bioAutoScore);
      const examIdx = Store.addExam({
        examId: cfg.examId, mode: cfg.mode, title: cfg.title, date: Store.today(),
        score: totalRounded, maxScore: 100, objectiveScore: +objScore.toFixed(1), writingScore: +bioAutoScore.toFixed(1),
        sectionScores: Object.keys(secMap).reduce((m, k) => { m[k] = Math.round(pct(secMap[k].earned, secMap[k].max)); return m; }, {})
      });
      refreshHeader(); announceBadges();
      renderExamResult(cfg, reviewed, secMap, objScore, bioAutoScore, examIdx, listeningOrder);
    }

    function renderExamResult(cfg, reviewed, secMap, objScore, bioInitial, examIdx, listenList) {
      const bioItem = reviewed.find(r => r.q.type === 'bio_writing');
      const writingItem = reviewed.find(r => r.q.type === 'short_writing');
      let writingScore = bioItem ? bioInitial : 0;
      const objMax = bioItem ? 85 : (writingItem ? 80 : 100);
      const drawScore = () => {
        const total = Math.round(objScore + writingScore);
        const box = $('#exm-score-box');
        if (box) box.innerHTML = `<div class="summary-ring">${ringSVG(total, '/100')}</div>
          <div><h2>Kết quả ${esc(cfg.title)}</h2>
          <p class="lead">Tổng điểm: <b>${(objScore + writingScore).toFixed(1)}/100</b> · Quy đổi thang 20: <b>${((objScore + writingScore) / 5).toFixed(1)}/20</b> <span class="muted small">(Phần 1–4: ${objScore.toFixed(1)}/${objMax}${bioItem ? ` + Phần 5 Viết nhân vật: ${writingScore.toFixed(1)}/15` : ''})</span></p></div>`;
      };

      appEl.innerHTML = `
        <section class="card summary-head"><div id="exm-score-box" class="summary-flex"></div>
          <div class="sec-bars">${Object.keys(secMap).map(k => {
            const s = secMap[k], p = pct(s.earned, s.max);
            return `<div class="sec-row"><div class="sec-lbl"><span>${esc(s.name)}</span><b>${s.earned.toFixed(1)} / ${s.max}</b></div>${bar(p)}</div>`;
          }).join('')}</div>
          <div class="btn-row"><button type="button" class="btn btn-primary" data-action="exm-back">Quay lại Phòng thi</button><a class="btn btn-outline" href="#tools/mistakes">Mở Sổ tay lỗi sai</a><a class="btn btn-ghost" href="#analytics">Xem phân tích</a></div>
        </section>

        ${listenList && listenList.length ? `<section class="card">
          <h2>🎧 Lời thoại &amp; Bản dịch Phần Nghe hiểu (Transcript)</h2>
          <p class="muted small">Sau khi nộp bài, bạn có thể xem lời thoại đầy đủ và bấm nghe lại không giới hạn số lượt:</p>
          ${listenList.map((lp, li) => `<div class="transcript-box card-soft">
            <div class="passage-head"><b>${esc(lp.title_fr)}</b>
              <div class="rev-head-actions">${speakBtns(lp.transcript_fr)}<button type="button" class="btn-translate-toggle" data-action="rev-toggle-tr" data-tid="${esc(lp.id)}" aria-expanded="false">🌐 Dịch lời thoại</button></div></div>
            <p class="fr-text passage-txt">${esc(lp.transcript_fr).replace(/\n/g, '<br>')}</p>
            <div class="tr-box" data-rev-tr-box="${esc(lp.id)}"><div class="tr-box-inner"><div class="tr-card-body"><div class="tr-label">🇻🇳 Bản dịch tiếng Việt</div><p class="tr-q-text">${esc(lp.transcript_vi).replace(/\n/g, '<br>')}</p></div></div></div>
          </div>`).join('')}
        </section>` : ''}

        ${bioItem ? (() => {
          const wq = bioItem.q, br = bioItem.res, crits = br.criteria || [];
          return `<section class="card rubric-card">
            <div class="sec-title-row"><h2>🪪 Phần 5: Viết giới thiệu nhân vật — Chấm tự động (${br.earned}/15đ)</h2>
              <button type="button" class="btn-translate-toggle" data-action="rev-toggle-q" data-qid="${esc(wq.id)}" aria-expanded="false">🌐 Dịch đề</button></div>
            <div class="tr-box" data-rev-tr="${esc(wq.id)}"><div class="tr-box-inner"><div class="tr-card-body"><p class="tr-q-text">🇻🇳 ${esc(wq.question_vi || wq.prompt_vi)}</p></div></div></div>
            <div class="bio-card"><div class="bio-portrait">${C.renderQuestionVisual(wq)}</div>
              <div class="bio-card-info"><p class="muted small">Bài viết của bạn (${br.wordCount} từ — khuyến nghị 40–70 từ):</p>
                <div class="card-soft fr-text">${bioItem.st.text ? esc(bioItem.st.text).replace(/\n/g, '<br>') : '<i class="muted">(Bạn chưa viết nội dung)</i>'}</div></div></div>
            ${br.warnings && br.warnings.length ? `<div class="trap"><b>⚠ Lưu ý ngữ pháp &amp; dấu phát hiện được</b><ul>${br.warnings.map(w => `<li>${esc(w)}</li>`).join('')}</ul></div>` : ''}
            <div class="rubric-grid">${crits.map((c, ci) => `<div class="rubric-row">
              <div><b>${esc(c.name)}</b> <span class="chip chip-soft">Tối đa ${c.max_points}đ</span><div class="muted small">${esc(c.detail)}</div></div>
              <label class="rubric-inp"><input type="number" class="rub-val" data-max="${c.max_points}" min="0" max="${c.max_points}" step="0.5" value="${c.earned}"> / ${c.max_points}</label>
            </div>`).join('')}</div>
            <div class="btn-row"><button type="button" class="btn btn-outline btn-sm" data-action="exm-save-writing">Cập nhật điểm Phần 5 (<span id="rub-sum">${br.earned.toFixed(1)}</span>/15) nếu tự chỉnh</button></div>
            <details class="model-box" open><summary>📄 Bài viết mẫu hoàn chỉnh chuẩn A1 (Ngôi thứ 3)</summary>
              <p class="fr-text">${esc(wq.model_answer_fr)} ${speakBtns(wq.model_answer_fr)}</p>
              <p class="muted small">💡 ${esc(wq.explanation_vi)}</p></details>
          </section>`;
        })() : ''}

        <section class="card">
          <div class="sec-title-row"><h2>🔎 Đáp án &amp; Giải thích chi tiết</h2>
            <button type="button" class="btn btn-ghost btn-sm btn-translate-all" id="rev-tr-all" data-action="rev-toggle-all" aria-pressed="false">🌐 Dịch toàn bộ đề</button></div>
          <ol class="review-list">${reviewed.filter(r => r.q.type !== 'short_writing' && r.q.type !== 'bio_writing').map((r, ri) => {
            const stCls = r.res.status === 'EXACT' ? 'ok' : (r.res.status === 'ACCENT_WARNING' ? 'warn' : 'bad');
            const stTxt = r.res.status === 'EXACT' ? '✔ Đúng' : (r.res.status === 'ACCENT_WARNING' ? '⚠ Thiếu dấu (0.5×)' : '✘ Sai');
            return `<li class="rev-item ${stCls}">
              <div class="rev-head"><span class="chip chip-${stCls}">${stTxt}</span><div class="rev-head-actions"><span class="muted small">Câu ${ri + 1} · Leçon ${r.q.lesson != null ? r.q.lesson : r.q.lesson_ref} · ${r.earned.toFixed(1)}/${r.pts}đ</span><button type="button" class="btn-translate-toggle" data-action="rev-toggle-q" data-qid="${esc(r.q.id)}" aria-expanded="false">🌐 Dịch đề</button></div></div>
              <div class="rev-q">${r.q.given_answer_fr ? `<div class="muted small">Câu trả lời cho sẵn: <b class="fr-text">${esc(r.q.given_answer_fr)}</b></div>` : ''}<span class="fr-text">${esc(r.q.prompt_fr)}</span></div>
              ${C.renderQuestionVisual(r.q)}
              <div class="tr-box" data-rev-tr="${esc(r.q.id)}"><div class="tr-box-inner"><div class="tr-card-body"><p class="tr-q-text">🇻🇳 ${esc(r.q.question_vi || r.q.prompt_vi)}</p></div></div></div>
              <div class="rev-ans">Bạn trả lời: <b class="fr-text">${esc(r.res.user || '—')}</b>${r.res.status !== 'EXACT' ? ` · Đáp án chuẩn: <b class="fr-text c-ok">${esc(r.res.correct)}</b>` : ''}</div>
              ${r.q.type === 'question_formulation' && r.q.accepted_variants ? `<div class="muted small">Các cách đặt câu hỏi chấp nhận: <span class="fr-text">${esc(r.q.accepted_variants.join(' | '))}</span></div>` : ''}
              ${r.res.hint ? `<div class="fb-hint">👉 ${esc(r.res.hint)}</div>` : ''}
              ${r.q.explanation_vi ? `<div class="muted small">💡 ${esc(r.q.explanation_vi)}</div>` : ''}
            </li>`;
          }).join('')}</ol>
        </section>`;

      let revAll = false;
      actions['rev-toggle-q'] = b => {
        const qid = b.getAttribute('data-qid');
        const box = $(`[data-rev-tr="${qid}"]`);
        const open = box ? box.classList.toggle('open') : false;
        applyTrBtnState(b, open);
      };
      actions['rev-toggle-tr'] = b => {
        const tid = b.getAttribute('data-tid');
        const box = $(`[data-rev-tr-box="${tid}"]`);
        const open = box ? box.classList.toggle('open') : false;
        b.classList.toggle('active', open);
        b.setAttribute('aria-expanded', open ? 'true' : 'false');
        b.textContent = open ? '🌐 Ẩn dịch' : '🌐 Dịch lời thoại';
      };
      actions['rev-toggle-all'] = b => {
        revAll = !revAll;
        b.classList.toggle('active', revAll);
        b.setAttribute('aria-pressed', revAll ? 'true' : 'false');
        b.textContent = revAll ? '🌐 Ẩn dịch toàn bộ' : '🌐 Dịch toàn bộ đề';
        $$('[data-rev-tr]').forEach(el => el.classList.toggle('open', revAll));
        $$('[data-action="rev-toggle-q"]').forEach(btn => applyTrBtnState(btn, revAll));
      };

      drawScore();
      if (bioItem) {
        const calcRub = () => {
          let s = 0;
          $$('.rub-val').forEach(inp => { const mx = +inp.getAttribute('data-max'); let v = Math.max(0, Math.min(mx, parseFloat(inp.value) || 0)); s += v; });
          const rs = $('#rub-sum'); if (rs) rs.textContent = s.toFixed(1);
          return s;
        };
        $$('.rub-val').forEach(inp => inp.addEventListener('input', calcRub));
        actions['exm-save-writing'] = () => {
          writingScore = calcRub();
          const newTotal = Math.round(objScore + writingScore);
          const sc = Object.assign({}, Store.examHistory()[examIdx].sectionScores, { production_ecrite_bio: Math.round(pct(writingScore, 15)) });
          Store.updateExam(examIdx, { writingScore: +writingScore.toFixed(1), score: newTotal, sectionScores: sc });
          drawScore(); announceBadges();
          toast(`Đã cập nhật điểm Phần 5 (${writingScore.toFixed(1)}/15) → Tổng ${newTotal}/100`, 'success');
        };
      }
      window.scrollTo(0, 0);
    }

    actions['exm-back'] = () => { stopExamAudio(); viewExam(); };
    actions['exm-prev'] = () => { if (idx > 0) { stopExamAudio(); idx--; renderFrame(); window.scrollTo(0, 0); } };
    actions['exm-next'] = () => { if (idx < items.length - 1) { stopExamAudio(); idx++; renderFrame(); window.scrollTo(0, 0); } };
    actions['exm-jump'] = b => { stopExamAudio(); idx = +b.getAttribute('data-i'); renderFrame(); window.scrollTo(0, 0); };
    actions['exm-submit'] = () => submit(false);
    actions['exm-quit'] = () => { if (confirm('Thoát bài thi hiện tại? Kết quả chưa nộp sẽ không được lưu.')) { stopExamAudio(); viewExam(); } };
    keyHandler = e => { if (widgetKey(e)) e.preventDefault(); };

    timers.push(setInterval(() => {
      if (submitted) return;
      secLeft--;
      const el = $('#exam-timer');
      if (el) { el.textContent = '⏱ ' + fmtTime(secLeft); el.classList.toggle('low', secLeft <= 300); }
      if (secLeft <= 0) { toast('Hết giờ! Hệ thống tự động nộp bài.', 'warn'); submit(true); }
    }, 1000));

    renderFrame();
  }

  /* =====================================================================
   * 8. GÓC CÔNG CỤ NHANH (#tools/:subtab)
   * ===================================================================== */
  const VERBS = [
    { id: 'etre', name: 'être', meaning: 'thì, là, ở (L1, L5)', rows: [['je', 'suis'], ['tu', 'es'], ['il / elle', 'est'], ['nous', 'sommes'], ['vous', 'êtes'], ['ils / elles', 'sont']] },
    { id: 'avoir', name: 'avoir', meaning: 'có / nói tuổi (L3, L6)', rows: [["j'", 'ai'], ['tu', 'as'], ['il / elle', 'a'], ['nous', 'avons'], ['vous', 'avez'], ['ils / elles', 'ont']] },
    { id: 'sappeler', name: "s'appeler", meaning: 'tên là (L1 — số ít + vous)', rows: [['je', "m'appelle"], ['tu', "t'appelles"], ['il / elle', "s'appelle"], ['vous', 'vous appelez']] },
    { id: 'aller', name: 'aller', meaning: 'đi / hỏi thăm sức khỏe (L3 — số ít + vous)', rows: [['je', 'vais'], ['tu', 'vas'], ['il / elle', 'va'], ['vous', 'allez']] },
    { id: 'habiter', name: 'habiter', meaning: 'sống, cư trú (nhóm 1, L2)', rows: [["j'", 'habite'], ['tu', 'habites'], ['il / elle', 'habite'], ['nous', 'habitons'], ['vous', 'habitez'], ['ils / elles', 'habitent']] },
    { id: 'parler', name: 'parler', meaning: 'nói ngôn ngữ (nhóm 1, L3)', rows: [['je', 'parle'], ['tu', 'parles'], ['il / elle', 'parle'], ['nous', 'parlons'], ['vous', 'parlez'], ['ils / elles', 'parlent']] },
    { id: 'aimer', name: 'aimer', meaning: 'thích, yêu thích (nhóm 1, L4)', rows: [["j'", 'aime'], ['tu', 'aimes'], ['il / elle', 'aime'], ['nous', 'aimons'], ['vous', 'aimez'], ['ils / elles', 'aiment']] },
    { id: 'porter', name: 'porter', meaning: 'mặc, đeo, mang (nhóm 1, L6)', rows: [['je', 'porte'], ['tu', 'portes'], ['il / elle', 'porte'], ['nous', 'portons'], ['vous', 'portez'], ['ils / elles', 'portent']] }
  ];
  let toolsState = { verbId: 'etre', numMode: 'write', numVal: 21, phonePairs: ['01', '42', '31', '17', '69'] };

  function viewTools(sub) {
    const tabs = [['verbs', '🔤 Chia động từ'], ['numbers', '🔢 Số 1–69 & Điện thoại'], ['mistakes', `🩹 Sổ tay lỗi sai (${Store.getMistakes().length})`]];
    if (!tabs.some(t => t[0] === sub)) sub = 'verbs';
    appEl.innerHTML = `
      <header class="page-head tools-head"><div><h1>🧰 Góc Công Cụ Nhanh</h1><p class="lead">Tra cứu chia động từ, luyện phản xạ số 1–69 / số điện thoại và vá lỗ hổng từ Sổ tay lỗi sai.</p></div>
        <button type="button" class="btn btn-outline" data-action="tl-print-handbook">🖨 In Sổ tay Ngữ pháp &amp; Từ vựng L0–L6</button></header>
      <div class="tabs" role="tablist">${tabs.map(t => `<a role="tab" class="tab${t[0] === sub ? ' active' : ''}" href="#tools/${t[0]}">${t[1]}</a>`).join('')}</div>
      <div id="tools-body"></div>`;
    actions['tl-print-handbook'] = () => renderPrintableHandbook();
    ({ verbs: toolVerbs, numbers: toolNumbers, mistakes: toolMistakes }[sub])($('#tools-body'));
  }

  /* ---------- Chế độ In / Lưu PDF: Đề thi thử & Sổ tay L0–L6 ---------- */
  function renderPrintableExam(ex) {
    const printQ = (q, idx) => {
      let body = '';
      const vis = q.type !== 'bio_writing' ? C.renderQuestionVisual(q) : '';
      if (q.type === 'mcq' && q.options) {
        body = `<div class="p-opts">${q.options.map((o, k) => `<span>☐ ${String.fromCharCode(65 + k)}. ${esc(o)}</span>`).join('')}</div>`;
      } else if (q.type === 'true_false') {
        body = `<div class="p-opts"><span>☐ Vrai (Đúng)</span><span>☐ Faux (Sai)</span></div>`;
      } else if (q.type === 'question_formulation') {
        body = `<div class="p-given"><i>Câu trả lời cho sẵn:</i> <b>${esc(q.given_answer_fr || '')}</b></div><div class="p-line">Câu hỏi của bạn: _______________________________________________________</div>`;
      } else if (q.type === 'bio_writing') {
        const crit = (q.writing_rubric && q.writing_rubric.criteria) || [];
        const rows = q.profile_card ? Object.keys(q.profile_card).map(k => `<span><b>${esc(k)}:</b> ${esc(q.profile_card[k])}</span>`).join(' · ') : '';
        body = `<div class="bio-card">${C.renderQuestionVisual(q)}<div class="p-bio-meta">${rows}</div></div>` +
          `<div class="p-lines">${'<div class="p-line">&nbsp;</div>'.repeat(6)}</div>` +
          (crit.length ? `<div class="p-rubric"><b>Rubric chấm điểm (15đ):</b> ${crit.map(c => `${esc(c.name)} (${c.max_points}đ)`).join(' · ')}</div>` : '');
      } else if (q.type === 'matching' && q.pairs) {
        const rights = shuffle(q.pairs.map(p => p.right));
        body = `<div class="p-match"><div>${q.pairs.map((p, k) => `<div>${k + 1}. ${esc(p.left)}</div>`).join('')}</div><div>${rights.map((r, k) => `<div>${String.fromCharCode(97 + k)}. ${esc(r)}</div>`).join('')}</div></div><div class="p-line">Trả lời: ________________________________________________</div>`;
      } else if (q.type === 'ordering' && q.items_in_correct_order) {
        const mixed = shuffle(q.items_in_correct_order);
        body = `<div class="p-order">${mixed.map((it, k) => `<div>(${String.fromCharCode(97 + k)}) ${esc(it)}</div>`).join('')}</div><div class="p-line">Thứ tự đúng: _____ → _____ → _____ → _____</div>`;
      } else if (q.type === 'short_writing') {
        const crit = (q.writing_rubric && q.writing_rubric.criteria) || [];
        body = `<div class="p-lines">${'<div class="p-line">&nbsp;</div>'.repeat(7)}</div>` +
          (crit.length ? `<div class="p-rubric"><b>Rubric chấm điểm (20đ):</b> ${crit.map(c => `${esc(c.name)} (${c.max_points}đ)`).join(' · ')}</div>` : '');
      } else {
        body = `<div class="p-line">Đáp án: ______________________________________________________________</div>`;
      }
      return `<div class="p-q"><div class="p-q-head"><b>Câu ${idx + 1}</b> <span>(${q.points}đ — Leçon ${q.lesson_ref})</span></div>
        <div class="p-q-vi">${esc(q.prompt_vi)}</div><div class="p-q-fr">${esc(q.prompt_fr)}</div>${vis}${body}</div>`;
    };

    appEl.innerHTML = `
      <div class="no-print card print-toolbar">
        <div><b>🖨 Xem trước bản in A4</b> — Bấm nút bên phải hoặc nhấn <kbd>Ctrl</kbd>+<kbd>P</kbd> (chọn "Save as PDF").</div>
        <div class="btn-row"><button type="button" class="btn btn-primary" data-action="pr-now">🖨 In / Lưu PDF ngay</button>
          <button type="button" class="btn btn-outline" data-action="pr-back">← Quay lại Phòng thi</button></div>
      </div>
      <article class="print-sheet card">
        <header class="print-header">
          <div><h1>${esc(ex.title)}</h1><p>Giáo trình: <i>Le Nouveau Taxi! 1</i> (Leçon 0 – Leçon 6) · Thời gian: ${ex.duration_minutes} phút · Tổng điểm: ${ex.total_points}</p></div>
          <div class="print-student"><div>Họ tên: ____________________________</div><div>Ngày: ____/____/202__ · Điểm: _____ / 100</div></div>
        </header>
        ${ex.sections.map(sec => `<section class="print-sec">
          <h2>${esc(sec.name_fr)} <small>(${esc(sec.name_vi)})</small></h2>
          ${sec.listening_passages ? `<div class="print-passage"><i>Phần Nghe hiểu gồm ${sec.listening_passages.length} bài nghe (mỗi bài nghe tối đa 3 lần trực tiếp trên Web App):</i> ${sec.listening_passages.map(p => esc(p.title_fr)).join(' · ')}</div>` : ''}
          ${sec.reading_passage_fr ? `<div class="print-passage">${esc(sec.reading_passage_fr).replace(/\n/g, '<br>')}</div>` : ''}
          ${sec.questions.map((q, qi) => printQ(q, qi)).join('')}
        </section>`).join('')}
      </article>`;
    actions['pr-now'] = () => window.print();
    actions['pr-back'] = () => viewExam();
    window.scrollTo(0, 0);
  }

  function renderPrintableHandbook() {
    appEl.innerHTML = `
      <div class="no-print card print-toolbar">
        <div><b>🖨 Sổ tay Ôn tập Tiếng Pháp A1 (Leçon 0 – Leçon 6)</b> — Sẵn sàng in A4 hoặc lưu PDF.</div>
        <div class="btn-row"><button type="button" class="btn btn-primary" data-action="pr-now">🖨 In / Lưu PDF ngay</button>
          <button type="button" class="btn btn-outline" data-action="pr-back">← Quay lại Công cụ</button></div>
      </div>
      <article class="print-sheet card">
        <header class="print-header">
          <div><h1>Sổ tay Ôn thi Tiếng Pháp Cơ bản A1 (Leçon 0 – Leçon 6)</h1><p>Tổng hợp Ngữ pháp cốt lõi, Bảng chia động từ &amp; 166 Từ vựng chuẩn <i>Le Nouveau Taxi! 1</i></p></div>
        </header>
        <section class="print-sec">
          <h2>Bảng chia 8 Động từ cốt lõi (Présent de l'indicatif)</h2>
          <div class="print-verbs">${VERBS.map(v => `<div class="p-verb-box"><b>${esc(v.name)}</b> <small>(${esc(v.meaning)})</small><ul>${v.rows.map(r => `<li>${esc(r[0])} <b>${esc(r[1])}</b></li>`).join('')}</ul></div>`).join('')}</div>
        </section>
        ${LESSON_IDS.map(id => {
          const L = Data.lessons[id];
          return `<section class="print-sec print-lesson">
            <h2>Leçon ${id} : ${esc(stripLessonPrefix(L.title_fr))} — <small>${esc(L.title_vi)}</small></h2>
            ${L.grammar_points.map(g => `<div class="p-gram"><b>${esc(g.title_fr)}</b> (${esc(g.title_vi)})<p>${esc(g.rule_vi)}</p>
              ${g.common_trap_vi ? `<div class="p-trap"><b>⚠ Bẫy thi:</b> ${esc(g.common_trap_vi)}</div>` : ''}
              <div class="p-exs">${g.examples.map(x => `<span><i>${esc(x.fr)}</i> (${esc(x.vi)})</span>`).join(' · ')}</div></div>`).join('')}
            <table class="tbl print-vtbl"><thead><tr><th>Tiếng Pháp</th><th>Giống</th><th>IPA</th><th>Nghĩa tiếng Việt</th></tr></thead>
              <tbody>${L.vocabulary.map(v => `<tr><td><b>${esc(v.term_fr)}</b></td><td>${esc(v.gender || '—')}</td><td>${esc(v.ipa || '')}</td><td>${esc(v.meaning_vi)}</td></tr>`).join('')}</tbody>
            </table>
          </section>`;
        }).join('')}
      </article>`;
    actions['pr-now'] = () => window.print();
    actions['pr-back'] = () => viewTools('verbs');
    window.scrollTo(0, 0);
  }

  function toolVerbs(el) {
    let drill = null;
    const pickDrill = () => {
      const v = rand(VERBS), r = rand(v.rows), pron = r[0].split('/')[0].trim();
      const prompt = (pron === "j'" ? "j'" : pron + ' ') + '___';
      drill = { v, pron, form: r[1], prompt };
    };
    const render = () => {
      const v = VERBS.find(x => x.id === toolsState.verbId) || VERBS[0];
      if (!drill) pickDrill();
      el.innerHTML = `
        <section class="card">
          <div class="chip-row">${VERBS.map(x => `<button type="button" class="chip-btn${x.id === v.id ? ' active' : ''}" data-action="tv-pick" data-id="${x.id}">${esc(x.name)}</button>`).join('')}</div>
          <h2 class="fr-title">${esc(v.name)} <span class="muted small">— ${esc(v.meaning)}</span></h2>
          <table class="tbl verb-tbl"><tbody>${v.rows.map(r => {
            const full = (r[0].endsWith("'") ? r[0] : r[0].split('/')[0].trim() + ' ') + r[1];
            return `<tr><td class="pron">${esc(r[0])}</td><td class="fr-text"><b>${esc(r[1])}</b></td><td class="speak-cell">${speakBtns(full)}</td></tr>`;
          }).join('')}</tbody></table>
        </section>
        <section class="card">
          <h2>⚡ Luyện chia động từ nhanh</h2>
          <p class="q-fr fr-text">${esc(drill.prompt)} <span class="muted small">(${esc(drill.v.name)})</span></p>
          ${C.accentBar('tv-in')}
          <div class="inline-row"><input id="tv-in" class="txt fr-text" type="text" placeholder="Gõ dạng chia đúng (chỉ phần động từ)…" autocomplete="off" autocapitalize="off">
            <button type="button" class="btn btn-primary" data-action="tv-check">Kiểm tra</button>
            <button type="button" class="btn btn-outline" data-action="tv-next">Câu khác →</button></div>
          <div id="tv-fb" aria-live="polite"></div>
        </section>`;
    };
    actions['tv-pick'] = b => { toolsState.verbId = b.getAttribute('data-id'); render(); };
    actions['tv-next'] = () => { pickDrill(); render(); const i = $('#tv-in'); if (i) i.focus(); };
    actions['tv-check'] = () => {
      const val = ($('#tv-in') || {}).value || ''; if (!val.trim()) return;
      const q = { id: 'drill_' + drill.v.id, type: 'fill_blank', skill_tag: drill.v.id === 'etre' || drill.v.id === 'avoir' ? 'conj_etre_avoir' : 'conj_sappeler_aller', answer: drill.form, accepted_variants: [] };
      const res = Grader.grade(q, val);
      const fb = $('#tv-fb');
      if (res.status === 'EXACT') { Store.addXP(5); refreshHeader(); fb.innerHTML = `<div class="inline-fb ok">✔ Chính xác! <b class="fr-text">${esc(drill.form)}</b> (+5 XP)</div>`; }
      else if (res.status === 'ACCENT_WARNING') fb.innerHTML = `<div class="inline-fb warn">⚠ ${esc(res.hint)}</div>`;
      else fb.innerHTML = `<div class="inline-fb bad">✘ Chưa đúng. Đáp án: <b class="fr-text">${esc(drill.form)}</b></div>`;
    };
    keyHandler = e => { if (e.key === 'Enter' && document.activeElement && document.activeElement.id === 'tv-in') { e.preventDefault(); actions['tv-check'](); } };
    render();
  }

  function genPhone() {
    const first = rand(['01', '06', '04']);
    const rest = [0, 1, 2, 3].map(() => String(10 + Math.floor(Math.random() * 60))); // 10..69 (phạm vi L0-L6)
    return [first].concat(rest);
  }
  function phoneSpeech(pairs) {
    return pairs.map(p => p[0] === '0' ? 'zéro ' + Grader.numberToFrench(parseInt(p[1], 10)) : Grader.numberToFrench(parseInt(p, 10))).join(', ');
  }

  function toolNumbers(el) {
    const newNum = () => {
      const specials = [21, 31, 41, 51, 61];
      toolsState.numVal = Math.random() < 0.35 ? rand(specials) : (1 + Math.floor(Math.random() * 69));
    };
    const render = () => {
      const m = toolsState.numMode, n = toolsState.numVal, frNum = Grader.numberToFrench(n);
      const pairs = toolsState.phonePairs, pStr = pairs.join(' '), pSp = phoneSpeech(pairs);
      el.innerHTML = `
        <section class="card">
          <div class="room-toolbar"><div class="seg">
            <button type="button" class="seg-btn${m === 'write' ? ' active' : ''}" data-action="tn-mode" data-v="write">Số 1–69 (Nhìn số → viết chữ)</button>
            <button type="button" class="seg-btn${m === 'listen' ? ' active' : ''}" data-action="tn-mode" data-v="listen">Nghe số 1–69 → gõ chữ số</button>
            <button type="button" class="seg-btn${m === 'phone' ? ' active' : ''}" data-action="tn-mode" data-v="phone">Nghe số điện thoại (5 cặp)</button>
          </div></div>
          ${m === 'write' ? `
            <p class="muted">Viết số sau bằng chữ tiếng Pháp (lưu ý <code>et</code> ở 21/31/41/51/61 và dấu gạch nối <code>-</code> ở các số ghép khác):</p>
            <div class="num-big">${n} <span class="speak-row">${speakBtns(frNum)}</span></div>
            ${C.accentBar('tn-in')}
            <div class="inline-row"><input id="tn-in" class="txt fr-text" type="text" placeholder="Ví dụ: vingt et un / quarante-huit…" autocomplete="off" autocapitalize="off">
              <button type="button" class="btn btn-primary" data-action="tn-check">Kiểm tra</button><button type="button" class="btn btn-outline" data-action="tn-next">Số khác →</button></div>`
          : m === 'listen' ? `
            <p class="muted">Bấm nghe rồi gõ chữ số tương ứng (1–69):</p>
            <div class="speak-row big">${speakBtns(frNum)} <button type="button" class="btn btn-ghost btn-sm" data-action="tn-reveal">👁 Xem chữ</button></div>
            <p id="tn-hint" class="fr-text muted hidden">${esc(frNum)}</p>
            <div class="inline-row"><input id="tn-in" class="txt" type="text" inputmode="numeric" placeholder="Gõ chữ số (vd: 48)…">
              <button type="button" class="btn btn-primary" data-action="tn-check">Kiểm tra</button><button type="button" class="btn btn-outline" data-action="tn-next">Số khác →</button></div>`
          : `
            <p class="muted">Nghe số điện thoại kiểu Pháp (5 cặp số, mỗi cặp từ 01 đến 69) và gõ lại 10 chữ số:</p>
            <div class="speak-row big">${speakBtns(pSp)} <button type="button" class="btn btn-ghost btn-sm" data-action="tn-reveal">👁 Xem cách đọc</button></div>
            <p id="tn-hint" class="fr-text muted hidden">${esc(pSp)}</p>
            <div class="inline-row"><input id="tn-in" class="txt" type="text" inputmode="numeric" placeholder="Ví dụ: 01 42 31 17 69">
              <button type="button" class="btn btn-primary" data-action="tn-check">Kiểm tra</button><button type="button" class="btn btn-outline" data-action="tn-next">Số mới →</button></div>`}
          <div id="tn-fb" aria-live="polite"></div>
        </section>`;
    };
    actions['tn-mode'] = b => { toolsState.numMode = b.getAttribute('data-v'); render(); };
    actions['tn-reveal'] = () => { const h = $('#tn-hint'); if (h) h.classList.toggle('hidden'); };
    actions['tn-next'] = () => { if (toolsState.numMode === 'phone') toolsState.phonePairs = genPhone(); else newNum(); render(); const i = $('#tn-in'); if (i) i.focus(); };
    actions['tn-check'] = () => {
      const val = ($('#tn-in') || {}).value || ''; if (!val.trim()) return;
      const m = toolsState.numMode, fb = $('#tn-fb');
      let q;
      if (m === 'write') q = { id: 'num_w', type: 'fill_blank', skill_tag: 'numbers_1_69', answer: Grader.numberToFrench(toolsState.numVal), accepted_variants: [] };
      else if (m === 'listen') q = { id: 'num_l', type: 'fill_blank', skill_tag: 'numbers_1_69', answer: String(toolsState.numVal), accepted_variants: [] };
      else { const ps = toolsState.phonePairs.join(' '); q = { id: 'num_p', type: 'fill_blank', skill_tag: 'numbers_1_69', answer: ps, accepted_variants: [ps.replace(/\s+/g, ''), ps.replace(/\s+/g, '.')] }; }
      const res = Grader.grade(q, val);
      if (res.status === 'EXACT') { Store.addXP(5); refreshHeader(); fb.innerHTML = `<div class="inline-fb ok">✔ Chính xác! <b class="fr-text">${esc(res.correct)}</b> (+5 XP)</div>`; }
      else if (res.status === 'ACCENT_WARNING') fb.innerHTML = `<div class="inline-fb warn">⚠ ${esc(res.hint)}</div>`;
      else fb.innerHTML = `<div class="inline-fb bad">✘ Chưa đúng. Đáp án: <b class="fr-text">${esc(res.correct)}</b>${res.hint ? `<br><span class="small">👉 ${esc(res.hint)}</span>` : ''}</div>`;
    };
    keyHandler = e => { if (e.key === 'Enter' && document.activeElement && document.activeElement.id === 'tn-in') { e.preventDefault(); actions['tn-check'](); } };
    render();
  }

  function toolMistakes(el) {
    const mistakes = Store.getMistakes(), groups = Store.mistakesByTag();
    if (!mistakes.length) {
      el.innerHTML = `<section class="card summary"><h2>🎉 Sổ tay lỗi sai đang trống!</h2><p class="muted">Mọi câu bạn làm sai trong bài học hoặc đề thi thử sẽ tự động được gom vào đây để ôn lại.</p><a class="btn btn-primary" href="#dashboard">Về Dashboard</a></section>`;
      return;
    }
    const retryable = mistakes.map(m => Data.qIndex.get(m.questionId)).filter(Boolean);
    el.innerHTML = `
      <section class="card"><div class="vocab-head"><div><h2>🩹 Sổ tay Lỗi sai (${mistakes.length} câu cần vá)</h2>
        <p class="muted small">Làm đúng lại một câu sẽ tự động gỡ câu đó khỏi sổ tay.</p></div>
        <button type="button" class="btn btn-primary" data-action="mk-all" ${retryable.length ? '' : 'disabled'}>Luyện lại tất cả câu sai (${retryable.length})</button></div></section>
      ${groups.map(g => {
        const rev = Grader.SKILL_REVIEW_LESSON[g.tag] || [0];
        return `<section class="card">
          <div class="vocab-head"><div><h3>${esc(Grader.skillLabel(g.tag))}</h3><span class="muted small">Ôn lý thuyết: ${rev.map(l => `<a href="#lesson/${l}/grammar">Leçon ${l}</a>`).join(', ')}</span></div>
            <span class="chip chip-warn">${g.items.length} câu · ${g.total} lần sai</span></div>
          <ul class="mistake-list">${g.items.map(m => {
            const q = Data.qIndex.get(m.questionId);
            return `<li class="mistake-item"><div>
              <div class="fr-text">${esc(q ? q.prompt_fr : m.questionId)}</div>
              <div class="small"><span class="c-bad">Sai: ${esc(m.wrongAnswer || '—')}</span> · <span class="c-ok">Đúng: <b class="fr-text">${esc(m.correctAnswer)}</b></span> · <span class="muted">Sai ${m.count} lần</span></div>
            </div><div class="btn-row">
              ${q ? `<button type="button" class="btn btn-outline btn-sm" data-action="mk-one" data-id="${esc(m.questionId)}">Luyện câu này</button>` : ''}
              <button type="button" class="btn btn-ghost btn-sm" data-action="mk-del" data-id="${esc(m.questionId)}">✔ Đã nắm</button>
            </div></li>`;
          }).join('')}</ul></section>`;
      }).join('')}`;

    actions['mk-all'] = () => createRunner({ el, list: retryable, exitLabel: 'Về Sổ tay lỗi sai', onExit: () => route() });
    actions['mk-one'] = b => { const q = Data.qIndex.get(b.getAttribute('data-id')); if (q) createRunner({ el, list: [q], exitLabel: 'Về Sổ tay lỗi sai', onExit: () => route() }); };
    actions['mk-del'] = b => { Store.resolveMistake(b.getAttribute('data-id')); toast('Đã đánh dấu nắm vững câu này!', 'success'); route(); };
  }

  /* =====================================================================
   * 9. BÁO CÁO TIẾN ĐỘ & NHẬN XÉT (#analytics)
   * ===================================================================== */
  function viewAnalytics() {
    const rd = Store.computeReadiness(), stats = Store.skillStats(), groups = Store.mistakesByTag(), hist = Store.examHistory();
    const pillars = Grader.PILLARS.map(p => {
      let att = 0, sc = 0;
      p.tags.forEach(t => { if (stats[t]) { att += stats[t].attempts || 0; sc += stats[t].score || 0; } });
      return { id: p.id, label: p.label, att, pct: att ? Math.round(100 * sc / att) : 0 };
    });
    const lessons = LESSON_IDS.map(i => ({ i, ...Store.lessonInfo(i) }));
    const strengths = lessons.filter(l => l.mastery >= 60).sort((a, b) => b.mastery - a.mastery).slice(0, 3);
    const strongPillars = pillars.filter(p => p.att >= 3 && p.pct >= 75).sort((a, b) => b.pct - a.pct).slice(0, 3);
    const weaknesses = groups.slice(0, 3);
    const advice = {
      foundation: 'Nên học kỹ lại Lý thuyết & Flashcard ở những bài có mastery < 50% trước khi làm đề thi thử.',
      progress: 'Đã nắm khung cơ bản L0–L6. Tập trung vá top lỗ hổng bên dưới và làm kiểm tra 15 phút.',
      ready: 'Kiến thức khá vững! Duy trì ôn thẻ Flashcard SRS mỗi ngày và rà lỗi dấu tiếng Pháp.',
      excellent: 'Rất xuất sắc! Duy trì phản xạ 10 phút/ngày với đề thi thử và luyện nghe số/nối âm.'
    }[rd.band.id];

    appEl.innerHTML = `
      <header class="page-head"><h1>📈 Báo cáo Tiến độ &amp; Nhận xét</h1><p class="lead">Phân tích năng lực theo 5 trụ cột, 7 bài học và nhận xét cá nhân hóa.</p></header>

      <section class="card analytics-top">
        <div class="stat-ring">${ringSVG(rd.score)}</div>
        <div class="analytics-meta">
          <h2>Exam Readiness: ${rd.score}/100 <span class="chip band-${rd.band.id}">${esc(rd.band.label)}</span></h2>
          <p>${esc(advice)}</p>
          <div class="chips">
            <span class="chip">Mastery TB (40%): ${rd.avgMastery}%</span>
            <span class="chip">Thi thử (35%): ${rd.hasMock ? rd.mock + '/100' : 'Chưa thi'}</span>
            <span class="chip">Tỉ lệ vá lỗi (15%): ${rd.resolutionRate}%</span>
            <span class="chip">Đều đặn (10%): ${rd.consistency}%</span>
          </div>
        </div>
      </section>

      <div class="two-col">
        <section class="card">
          <h2>🏛 5 Trụ cột Năng lực</h2>
          <div class="pillar-list">${pillars.map(p => `<div class="sec-row">
            <div class="sec-lbl"><span>${esc(p.label)}</span><span>${p.att ? `<b>${p.pct}%</b> (${p.att} lượt)` : '<span class="muted">Chưa có dữ liệu</span>'}</span></div>
            ${bar(p.pct, p.att ? masteryClass(p.pct) : 'low')}
          </div>`).join('')}</div>
        </section>
        <section class="card">
          <h2>🗺 Bản đồ Năng lực từng Leçon (L0–L6)</h2>
          <div class="pillar-list">${lessons.map(l => `<div class="sec-row">
            <div class="sec-lbl"><a href="#lesson/${l.i}"><b>Leçon ${l.i}</b> · ${esc(stripLessonPrefix(Data.lessons[l.i].title_fr))}</a><b>${l.mastery}%</b></div>
            ${bar(l.mastery)}
          </div>`).join('')}</div>
        </section>
      </div>

      <section class="card">
        <h2>🧑‍🏫 Nhận xét Cá nhân hóa</h2>
        <div class="two-col">
          <div><h3>🌟 Điểm mạnh</h3>
            ${strengths.length || strongPillars.length ? `<ul class="tips">
              ${strengths.map(s => `<li><b>Leçon ${s.i}</b> đạt mastery <b>${s.mastery}%</b> (${s.attempted}/${s.total} bài tập).</li>`).join('')}
              ${strongPillars.map(p => `<li>Trụ cột <b>${esc(p.label)}</b> đạt độ chính xác <b>${p.pct}%</b>.</li>`).join('')}
            </ul>` : '<p class="muted">Hãy hoàn thành vài bài tập hoặc Flashcard để hệ thống ghi nhận điểm mạnh của bạn.</p>'}
          </div>
          <div><h3>⚠ Top lỗ hổng cần vá</h3>
            ${weaknesses.length ? `<ul class="tips">${weaknesses.map(w => {
              const ex = w.items[0];
              return `<li><b>${esc(Grader.skillLabel(w.tag))}</b> (${w.total} lần sai) — Vd câu vừa sai: <i class="fr-text">${esc(ex.wrongAnswer || '—')}</i> → đúng: <b class="fr-text">${esc(ex.correctAnswer)}</b></li>`;
            }).join('')}</ul>` : '<p class="ok-text">Chưa phát hiện lỗ hổng nào trong Sổ tay lỗi sai! 🎉</p>'}
          </div>
        </div>
        <h3>🎯 3 Hành động ưu tiên tiếp theo</h3>
        <div class="suggest-list">${buildSuggestions().map((s, k) => `<a class="suggest" href="${s.href}"><span class="suggest-n">${k + 1}</span><span class="suggest-ico">${s.icon}</span><span><b>${esc(s.title)}</b><br><span class="muted small">${esc(s.sub)}</span></span><span class="go">→</span></a>`).join('')}</div>
      </section>

      <section class="card">
        <h2>💾 Quản lý Dữ liệu Học tập (localStorage)</h2>
        <p class="muted small">Toàn bộ tiến độ được lưu tự động trên trình duyệt. Bạn có thể xuất ra file <code>.json</code> để sao lưu hoặc chuyển sang máy khác.</p>
        <div class="btn-row">
          <button type="button" class="btn btn-primary" data-action="an-export">⬇ Xuất tiến độ (.json)</button>
          <label class="btn btn-outline file-btn">⬆ Nhập tiến độ (.json)<input type="file" id="an-import" accept=".json,application/json" hidden></label>
          <button type="button" class="btn btn-danger" data-action="an-reset">🗑 Reset dữ liệu thử nghiệm</button>
        </div>
        <p class="muted small">Thống kê hiện tại: ${Store.state().srsCards.length} thẻ SRS · ${Store.getMistakes().length} lỗi cần vá · ${hist.length} lần làm đề.</p>
      </section>`;

    actions['an-export'] = () => {
      const blob = new Blob([Store.exportAll()], { type: 'application/json;charset=utf-8' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
      a.download = `french-a1-progress-${Store.today()}.json`; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      toast('Đã xuất file tiến độ JSON!', 'success');
    };
    actions['an-reset'] = () => {
      if (!confirm('Xóa toàn bộ tiến độ học tập, thẻ SRS, sổ tay lỗi sai và điểm thi thử?')) return;
      Store.resetAll(); refreshHeader(); toast('Đã đặt lại toàn bộ dữ liệu về mặc định.', 'info'); viewAnalytics();
    };
    $('#an-import').addEventListener('change', e => {
      const f = e.target.files && e.target.files[0]; if (!f) return;
      const r = new FileReader();
      r.onload = () => {
        try {
          const info = Store.importAll(r.result);
          refreshHeader(); toast(`Đã nhập thành công: ${info.xp} XP, ${info.cards} thẻ SRS, ${info.exams} đề thi.`, 'success'); viewAnalytics();
        } catch (err) { toast('Lỗi nhập file: ' + err.message, 'error', 5000); }
      };
      r.readAsText(f, 'utf-8');
    });
  }

  /* =====================================================================
   * 10. KHỞI ĐỘNG ỨNG DỤNG
   * ===================================================================== */
  async function init() {
    appEl = $('#app');
    C.initAccentBars();
    Speech.onNotice(kind => {
      if (kind === 'unsupported') toast('Trình duyệt không hỗ trợ Web Speech API (phát âm bị tắt, các tính năng khác hoạt động bình thường).', 'warn', 5000);
      else if (kind === 'no-french-voice') toast('Thiết bị chưa cài giọng fr-FR — đang thử giọng mặc định của hệ thống.', 'warn', 5000);
    });
    if (location.protocol === 'file:') { showServerHelp('file'); return; }
    appEl.innerHTML = '<div class="card loading">⏳ Đang tải học liệu Leçon 0 – Leçon 6…</div>';
    try {
      await loadData();
      Store.init(buildCatalog());
      window.addEventListener('hashchange', route);
      route();
    } catch (err) {
      console.error(err);
      showServerHelp(err);
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();

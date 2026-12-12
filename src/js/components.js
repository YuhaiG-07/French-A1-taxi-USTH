/* =====================================================================
 * components.js — Thành phần giao diện đặc thù
 *  1) French Accent Bar (chèn đúng vị trí con trỏ, có nút ⇧ chữ hoa)
 *  2) RoomPrepositionCanvas (Leçon 5): căn phòng 2D SVG + mini-game giới từ vị trí
 *  3) PortraitRobotBuilder (Leçon 6): tạo / nhận diện nhân vật SVG
 * Từ vựng trong file này chỉ thuộc phạm vi Leçon 0–6.
 * ===================================================================== */
(function (root) {
  'use strict';

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function rand(a) { return a[Math.floor(Math.random() * a.length)]; }
  function shuffle(a) { var r = a.slice(); for (var i = r.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = r[i]; r[i] = r[j]; r[j] = t; } return r; }
  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  function speakBtns(text) {
    return '<button type="button" class="speak speak-1" data-say="' + esc(text) + '" data-rate="1" title="Nghe tốc độ chuẩn (1.0x)" aria-label="Nghe chuẩn">🔊</button>' +
      '<button type="button" class="speak speak-slow" data-say="' + esc(text) + '" data-rate="0.7" title="Nghe chậm (0.7x)" aria-label="Nghe chậm">🐢</button>';
  }

  /* ===================================================================
   * 1) FRENCH ACCENT BAR
   * =================================================================== */
  var ACCENTS = ['é', 'è', 'ê', 'ë', 'à', 'â', 'ç', 'ô', 'î', 'ï', 'ù', 'û', 'œ', "'"];

  function accentBar(targetId) {
    return '<div class="accent-bar" data-accent-for="' + esc(targetId) + '" role="toolbar" aria-label="Thanh gõ dấu tiếng Pháp">' +
      ACCENTS.map(function (ch) {
        return '<button type="button" class="accent-btn" data-ch="' + esc(ch) + '" data-base="' + esc(ch) + '" tabindex="-1" aria-label="Chèn ' + esc(ch) + '">' + esc(ch) + '</button>';
      }).join('') +
      '<button type="button" class="accent-btn accent-shift" data-shift="1" tabindex="-1" aria-pressed="false" title="Chữ hoa: É È Ê À Ç Œ">⇧ Hoa</button></div>';
  }

  /** Chèn `ch` đúng vị trí con trỏ (selectionStart/End) của input/textarea. */
  function insertAtCursor(el, ch) {
    if (!el || el.disabled || el.readOnly) return false;
    el.focus();
    var s = typeof el.selectionStart === 'number' ? el.selectionStart : el.value.length;
    var e = typeof el.selectionEnd === 'number' ? el.selectionEnd : s;
    if (typeof el.setRangeText === 'function') el.setRangeText(ch, s, e, 'end');
    else { el.value = el.value.slice(0, s) + ch + el.value.slice(e); el.selectionStart = el.selectionEnd = s + ch.length; }
    el.dispatchEvent(new Event('input', { bubbles: true }));
    return true;
  }

  var accentInit = false;
  function initAccentBars() {
    if (accentInit || typeof document === 'undefined') return;
    accentInit = true;
    // Giữ focus (và vị trí con trỏ) trong ô nhập khi bấm nút dấu
    document.addEventListener('mousedown', function (e) {
      if (e.target.closest && e.target.closest('.accent-bar')) e.preventDefault();
    });
    document.addEventListener('click', function (e) {
      var btn = e.target.closest && e.target.closest('.accent-btn');
      if (!btn) return;
      var bar = btn.closest('.accent-bar');
      if (btn.getAttribute('data-shift')) {
        var on = bar.classList.toggle('shifted');
        btn.setAttribute('aria-pressed', on ? 'true' : 'false');
        Array.prototype.forEach.call(bar.querySelectorAll('.accent-btn[data-base]'), function (b) {
          var base = b.getAttribute('data-base');
          var ch = on ? base.toUpperCase() : base;
          b.setAttribute('data-ch', ch); b.textContent = ch;
        });
        return;
      }
      insertAtCursor(document.getElementById(bar.getAttribute('data-accent-for')), btn.getAttribute('data-ch'));
    });
  }

  /* ===================================================================
   * 2) ROOM — Căn phòng 2D (Leçon 5)
   * =================================================================== */
  // box = [x, y, w, h]  (viewBox 0 0 640 400, sàn nhà ở y = 340)
  var R = {
    mur: { art: 'le', noun: 'mur', box: [0, 0, 640, 340], nopick: true },
    fenetre: { art: 'la', noun: 'fenêtre', box: [40, 90, 110, 140] },
    affiche: { art: "l'", noun: 'affiche', box: [545, 100, 70, 90] },
    miroir: { art: 'le', noun: 'miroir', box: [225, 100, 80, 100] },
    etagere: { art: "l'", noun: 'étagère', box: [430, 80, 80, 260] },
    livres: { art: 'les', noun: 'livres', box: [445, 152, 52, 48] },
    lit: { art: 'le', noun: 'lit', box: [520, 250, 115, 90] },
    telephone: { art: 'le', noun: 'téléphone', box: [540, 262, 28, 13] },
    fauteuil: { art: 'le', noun: 'fauteuil', box: [40, 200, 110, 140] },
    chat: { art: 'le', noun: 'chat', box: [72, 232, 46, 38] },
    table: { art: 'la', noun: 'table', box: [200, 270, 130, 70] },
    ordinateur: { art: "l'", noun: 'ordinateur', box: [205, 238, 50, 32] },
    fleurs: { art: 'les', noun: 'fleurs', box: [264, 205, 34, 32] },
    vase: { art: 'le', noun: 'vase', box: [266, 235, 26, 35] },
    livre: { art: 'le', noun: 'livre', box: [298, 262, 30, 8] },
    chapeau: { art: 'le', noun: 'chapeau', box: [245, 320, 40, 20] },
    chaise: { art: 'la', noun: 'chaise', box: [345, 270, 50, 70] },
    blouson: { art: 'le', noun: 'blouson', box: [350, 278, 36, 34] }
  };
  var Z_ORDER = ['mur', 'fenetre', 'affiche', 'miroir', 'etagere', 'livres', 'lit', 'telephone', 'fauteuil', 'chat', 'table', 'ordinateur', 'fleurs', 'vase', 'livre', 'chapeau', 'chaise', 'blouson'];

  var DRAW = {
    mur: function (b) { return '<rect x="0" y="0" width="640" height="340" fill="#FEF3C7"/><rect x="0" y="340" width="640" height="60" fill="#D6B98C"/><rect x="0" y="336" width="640" height="6" fill="#B08968"/>'; },
    fenetre: function (b) { var x = b[0], y = b[1], w = b[2], h = b[3]; return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="4" fill="#BFE3FF" stroke="#7A5C3A" stroke-width="6"/><line x1="' + (x + w / 2) + '" y1="' + y + '" x2="' + (x + w / 2) + '" y2="' + (y + h) + '" stroke="#7A5C3A" stroke-width="4"/><line x1="' + x + '" y1="' + (y + h / 2) + '" x2="' + (x + w) + '" y2="' + (y + h / 2) + '" stroke="#7A5C3A" stroke-width="4"/><circle cx="' + (x + 28) + '" cy="' + (y + 26) + '" r="9" fill="#FDE047"/>'; },
    affiche: function (b) { var x = b[0], y = b[1]; return '<rect x="' + x + '" y="' + y + '" width="70" height="90" fill="#fff" stroke="#374151" stroke-width="3"/><circle cx="' + (x + 50) + '" cy="' + (y + 22) + '" r="8" fill="#FACC15"/><polygon points="' + (x + 8) + ',' + (y + 80) + ' ' + (x + 30) + ',' + (y + 40) + ' ' + (x + 48) + ',' + (y + 80) + '" fill="#22C55E"/><polygon points="' + (x + 36) + ',' + (y + 80) + ' ' + (x + 52) + ',' + (y + 54) + ' ' + (x + 64) + ',' + (y + 80) + '" fill="#16A34A"/>'; },
    miroir: function (b) { var cx = b[0] + b[2] / 2, cy = b[1] + b[3] / 2; return '<ellipse cx="' + cx + '" cy="' + cy + '" rx="36" ry="46" fill="#E0F2FE" stroke="#CA8A04" stroke-width="6"/><path d="M' + (cx - 14) + ' ' + (cy - 20) + ' L' + (cx - 4) + ' ' + (cy - 32) + '" stroke="#fff" stroke-width="4" stroke-linecap="round"/>'; },
    etagere: function (b) { var x = b[0], y = b[1], w = b[2], h = b[3]; var s = '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="#B7791F"/><rect x="' + (x + 5) + '" y="' + (y + 5) + '" width="' + (w - 10) + '" height="' + (h - 10) + '" fill="#F5DEB3"/>'; [140, 200, 260].forEach(function (yy) { s += '<rect x="' + x + '" y="' + yy + '" width="' + w + '" height="6" fill="#B7791F"/>'; }); return s; },
    livres: function (b) { var x = b[0]; return '<rect x="' + (x + 3) + '" y="158" width="10" height="42" fill="#DC2626"/><rect x="' + (x + 15) + '" y="166" width="9" height="34" fill="#2563EB"/><rect x="' + (x + 26) + '" y="154" width="11" height="46" fill="#16A34A"/><rect x="' + (x + 39) + '" y="162" width="9" height="38" fill="#F59E0B"/>'; },
    lit: function (b) { return '<rect x="620" y="250" width="15" height="90" fill="#78350F"/><rect x="520" y="305" width="115" height="25" fill="#78350F"/><rect x="520" y="275" width="115" height="30" rx="6" fill="#E0E7FF" stroke="#A5B4FC" stroke-width="2"/><rect x="585" y="262" width="34" height="14" rx="7" fill="#fff" stroke="#CBD5E1"/><rect x="524" y="330" width="8" height="10" fill="#78350F"/><rect x="606" y="330" width="8" height="10" fill="#78350F"/>'; },
    telephone: function (b) { return '<rect x="' + b[0] + '" y="' + b[1] + '" width="28" height="13" rx="3" fill="#111827"/><rect x="' + (b[0] + 3) + '" y="' + (b[1] + 2) + '" width="14" height="9" rx="1" fill="#60A5FA"/>'; },
    fauteuil: function (b) { return '<rect x="40" y="200" width="110" height="90" rx="16" fill="#9F7AEA"/><rect x="48" y="270" width="94" height="40" rx="8" fill="#805AD5"/><rect x="40" y="255" width="22" height="70" rx="9" fill="#6B46C1"/><rect x="128" y="255" width="22" height="70" rx="9" fill="#6B46C1"/><rect x="50" y="325" width="9" height="15" fill="#4A2C82"/><rect x="131" y="325" width="9" height="15" fill="#4A2C82"/>'; },
    chat: function (b) { return '<path d="M76 258 Q62 250 70 236" stroke="#6B7280" stroke-width="6" fill="none" stroke-linecap="round"/><ellipse cx="95" cy="258" rx="20" ry="11" fill="#6B7280"/><circle cx="111" cy="246" r="10" fill="#6B7280"/><polygon points="103,239 105,228 110,237" fill="#6B7280"/><polygon points="112,237 117,228 119,240" fill="#6B7280"/><circle cx="108" cy="245" r="1.6" fill="#111827"/><circle cx="115" cy="245" r="1.6" fill="#111827"/>'; },
    table: function (b) { return '<rect x="208" y="284" width="10" height="56" fill="#854D0E"/><rect x="312" y="284" width="10" height="56" fill="#854D0E"/><rect x="200" y="270" width="130" height="14" rx="3" fill="#A16207"/>'; },
    ordinateur: function (b) { return '<rect x="210" y="238" width="40" height="24" rx="2" fill="#1F2937"/><rect x="213" y="241" width="34" height="18" fill="#60A5FA"/><rect x="204" y="262" width="52" height="8" rx="2" fill="#9CA3AF"/>'; },
    fleurs: function (b) { return '<path d="M279 236 L270 214 M279 236 L279 208 M279 236 L288 214" stroke="#15803D" stroke-width="2.5" fill="none"/><circle cx="270" cy="212" r="6" fill="#F43F5E"/><circle cx="279" cy="206" r="6" fill="#FACC15"/><circle cx="288" cy="212" r="6" fill="#EC4899"/>'; },
    vase: function (b) { return '<path d="M270 235 h18 q6 14 4 35 h-26 q-2 -21 4 -35 z" fill="#38BDF8" stroke="#0284C7" stroke-width="1.5"/>'; },
    livre: function (b) { return '<rect x="298" y="262" width="30" height="8" fill="#DC2626"/><rect x="300" y="264" width="26" height="2" fill="#FEE2E2"/>'; },
    chapeau: function (b) { return '<rect x="253" y="322" width="24" height="14" rx="6" fill="#111827"/><ellipse cx="265" cy="336" rx="20" ry="4.5" fill="#111827"/><rect x="253" y="330" width="24" height="3" fill="#DC2626"/>'; },
    chaise: function (b) { return '<rect x="348" y="270" width="8" height="44" fill="#B45309"/><rect x="348" y="312" width="46" height="8" fill="#B45309"/><rect x="350" y="320" width="6" height="20" fill="#92400E"/><rect x="386" y="320" width="6" height="20" fill="#92400E"/>'; },
    blouson: function (b) { return '<rect x="352" y="280" width="32" height="32" rx="6" fill="#1D4ED8"/><line x1="368" y1="282" x2="368" y2="312" stroke="#93C5FD" stroke-width="2"/><rect x="352" y="306" width="32" height="6" rx="2" fill="#1E3A8A"/>'; }
  };

  function np(o) { return o.art === "l'" ? "l'" + o.noun : o.art + ' ' + o.noun; }
  /** Ghép giới từ + danh từ có rút gọn: de+le=du, de+les=des. */
  function withPrep(prep, o) {
    if (/ de$/.test(prep)) {
      if (o.art === 'le') return prep.slice(0, -2) + 'du ' + o.noun;
      if (o.art === 'les') return prep.slice(0, -2) + 'des ' + o.noun;
      if (o.art === "l'") return prep + " l'" + o.noun;
      return prep + ' ' + o.art + ' ' + o.noun;
    }
    return prep + ' ' + np(o);
  }

  // Mỗi sự kiện là một quan hệ ĐÚNG trong cảnh; `wrong` = giới từ chắc chắn sai (không gây tranh cãi).
  var FACTS = [
    { a: 'chat', prep: 'sur', b: 'fauteuil', wrong: ['sous', 'à gauche de', 'derrière'], uniq: true },
    { a: 'vase', prep: 'sur', b: 'table', wrong: ['sous', 'dans', 'contre'] },
    { a: 'ordinateur', prep: 'sur', b: 'table', wrong: ['sous', 'dans', 'entre'] },
    { a: 'livre', prep: 'sur', b: 'table', wrong: ['sous', 'dans', 'contre'] },
    { a: 'blouson', prep: 'sur', b: 'chaise', wrong: ['sous', 'dans', 'entre'], uniq: true },
    { a: 'telephone', prep: 'sur', b: 'lit', wrong: ['sous', 'dans', 'entre'], uniq: true },
    { a: 'chapeau', prep: 'sous', b: 'table', wrong: ['sur', 'au-dessus de', 'dans'], uniq: true },
    { a: 'fleurs', prep: 'dans', b: 'vase', wrong: ['sous', 'à gauche de', 'à droite de'], uniq: true },
    { a: 'livres', prep: 'dans', b: 'etagere', wrong: ['sous', 'entre', 'au-dessus de'], uniq: true },
    { a: 'etagere', prep: 'contre', b: 'mur', wrong: ['sous', 'dans', 'au-dessus de'] },
    { a: 'chaise', prep: 'à droite de', b: 'table', wrong: ['à gauche de', 'sur', 'sous'] },
    { a: 'fauteuil', prep: 'à gauche de', b: 'table', wrong: ['à droite de', 'sur', 'dans'] },
    { a: 'etagere', prep: 'entre', b: 'chaise', b2: 'lit', wrong: ['sur', 'sous', 'dans'] },
    { a: 'miroir', prep: 'au-dessus de', b: 'table', wrong: ['sur', 'dans', 'contre'], uniq: true },
    { a: 'affiche', prep: 'au-dessus de', b: 'lit', wrong: ['sur', 'dans', 'sous'], uniq: true },
    { a: 'table', prep: 'au-dessous de', b: 'miroir', wrong: ['sur', 'dans', 'au-dessus de'] },
    { a: 'fauteuil', prep: 'devant', b: 'fenetre', wrong: ['sur', 'dans', 'entre'] },
    { a: 'fenetre', prep: 'derrière', b: 'fauteuil', wrong: ['sur', 'dans', 'sous'] }
  ];

  function sentenceOf(f) {
    var a = R[f.a], b = R[f.b];
    var tail = withPrep(f.prep, b) + (f.b2 ? ' et ' + np(R[f.b2]) : '');
    return cap(np(a)) + (a.art === 'les' ? ' sont ' : ' est ') + tail + '.';
  }
  function refOf(f) { return np(R[f.b]) + (f.b2 ? ' et ' + np(R[f.b2]) : ''); }

  function roomSVG() {
    var s = '<svg class="room-svg" viewBox="0 0 640 400" role="img" aria-label="Sơ đồ căn phòng 2D" xmlns="http://www.w3.org/2000/svg">';
    Z_ORDER.forEach(function (id) {
      var o = R[id], b = o.box;
      s += '<g class="room-obj' + (o.nopick ? ' nopick' : '') + '" data-id="' + id + '"' + (o.nopick ? '' : ' tabindex="0" role="button" aria-label="' + esc(np(o)) + '"') + '>';
      s += DRAW[id](b);
      s += '<rect class="room-hit" x="' + b[0] + '" y="' + b[1] + '" width="' + b[2] + '" height="' + b[3] + '" rx="4"/>';
      if (!o.nopick) s += '<text class="room-label" x="' + (b[0] + b[2] / 2) + '" y="' + (b[1] - 3) + '" text-anchor="middle">' + esc(np(o)) + '</text>';
      s += '</g>';
    });
    return s + '</svg>';
  }

  var ROOM_PREPS = ['sur', 'sous', 'dans', 'contre', 'à gauche de', 'à droite de', 'entre', 'devant', 'derrière', 'au-dessus de', 'au-dessous de', 'à côté de'];

  function mountRoom(container, hooks) {
    hooks = hooks || {};
    var st = { mode: 'prep', fact: null, last: null, answered: false, right: 0, total: 0, labels: false };

    function pickFact() {
      var pool = FACTS.filter(function (f) { return (st.mode === 'find' ? f.uniq : true) && f !== st.last; });
      return rand(pool);
    }
    function clearHl() { Array.prototype.forEach.call(container.querySelectorAll('.room-obj'), function (g) { g.classList.remove('hl', 'hl-b', 'ok', 'bad'); }); }
    function hl(id, cls) { var g = container.querySelector('.room-obj[data-id="' + id + '"]'); if (g) g.classList.add(cls); }

    function render() {
      var f = st.fact = pickFact(); st.last = f; st.answered = false;
      var q = '';
      if (st.mode === 'prep') {
        var opts = shuffle([f.prep].concat(shuffle(f.wrong).slice(0, 3)));
        var a = R[f.a];
        q = '<p class="room-q-text fr-text">' + esc(cap(np(a)) + (a.art === 'les' ? ' sont' : ' est')) + ' <span class="blank">______</span> <span class="room-ref">(' + esc(refOf(f)) + ')</span></p>' +
          '<p class="muted small">Quan sát phần được tô <b class="c-amber">vàng</b> (vật cần tìm vị trí) so với phần tô <b class="c-blue">xanh</b> (vật làm mốc), rồi chọn giới từ đúng.</p>' +
          '<div class="room-options">' + opts.map(function (o, i) { return '<button type="button" class="opt" data-rg="prep" data-v="' + esc(o) + '"><span class="opt-key">' + (i + 1) + '</span>' + esc(o) + '</button>'; }).join('') + '</div>';
      } else {
        q = '<p class="room-q-text fr-text">Qu\'est-ce qu\'il y a ' + esc(withPrep(f.prep, R[f.b])) + ' ?</p>' +
          '<p class="muted small">Bấm vào đồ vật trong hình trả lời câu hỏi. Phần được tô <b class="c-blue">xanh</b> là vật làm mốc.</p>';
      }
      container.querySelector('.room-qa').innerHTML = q + '<div class="room-fb" aria-live="polite"></div>';
      clearHl();
      if (st.mode === 'prep') { hl(f.a, 'hl'); }
      hl(f.b, 'hl-b'); if (f.b2) hl(f.b2, 'hl-b');
      updateScore();
    }

    function updateScore() {
      var el = container.querySelector('.room-score');
      if (el) el.textContent = st.right + ' / ' + st.total + ' câu đúng';
    }

    function feedback(ok, f) {
      var fb = container.querySelector('.room-fb');
      var sentence = sentenceOf(f);
      fb.innerHTML = '<div class="inline-fb ' + (ok ? 'ok' : 'bad') + '"><b>' + (ok ? '✔ Chính xác !' : '✘ Chưa đúng.') + '</b> <span class="fr-text">' + esc(sentence) + '</span> ' + speakBtns(sentence) +
        '<div><button type="button" class="btn btn-primary btn-sm" data-rg="next">Câu tiếp theo →</button></div></div>';
      if (hooks.onResult) hooks.onResult(ok, 'preposition_location');
    }

    container.innerHTML =
      '<div class="room-game">' +
      '<div class="room-toolbar"><div class="seg" role="tablist">' +
      '<button type="button" class="seg-btn active" data-rg="mode" data-v="prep">Nhìn hình &amp; chọn giới từ</button>' +
      '<button type="button" class="seg-btn" data-rg="mode" data-v="find">Trouvez l\'objet (bấm vào hình)</button></div>' +
      '<label class="chk"><input type="checkbox" data-rg="labels"> Hiện tên đồ vật</label><span class="room-score badge-soft">0 / 0 câu đúng</span></div>' +
      '<div class="room-stage">' + roomSVG() + '</div>' +
      '<div class="room-qa"></div>' +
      '<details class="room-legend"><summary>12 giới từ vị trí cần nhớ</summary><div class="chips">' +
      ROOM_PREPS.map(function (p) { return '<span class="chip">' + esc(p) + '</span>'; }).join('') + '</div></details></div>';

    container.addEventListener('click', function (e) {
      var t = e.target;
      var ctl = t.closest && t.closest('[data-rg]');
      if (ctl) {
        var kind = ctl.getAttribute('data-rg');
        if (kind === 'mode') {
          st.mode = ctl.getAttribute('data-v');
          Array.prototype.forEach.call(container.querySelectorAll('.seg-btn'), function (b) { b.classList.toggle('active', b === ctl); });
          st.last = null; render();
        } else if (kind === 'next') { render(); }
        else if (kind === 'prep' && !st.answered) {
          st.answered = true; st.total++;
          var ok = ctl.getAttribute('data-v') === st.fact.prep;
          if (ok) st.right++;
          Array.prototype.forEach.call(container.querySelectorAll('.room-options .opt'), function (b) {
            b.disabled = true;
            if (b.getAttribute('data-v') === st.fact.prep) b.classList.add('correct');
            else if (b === ctl) b.classList.add('wrong');
          });
          updateScore(); feedback(ok, st.fact);
        }
        return;
      }
      var g = t.closest && t.closest('.room-obj');
      if (g && st.mode === 'find' && !st.answered && !g.classList.contains('nopick')) {
        st.answered = true; st.total++;
        var id = g.getAttribute('data-id'), ok2 = id === st.fact.a;
        if (ok2) st.right++;
        clearHl(); hl(st.fact.b, 'hl-b'); if (st.fact.b2) hl(st.fact.b2, 'hl-b');
        hl(st.fact.a, 'ok'); if (!ok2) hl(id, 'bad');
        container.querySelector('.room-stage').classList.add('show-labels');
        updateScore(); feedback(ok2, st.fact);
      }
    });
    container.addEventListener('change', function (e) {
      if (e.target.getAttribute && e.target.getAttribute('data-rg') === 'labels') {
        st.labels = e.target.checked;
        container.querySelector('.room-stage').classList.toggle('show-labels', st.labels);
      }
    });
    render();
  }

  /* ===================================================================
   * 3) PORTRAIT-ROBOT (Leçon 6)
   * =================================================================== */
  var COLORS = {
    blanc: { hex: '#F8FAFC', forms: ['blanc', 'blanche', 'blancs', 'blanches'] },
    noir: { hex: '#1F2937', forms: ['noir', 'noire', 'noirs', 'noires'] },
    bleu: { hex: '#2563EB', forms: ['bleu', 'bleue', 'bleus', 'bleues'] },
    vert: { hex: '#16A34A', forms: ['vert', 'verte', 'verts', 'vertes'] },
    rouge: { hex: '#DC2626', forms: ['rouge', 'rouge', 'rouges', 'rouges'] },
    jaune: { hex: '#FACC15', forms: ['jaune', 'jaune', 'jaunes', 'jaunes'] },
    gris: { hex: '#6B7280', forms: ['gris', 'grise', 'gris', 'grises'] },
    marron: { hex: '#78350F', forms: ['marron', 'marron', 'marron', 'marron'] },
    orange: { hex: '#F97316', forms: ['orange', 'orange', 'orange', 'orange'] }
  };
  var EYE_HEX = { bleu: '#2563EB', vert: '#16A34A', marron: '#78350F', noir: '#111827' };
  var HAIR_HEX = { blond: '#F4D35E', brun: '#5A3825', chatain: '#8D5524', roux: '#C2410C', noir: '#1F2937' };
  var COLOR_KEYS = Object.keys(COLORS);
  var GARMENT = {
    'tee-shirt': { art: 'un', g: 'm' }, 'chemise': { art: 'une', g: 'f' }, 'pull-over': { art: 'un', g: 'm' },
    'blouson': { art: 'un', g: 'm' }, 'manteau': { art: 'un', g: 'm' }, 'veste': { art: 'une', g: 'f' }, 'robe': { art: 'une', g: 'f' },
    'pantalon': { art: 'un', g: 'm' }, 'jean': { art: 'un', g: 'm' },
    'chaussures': { art: 'des', g: 'f', pl: true }, 'baskets': { art: 'des', g: 'f', pl: true }
  };
  var TOPS = ['tee-shirt', 'chemise', 'pull-over', 'blouson', 'manteau', 'veste', 'robe'];
  var BOTTOMS = ['pantalon', 'jean'];
  var SHOES = ['chaussures', 'baskets'];
  var SIZE_FORMS = { grand: ['grand', 'grande'], petit: ['petit', 'petite'], blond: ['blond', 'blonde'], brun: ['brun', 'brune'] };
  var SKIN = '#F2C9A0';

  function colorForm(color, g, pl, wrong) {
    var idx = (pl ? 2 : 0) + (g === 'f' ? 1 : 0);
    var f = COLORS[color].forms;
    if (wrong) { // lỗi hợp giống/số điển hình
      var alt = f[idx ^ 1];
      if (alt === f[idx]) alt = f[idx ^ 2];
      return alt;
    }
    return f[idx];
  }
  function garmentPhrase(name, color, wrongColor) {
    var G = GARMENT[name];
    return G.art + ' ' + name + ' ' + colorForm(color, G.g, !!G.pl, wrongColor);
  }
  function ensureValid(c) {
    if (c.sex === 'm' && c.top === 'robe') c.top = 'chemise';
    return c;
  }
  function items(c) {
    var list = [{ n: c.top, c: c.topColor }];
    if (c.top !== 'robe') list.push({ n: c.bottom, c: c.bottomColor });
    list.push({ n: c.shoes, c: c.shoeColor });
    return list;
  }
  /** Mô tả tiếng Pháp (hợp giống/số). mistake: 'color' | 'neg' | 'hair' | 'glasses' | null */
  function describe(c, mistake) {
    var m = c.sex === 'm', p = m ? 'Il' : 'Elle', g = m ? 'm' : 'f';
    var hair = c.hair;
    if (mistake === 'hair') hair = hair === 'blond' ? 'brun' : 'blond';
    var glasses = mistake === 'glasses' ? !c.glasses : c.glasses;
    var size = c.tall ? 'grand' : 'petit';
    var s1 = p + ' est ' + SIZE_FORMS[size][m ? 0 : 1] + ' et ' + SIZE_FORMS[hair][m ? 0 : 1] + '.';
    var s2;
    if (mistake === 'neg' && !c.glasses) s2 = p + ' ne porte pas des lunettes.';
    else s2 = glasses ? p + ' porte des lunettes.' : p + ' ne porte pas de lunettes.';
    var its = items(c).map(function (it, i) { return garmentPhrase(it.n, it.c, mistake === 'color' && i === 0); });
    var s3 = p + ' porte ' + (its.length > 1 ? its.slice(0, -1).join(', ') + ' et ' + its[its.length - 1] : its[0]) + '.';
    return s1 + ' ' + s2 + ' ' + s3;
  }

  function randomChar() {
    var sex = rand(['m', 'f']);
    var c = {
      sex: sex, tall: rand([true, false]), hair: rand(['blond', 'brun']), glasses: rand([true, false]),
      top: rand(sex === 'f' ? TOPS : TOPS.filter(function (t) { return t !== 'robe'; })), topColor: rand(COLOR_KEYS),
      bottom: rand(BOTTOMS), bottomColor: rand(COLOR_KEYS), shoes: rand(SHOES), shoeColor: rand(COLOR_KEYS)
    };
    return ensureValid(c);
  }
  function mutate(c) {
    var n = JSON.parse(JSON.stringify(c));
    var attrs = shuffle(['tall', 'hair', 'glasses', 'topColor', 'bottomColor', 'shoeColor', 'top', 'sex']).slice(0, 2 + Math.floor(Math.random() * 2));
    attrs.forEach(function (a) {
      if (a === 'tall' || a === 'glasses') n[a] = !n[a];
      else if (a === 'hair') n.hair = n.hair === 'blond' ? 'brun' : 'blond';
      else if (a === 'sex') n.sex = n.sex === 'm' ? 'f' : 'm';
      else if (a === 'top') n.top = rand(TOPS.filter(function (t) { return t !== n.top && (n.sex === 'f' || t !== 'robe'); }));
      else n[a] = rand(COLOR_KEYS.filter(function (k) { return k !== n[a]; }));
    });
    return ensureValid(n);
  }
  function distinctSet(target, n) {
    var set = [target], descs = [describe(target)], guard = 0;
    while (set.length < n && guard++ < 200) {
      var m = mutate(target), d = describe(m);
      if (descs.indexOf(d) < 0) { set.push(m); descs.push(d); }
    }
    return set;
  }

  function avatarSVG(c, opts) {
    opts = opts || {};
    var hairHex = HAIR_HEX[c.hair] || '#5A3825';
    var eyeHex = EYE_HEX[c.eyes] || '#1F2937';
    var top = (COLORS[c.topColor] || COLORS.bleu).hex, bot = (COLORS[c.bottomColor] || COLORS.noir).hex, shoe = (COLORS[c.shoeColor] || COLORS.noir).hex;
    var scale = c.tall ? 1 : 0.82;
    var bx = c.build === 'mince' ? 0.86 : (c.build === 'gros' ? 1.18 : 1);
    var m = c.sex === 'm';
    var stroke = ' stroke="#94A3B8" stroke-width="1"';
    var len = { 'tee-shirt': 60, chemise: 62, 'pull-over': 62, blouson: 52, manteau: 90, veste: 60, robe: 100 }[c.top] || 60;
    var shortSleeve = c.top === 'tee-shirt' || c.top === 'robe';
    var s = '<svg class="avatar" viewBox="0 0 120 215" role="img" aria-label="Nhân vật" xmlns="http://www.w3.org/2000/svg">';
    s += '<line x1="4" y1="205" x2="116" y2="205" stroke="#CBD5E1" stroke-width="2"/>';
    s += '<g transform="translate(60 205) scale(' + (scale * bx) + ' ' + scale + ') translate(-60 -205)">';
    // tóc (phần sau đầu)
    if (!m) s += '<path d="M40 40 Q38 12 60 12 Q82 12 80 40 L83 78 L72 78 L72 44 L48 44 L48 78 L37 78 Z" fill="' + hairHex + '"/>';
    // chân / quần
    if (c.top === 'robe') {
      s += '<rect x="46" y="160" width="10" height="32" fill="' + SKIN + '"/><rect x="64" y="160" width="10" height="32" fill="' + SKIN + '"/>';
    } else {
      s += '<rect x="42" y="118" width="17" height="74" fill="' + bot + '"' + stroke + '/><rect x="61" y="118" width="17" height="74" fill="' + bot + '"' + stroke + '/>';
      if (c.bottom === 'jean') s += '<path d="M44 124 h13 M63 124 h13 M50 124 v10 M70 124 v10" stroke="rgba(255,255,255,.55)" stroke-width="1.5" fill="none" stroke-dasharray="2 2"/>';
      else s += '<line x1="50" y1="130" x2="50" y2="190" stroke="rgba(0,0,0,.18)" stroke-width="1.5"/><line x1="69" y1="130" x2="69" y2="190" stroke="rgba(0,0,0,.18)" stroke-width="1.5"/>';
    }
    // giày
    if (c.shoes === 'baskets') {
      s += '<rect x="38" y="190" width="24" height="15" rx="6" fill="' + shoe + '"' + stroke + '/><rect x="38" y="201" width="24" height="4" rx="2" fill="#E5E7EB"/>' +
        '<rect x="58" y="190" width="24" height="15" rx="6" fill="' + shoe + '"' + stroke + '/><rect x="58" y="201" width="24" height="4" rx="2" fill="#E5E7EB"/>';
    } else {
      s += '<path d="M40 192 h20 v11 q0 3 -3 3 h-17 z" fill="' + shoe + '"' + stroke + '/><path d="M60 192 h20 v14 h-17 q-3 0 -3 -3 z" fill="' + shoe + '"' + stroke + '/>';
    }
    // tay (da) + tay áo
    var armLen = shortSleeve ? 22 : 54;
    s += '<rect x="26" y="66" width="13" height="62" rx="6" fill="' + SKIN + '"/><rect x="81" y="66" width="13" height="62" rx="6" fill="' + SKIN + '"/>';
    s += '<rect x="26" y="66" width="13" height="' + armLen + '" rx="6" fill="' + top + '"' + stroke + '/><rect x="81" y="66" width="13" height="' + armLen + '" rx="6" fill="' + top + '"' + stroke + '/>';
    // thân áo / váy
    if (c.top === 'robe') s += '<path d="M40 64 H80 L88 162 H32 Z" fill="' + top + '"' + stroke + '/>';
    else s += '<rect x="39" y="64" width="42" height="' + len + '" rx="6" fill="' + top + '"' + stroke + '/>';
    // chi tiết trang phục
    if (c.top === 'chemise') s += '<path d="M52 64 L60 76 L68 64 Z" fill="#fff" stroke="#94A3B8"/><line x1="60" y1="76" x2="60" y2="124" stroke="rgba(0,0,0,.25)" stroke-width="1.5"/>' + [84, 98, 112].map(function (y) { return '<circle cx="60" cy="' + y + '" r="1.8" fill="#64748B"/>'; }).join('');
    else if (c.top === 'blouson') s += '<line x1="60" y1="64" x2="60" y2="116" stroke="rgba(0,0,0,.35)" stroke-width="2"/><rect x="39" y="110" width="42" height="6" fill="rgba(0,0,0,.18)"/>';
    else if (c.top === 'pull-over') s += '<rect x="52" y="62" width="16" height="5" rx="2" fill="rgba(0,0,0,.2)"/><rect x="39" y="120" width="42" height="6" fill="rgba(0,0,0,.14)"/>';
    else if (c.top === 'manteau') s += '<line x1="60" y1="64" x2="60" y2="152" stroke="rgba(0,0,0,.3)" stroke-width="2"/>' + [84, 104, 124].map(function (y) { return '<circle cx="64" cy="' + y + '" r="2" fill="rgba(0,0,0,.45)"/>'; }).join('');
    else if (c.top === 'veste') s += '<path d="M52 64 L60 98 L68 64" fill="none" stroke="rgba(0,0,0,.35)" stroke-width="2"/><line x1="60" y1="98" x2="60" y2="122" stroke="rgba(0,0,0,.25)" stroke-width="1.5"/>';
    else if (c.top === 'tee-shirt') s += '<path d="M52 64 Q60 74 68 64" fill="none" stroke="rgba(0,0,0,.25)" stroke-width="2"/>';
    // cổ, đầu
    s += '<rect x="54" y="54" width="12" height="12" fill="' + SKIN + '"/>';
    s += '<circle cx="60" cy="40" r="18" fill="' + SKIN + '"/>';
    // tóc (phần trước)
    if (m) s += '<path d="M41 38 Q40 17 60 17 Q80 17 79 38 Q72 27 60 27 Q48 27 41 38 Z" fill="' + hairHex + '"/>';
    else s += '<path d="M41 40 Q42 18 60 18 Q78 18 79 40 Q70 27 60 27 Q50 27 41 40 Z" fill="' + hairHex + '"/>';
    // mắt + miệng
    s += '<circle cx="53" cy="42" r="3" fill="#fff"/><circle cx="53" cy="42" r="2" fill="' + eyeHex + '"/>' +
      '<circle cx="67" cy="42" r="3" fill="#fff"/><circle cx="67" cy="42" r="2" fill="' + eyeHex + '"/>' +
      '<path d="M54 50 Q60 55 66 50" stroke="#9A3412" stroke-width="2" fill="none" stroke-linecap="round"/>';
    if (c.glasses) s += '<circle cx="53" cy="42" r="7" fill="rgba(186,230,253,.35)" stroke="#111827" stroke-width="1.8"/><circle cx="67" cy="42" r="7" fill="rgba(186,230,253,.35)" stroke="#111827" stroke-width="1.8"/><line x1="60" y1="42" x2="60" y2="42" stroke="#111827" stroke-width="1.8"/><path d="M60 41 h0" stroke="#111827"/><line x1="46" y1="41" x2="42" y2="39" stroke="#111827" stroke-width="1.6"/><line x1="74" y1="41" x2="78" y2="39" stroke="#111827" stroke-width="1.6"/>';
    s += '</g></svg>';
    return s;
  }

  function selectHTML(id, label, options, value) {
    return '<label class="pr-field"><span>' + esc(label) + '</span><select data-pr="' + id + '">' +
      options.map(function (o) { var v = Array.isArray(o) ? o[0] : o, l = Array.isArray(o) ? o[1] : o; return '<option value="' + esc(v) + '"' + (String(v) === String(value) ? ' selected' : '') + '>' + esc(l) + '</option>'; }).join('') + '</select></label>';
  }

  function mountPortrait(container, hooks) {
    hooks = hooks || {};
    var st = { mode: 'find', char: randomChar(), target: null, set: [], answered: false, right: 0, total: 0, options: [] };

    function colorOpts() { return ['blanc', 'noir', 'bleu', 'vert', 'rouge', 'jaune', 'gris', 'marron', 'orange'].map(function (k) { return [k, k]; }); }

    function builderHTML() {
      var c = st.char;
      return '<div class="pr-build"><div class="pr-preview">' + avatarSVG(c) + '</div><div class="pr-controls">' +
        selectHTML('sex', 'Giới tính', [['m', 'un homme'], ['f', 'une femme']], c.sex) +
        selectHTML('tall', 'Vóc dáng', [['1', 'grand(e)'], ['0', 'petit(e)']], c.tall ? '1' : '0') +
        selectHTML('hair', 'Màu tóc', [['blond', 'blond(e)'], ['brun', 'brun(e)']], c.hair) +
        selectHTML('glasses', 'Kính', [['1', 'avec des lunettes'], ['0', 'sans lunettes']], c.glasses ? '1' : '0') +
        selectHTML('top', 'Áo / váy', (c.sex === 'f' ? TOPS : TOPS.filter(function (t) { return t !== 'robe'; })).map(function (t) { return [t, GARMENT[t].art + ' ' + t]; }), c.top) +
        selectHTML('topColor', 'Màu áo / váy', colorOpts(), c.topColor) +
        (c.top === 'robe' ? '' : selectHTML('bottom', 'Quần', BOTTOMS.map(function (t) { return [t, 'un ' + t]; }), c.bottom) + selectHTML('bottomColor', 'Màu quần', colorOpts(), c.bottomColor)) +
        selectHTML('shoes', 'Giày', SHOES.map(function (t) { return [t, 'des ' + t]; }), c.shoes) +
        selectHTML('shoeColor', 'Màu giày', colorOpts(), c.shoeColor) +
        '<button type="button" class="btn btn-ghost btn-sm" data-pr-act="random">🎲 Ngẫu nhiên</button></div></div>' +
        '<div class="pr-desc card-soft"><div class="fr-text">' + esc(describe(c)) + '</div><div class="speak-row">' + speakBtns(describe(c)) + '</div>' +
        '<p class="muted small">Chú ý hợp giống/số: <i>une robe verte</i>, <i>des baskets noires</i>, <i>un jean bleu</i>. Không có kính → <i>ne porte pas de lunettes</i>.</p></div>';
    }

    function newRound() {
      st.answered = false;
      st.target = randomChar();
      if (st.mode === 'find') {
        st.set = shuffle(distinctSet(st.target, 4));
      } else {
        var correct = describe(st.target);
        var d = [correct];
        shuffle(['color', 'neg', 'hair', 'glasses']).forEach(function (mk) {
          var x = describe(st.target, mk);
          if (d.indexOf(x) < 0 && d.length < 4) d.push(x);
        });
        var guard = 0;
        while (d.length < 4 && guard++ < 50) { var y = describe(mutate(st.target)); if (d.indexOf(y) < 0) d.push(y); }
        st.options = shuffle(d);
      }
    }

    function quizHTML() {
      var t = st.target;
      if (st.mode === 'find') {
        var desc = describe(t);
        return '<div class="pr-q"><p class="muted small">Đọc mô tả rồi bấm vào nhân vật phù hợp:</p>' +
          '<div class="pr-desc card-soft"><div class="fr-text">' + esc(desc) + '</div><div class="speak-row">' + speakBtns(desc) + '</div></div>' +
          '<div class="pr-grid">' + st.set.map(function (c, i) {
            return '<button type="button" class="pr-card" data-pr-act="pick" data-i="' + i + '" aria-label="Nhân vật ' + (i + 1) + '">' + avatarSVG(c) + '<span class="pr-tag">' + String.fromCharCode(65 + i) + '</span></button>';
          }).join('') + '</div><div class="pr-fb" aria-live="polite"></div></div>';
      }
      return '<div class="pr-q"><p class="muted small">Nhìn nhân vật và chọn câu mô tả đúng (hợp giống/số của tính từ màu sắc):</p>' +
        '<div class="pr-single">' + avatarSVG(t) + '</div><div class="pr-options">' +
        st.options.map(function (o, i) { return '<button type="button" class="opt" data-pr-act="pickdesc" data-i="' + i + '"><span class="opt-key">' + (i + 1) + '</span><span class="fr-text">' + esc(o) + '</span></button>'; }).join('') +
        '</div><div class="pr-fb" aria-live="polite"></div></div>';
    }

    function render() {
      container.innerHTML =
        '<div class="portrait-game"><div class="room-toolbar"><div class="seg">' +
        '<button type="button" class="seg-btn' + (st.mode === 'find' ? ' active' : '') + '" data-pr-act="mode" data-v="find">Đọc mô tả → chọn nhân vật</button>' +
        '<button type="button" class="seg-btn' + (st.mode === 'describe' ? ' active' : '') + '" data-pr-act="mode" data-v="describe">Nhìn nhân vật → chọn mô tả</button>' +
        '<button type="button" class="seg-btn' + (st.mode === 'build' ? ' active' : '') + '" data-pr-act="mode" data-v="build">Tự tạo Portrait-robot</button></div>' +
        (st.mode === 'build' ? '' : '<span class="badge-soft">' + st.right + ' / ' + st.total + ' câu đúng</span>') + '</div>' +
        '<div class="pr-body">' + (st.mode === 'build' ? builderHTML() : quizHTML()) + '</div></div>';
    }

    function finish(ok, extraHTML) {
      st.answered = true; st.total++; if (ok) st.right++;
      var fb = container.querySelector('.pr-fb');
      var full = describe(st.target);
      fb.innerHTML = '<div class="inline-fb ' + (ok ? 'ok' : 'bad') + '"><b>' + (ok ? '✔ Chính xác !' : '✘ Chưa đúng.') + '</b> ' +
        '<div class="fr-text">' + esc(full) + '</div>' + (extraHTML || '') + speakBtns(full) +
        '<div><button type="button" class="btn btn-primary btn-sm" data-pr-act="next">Câu tiếp theo →</button></div></div>';
      var badge = container.querySelector('.room-toolbar .badge-soft'); if (badge) badge.textContent = st.right + ' / ' + st.total + ' câu đúng';
      if (hooks.onResult) hooks.onResult(ok, 'gender_agreement');
    }

    container.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-pr-act]');
      if (!b) return;
      var act = b.getAttribute('data-pr-act');
      if (act === 'mode') { st.mode = b.getAttribute('data-v'); if (st.mode !== 'build') newRound(); render(); }
      else if (act === 'next') { newRound(); render(); }
      else if (act === 'random') { st.char = randomChar(); render(); }
      else if (act === 'pick' && !st.answered) {
        var i = Number(b.getAttribute('data-i')), chosen = st.set[i];
        var ok = describe(chosen) === describe(st.target);
        Array.prototype.forEach.call(container.querySelectorAll('.pr-card'), function (el, k) {
          var good = describe(st.set[k]) === describe(st.target);
          el.disabled = true; if (good) el.classList.add('correct'); else if (k === i) el.classList.add('wrong');
        });
        finish(ok);
      } else if (act === 'pickdesc' && !st.answered) {
        var i2 = Number(b.getAttribute('data-i')), ok2 = st.options[i2] === describe(st.target);
        Array.prototype.forEach.call(container.querySelectorAll('.pr-options .opt'), function (el, k) {
          el.disabled = true; if (st.options[k] === describe(st.target)) el.classList.add('correct'); else if (k === i2) el.classList.add('wrong');
        });
        finish(ok2);
      }
    });
    container.addEventListener('change', function (e) {
      var sel = e.target.closest && e.target.closest('[data-pr]');
      if (!sel || st.mode !== 'build') return;
      var k = sel.getAttribute('data-pr'), v = sel.value, c = st.char;
      if (k === 'tall' || k === 'glasses') c[k] = v === '1'; else c[k] = v;
      ensureValid(c); render();
    });
    newRound(); render();
  }

  /* ===================================================================
   * 4) SVG ILLUSTRATIONS CHO DẠNG BÀI NHÌN HÌNH VIẾT TỪ (image_write)
   * =================================================================== */
  var ILLUS = {
    cafe: '<rect width="260" height="165" rx="12" fill="#FFF7ED"/><ellipse cx="130" cy="128" rx="58" ry="12" fill="#E2E8F0" stroke="#94A3B8" stroke-width="2"/><path d="M88 74 H168 L158 122 Q130 132 98 122 Z" fill="#FFFFFF" stroke="#475569" stroke-width="3"/><path d="M167 84 Q188 84 188 100 Q188 114 162 114" fill="none" stroke="#475569" stroke-width="5"/><ellipse cx="128" cy="74" rx="40" ry="7" fill="#78350F"/><path d="M112 58 Q106 46 116 36 M128 56 Q122 44 132 34 M144 58 Q138 46 148 36" fill="none" stroke="#94A3B8" stroke-width="3" stroke-linecap="round"/>',
    hotel: '<rect width="260" height="165" rx="12" fill="#EFF6FF"/><rect x="65" y="26" width="130" height="120" rx="6" fill="#DBEAFE" stroke="#1E40AF" stroke-width="3"/><rect x="98" y="14" width="64" height="22" rx="4" fill="#1D4ED8"/><text x="130" y="30" text-anchor="middle" fill="#fff" font-size="14" font-weight="800">H</text>' +
      '<rect x="82" y="48" width="22" height="20" fill="#FEF08A" stroke="#64748B"/><rect x="119" y="48" width="22" height="20" fill="#FEF08A" stroke="#64748B"/><rect x="156" y="48" width="22" height="20" fill="#FEF08A" stroke="#64748B"/>' +
      '<rect x="82" y="80" width="22" height="20" fill="#FEF08A" stroke="#64748B"/><rect x="119" y="80" width="22" height="20" fill="#FEF08A" stroke="#64748B"/><rect x="156" y="80" width="22" height="20" fill="#FEF08A" stroke="#64748B"/>' +
      '<rect x="114" y="114" width="32" height="32" rx="3" fill="#92400E"/>',
    taxi: '<rect width="260" height="165" rx="12" fill="#F1F5F9"/><rect x="0" y="128" width="260" height="37" fill="#475569"/><path d="M48 110 L68 74 H178 L202 92 L214 110 Z" fill="#FACC15" stroke="#854D0E" stroke-width="3"/><rect x="108" y="58" width="40" height="16" rx="3" fill="#111827"/><text x="128" y="70" text-anchor="middle" fill="#FACC15" font-size="10" font-weight="800">TAXI</text><rect x="76" y="80" width="38" height="22" rx="3" fill="#BAE6FD"/><rect x="122" y="80" width="44" height="22" rx="3" fill="#BAE6FD"/><circle cx="78" cy="116" r="16" fill="#1E293B"/><circle cx="78" cy="116" r="7" fill="#CBD5E1"/><circle cx="182" cy="116" r="16" fill="#1E293B"/><circle cx="182" cy="116" r="7" fill="#CBD5E1"/>',
    cinema: '<rect width="260" height="165" rx="12" fill="#1E1B4B"/><rect x="52" y="34" width="156" height="96" rx="8" fill="#312E81" stroke="#A5B4FC" stroke-width="3"/><rect x="64" y="46" width="132" height="72" rx="4" fill="#F8FAFC"/><polygon points="118,64 118,100 152,82" fill="#E11D48"/><circle cx="76" cy="144" r="7" fill="#FACC15"/><circle cx="104" cy="144" r="7" fill="#FACC15"/><circle cx="156" cy="144" r="7" fill="#FACC15"/><circle cx="184" cy="144" r="7" fill="#FACC15"/>',
    photo: '<rect width="260" height="165" rx="12" fill="#F0FDF4"/><rect x="56" y="24" width="148" height="118" rx="6" fill="#FFFFFF" stroke="#64748B" stroke-width="3"/><rect x="70" y="36" width="120" height="80" fill="#BAE6FD"/><circle cx="164" cy="56" r="12" fill="#FDE047"/><polygon points="70,116 112,68 148,116" fill="#22C55E"/><polygon points="122,116 154,78 190,116" fill="#15803D"/>',
    bonjour: '<rect width="260" height="165" rx="12" fill="#FEFCE8"/><circle cx="78" cy="56" r="20" fill="#F2C9A0"/><path d="M50 132 Q50 86 78 86 Q106 86 106 132 Z" fill="#2563EB"/><circle cx="182" cy="56" r="20" fill="#F2C9A0"/><path d="M154 132 Q154 86 182 86 Q210 86 210 132 Z" fill="#EC4899"/><path d="M102 104 L158 104" stroke="#F2C9A0" stroke-width="10" stroke-linecap="round"/><circle cx="130" cy="40" r="14" fill="#FACC15"/><path d="M130 20 V12 M114 26 L108 20 M146 26 L152 20" stroke="#F59E0B" stroke-width="3" stroke-linecap="round"/>',
    etudiant_m: '<rect width="260" height="165" rx="12" fill="#EFF6FF"/><circle cx="130" cy="48" r="22" fill="#F2C9A0"/><path d="M108 42 Q112 20 130 20 Q148 20 152 42 Q140 30 130 30 Q120 30 108 42 Z" fill="#451A03"/><path d="M90 144 Q90 84 130 84 Q170 84 170 144 Z" fill="#2563EB"/><rect x="104" y="102" width="52" height="36" rx="4" fill="#DC2626" stroke="#fff" stroke-width="2"/><line x1="130" y1="102" x2="130" y2="138" stroke="#fff" stroke-width="2"/>',
    etudiante_f: '<rect width="260" height="165" rx="12" fill="#FDF2F8"/><path d="M104 54 Q102 20 130 20 Q158 20 156 54 L160 88 L100 88 Z" fill="#78350F"/><circle cx="130" cy="50" r="21" fill="#F2C9A0"/><path d="M90 144 Q90 84 130 84 Q170 84 170 144 Z" fill="#EC4899"/><rect x="104" y="102" width="52" height="36" rx="4" fill="#16A34A" stroke="#fff" stroke-width="2"/><line x1="130" y1="102" x2="130" y2="138" stroke="#fff" stroke-width="2"/>',
    mari_femme: '<rect width="260" height="165" rx="12" fill="#FFF1F2"/><circle cx="96" cy="54" r="18" fill="#F2C9A0"/><path d="M78 48 Q82 28 96 28 Q110 28 114 48 Z" fill="#1F2937"/><path d="M68 142 Q68 86 96 86 Q124 86 124 142 Z" fill="#1D4ED8"/><path d="M142 56 Q142 30 164 30 Q186 30 186 56 L190 88 L138 88 Z" fill="#92400E"/><circle cx="164" cy="54" r="18" fill="#F2C9A0"/><path d="M136 142 Q136 86 164 86 Q192 86 192 142 Z" fill="#E11D48"/><path d="M124 44 C124 37 130 37 130 42 C130 37 136 37 136 44 C136 51 130 56 130 56 C130 56 124 51 124 44 Z" fill="#EF4444"/>',
    badge_nom: '<rect width="260" height="165" rx="12" fill="#F8FAFC"/><rect x="46" y="34" width="168" height="104" rx="10" fill="#FFFFFF" stroke="#2563EB" stroke-width="3"/><rect x="46" y="34" width="168" height="28" rx="8" fill="#2563EB"/><text x="130" y="53" text-anchor="middle" fill="#fff" font-size="13" font-weight="800">BADGE</text><circle cx="80" cy="96" r="18" fill="#DBEAFE"/><circle cx="80" cy="90" r="7" fill="#2563EB"/><path d="M68 108 Q80 98 92 108" fill="#2563EB"/><text x="112" y="92" fill="#64748B" font-size="11" font-weight="700">Prénom :</text><text x="112" y="114" fill="#0F172A" font-size="18" font-weight="800">Alice</text>',
    flag_france: '<rect width="260" height="165" rx="12" fill="#F8FAFC"/><rect x="45" y="28" width="56" height="108" fill="#1D4ED8"/><rect x="101" y="28" width="58" height="108" fill="#FFFFFF"/><rect x="159" y="28" width="56" height="108" fill="#DC2626"/><rect x="45" y="28" width="170" height="108" fill="none" stroke="#CBD5E1" stroke-width="2"/><path d="M130 46 L124 96 L112 126 H148 L136 96 Z" fill="rgba(15,23,42,.22)"/>',
    flag_japon: '<rect width="260" height="165" rx="12" fill="#F1F5F9"/><rect x="45" y="28" width="170" height="108" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="2"/><circle cx="130" cy="82" r="32" fill="#DC2626"/>',
    photographe: '<rect width="260" height="165" rx="12" fill="#F8FAFC"/><rect x="58" y="48" width="144" height="84" rx="12" fill="#1E293B"/><rect x="100" y="34" width="44" height="18" rx="4" fill="#334155"/><circle cx="130" cy="90" r="28" fill="#475569" stroke="#CBD5E1" stroke-width="4"/><circle cx="130" cy="90" r="16" fill="#0EA5E9"/><circle cx="124" cy="84" r="4" fill="#fff"/><rect x="174" y="58" width="14" height="10" rx="2" fill="#FACC15"/>',
    dentiste: '<rect width="260" height="165" rx="12" fill="#ECFEFF"/><path d="M98 44 Q112 34 130 44 Q148 34 162 44 Q174 68 162 114 Q154 138 144 128 Q136 106 130 106 Q124 106 116 128 Q106 138 98 114 Q86 68 98 44 Z" fill="#FFFFFF" stroke="#0891B2" stroke-width="4"/><circle cx="176" cy="46" r="16" fill="#06B6D4"/><path d="M168 46 H184 M176 38 V54" stroke="#fff" stroke-width="4" stroke-linecap="round"/>',
    carte_visite: '<rect width="260" height="165" rx="12" fill="#F1F5F9"/><rect x="34" y="32" width="192" height="102" rx="8" fill="#FFFFFF" stroke="#94A3B8" stroke-width="2"/><rect x="34" y="32" width="12" height="102" fill="#2563EB"/><text x="60" y="64" fill="#0F172A" font-size="14" font-weight="800">Lise Poirot</text><text x="60" y="84" fill="#2563EB" font-size="11" font-weight="600">Directrice commerciale</text><line x1="60" y1="96" x2="205" y2="96" stroke="#E2E8F0" stroke-width="2"/><text x="60" y="114" fill="#64748B" font-size="10">7, rue de la Liberté · Bruxelles</text>',
    cle_hotel: '<rect width="260" height="165" rx="12" fill="#FFFBEB"/><circle cx="84" cy="82" r="26" fill="none" stroke="#D97706" stroke-width="10"/><circle cx="84" cy="82" r="10" fill="#FEF3C7"/><rect x="108" y="76" width="96" height="12" rx="4" fill="#D97706"/><rect x="166" y="88" width="10" height="18" fill="#D97706"/><rect x="186" y="88" width="10" height="14" fill="#D97706"/>',
    chambre_hotel: '<rect width="260" height="165" rx="12" fill="#EFF6FF"/><rect x="46" y="28" width="168" height="114" rx="6" fill="#E0E7FF" stroke="#4F46E5" stroke-width="3"/><rect x="64" y="88" width="132" height="36" rx="6" fill="#FFFFFF" stroke="#6366F1" stroke-width="2"/><rect x="70" y="72" width="38" height="16" rx="6" fill="#C7D2FE"/><rect x="114" y="42" width="36" height="22" rx="4" fill="#1E293B"/><text x="132" y="57" text-anchor="middle" fill="#FACC15" font-size="12" font-weight="800">23</text>',
    telephone_num: '<rect width="260" height="165" rx="12" fill="#F0FDF4"/><rect x="34" y="26" width="66" height="114" rx="12" fill="#1E293B"/><rect x="42" y="40" width="50" height="78" rx="4" fill="#38BDF8"/><circle cx="67" cy="128" r="5" fill="#94A3B8"/><rect x="112" y="54" width="118" height="54" rx="8" fill="#FFFFFF" stroke="#16A34A" stroke-width="2.5"/><text x="171" y="76" text-anchor="middle" fill="#64748B" font-size="10" font-weight="700">TÉLÉPHONE</text><text x="171" y="96" text-anchor="middle" fill="#0F172A" font-size="13" font-weight="800">01 47 52 40 36</text>',
    number_21: '<rect width="260" height="165" rx="12" fill="#EFF6FF"/><circle cx="130" cy="82" r="56" fill="#2563EB"/><text x="130" y="98" text-anchor="middle" fill="#FFFFFF" font-size="48" font-weight="800">21</text>',
    number_48: '<rect width="260" height="165" rx="12" fill="#FDF2F8"/><circle cx="130" cy="82" r="56" fill="#DB2777"/><text x="130" y="98" text-anchor="middle" fill="#FFFFFF" font-size="48" font-weight="800">48</text>',
    email_screen: '<rect width="260" height="165" rx="12" fill="#EFF6FF"/><rect x="42" y="34" width="176" height="98" rx="8" fill="#FFFFFF" stroke="#2563EB" stroke-width="3"/><polyline points="44,38 130,94 216,38" fill="none" stroke="#2563EB" stroke-width="3"/><circle cx="196" cy="48" r="16" fill="#E11D48"/><text x="196" y="54" text-anchor="middle" fill="#fff" font-size="18" font-weight="800">@</text>',
    lecture: '<rect width="260" height="165" rx="12" fill="#FEFCE8"/><path d="M46 42 Q88 32 130 48 Q172 32 214 42 V128 Q172 118 130 132 Q88 118 46 128 Z" fill="#FFFFFF" stroke="#B45309" stroke-width="3"/><line x1="130" y1="48" x2="130" y2="132" stroke="#B45309" stroke-width="3"/><line x1="62" y1="68" x2="114" y2="68" stroke="#94A3B8" stroke-width="3"/><line x1="62" y1="84" x2="114" y2="84" stroke="#94A3B8" stroke-width="3"/><line x1="146" y1="68" x2="198" y2="68" stroke="#94A3B8" stroke-width="3"/><line x1="146" y1="84" x2="198" y2="84" stroke="#94A3B8" stroke-width="3"/>',
    football: '<rect width="260" height="165" rx="12" fill="#DCFCE7"/><rect x="0" y="122" width="260" height="43" fill="#22C55E"/><circle cx="130" cy="80" r="46" fill="#FFFFFF" stroke="#1E293B" stroke-width="3"/><polygon points="130,58 148,72 141,94 119,94 112,72" fill="#1E293B"/><polygon points="130,34 142,46 118,46" fill="#1E293B"/><polygon points="88,76 102,72 96,94" fill="#1E293B"/><polygon points="172,76 158,72 164,94" fill="#1E293B"/>',
    boulanger: '<rect width="260" height="165" rx="12" fill="#FFF7ED"/><path d="M84 54 C74 34 98 22 112 32 C122 18 140 18 150 32 C164 22 186 34 176 54 Z" fill="#FFFFFF" stroke="#94A3B8" stroke-width="2.5"/><rect x="92" y="52" width="76" height="14" fill="#FFFFFF" stroke="#94A3B8" stroke-width="2"/><ellipse cx="130" cy="110" rx="74" ry="20" fill="#D97706" stroke="#92400E" stroke-width="3" transform="rotate(-12 130 110)"/><path d="M90 108 L104 94 M118 102 L132 88 M146 96 L160 82" stroke="#FDE68A" stroke-width="4" stroke-linecap="round"/>',
    famille_soeur: '<rect width="260" height="165" rx="12" fill="#FDF2F8"/><path d="M62 56 Q62 28 84 28 Q106 28 106 56 L110 88 L58 88 Z" fill="#78350F"/><circle cx="84" cy="54" r="17" fill="#F2C9A0"/><path d="M56 142 Q56 88 84 88 Q112 88 112 142 Z" fill="#3B82F6"/><path d="M150 62 Q150 36 170 36 Q190 36 190 62 L194 92 L146 92 Z" fill="#78350F"/><circle cx="170" cy="60" r="16" fill="#F2C9A0"/><path d="M144 142 Q144 92 170 92 Q196 92 196 142 Z" fill="#EC4899"/><path d="M142 64 L118 64" stroke="#E11D48" stroke-width="3" marker-end="url(#arr)"/><circle cx="170" cy="24" r="8" fill="#E11D48"/>',
    chaise: '<rect width="260" height="165" rx="12" fill="#FEFCE8"/><rect x="92" y="24" width="12" height="72" fill="#92400E"/><rect x="156" y="24" width="12" height="72" fill="#92400E"/><rect x="92" y="34" width="76" height="14" rx="3" fill="#B45309"/><rect x="86" y="88" width="88" height="12" rx="3" fill="#B45309"/><rect x="92" y="100" width="10" height="44" fill="#78350F"/><rect x="158" y="100" width="10" height="44" fill="#78350F"/>',
    table: '<rect width="260" height="165" rx="12" fill="#FEF3C7"/><rect x="46" y="64" width="168" height="16" rx="4" fill="#92400E"/><rect x="58" y="80" width="14" height="62" fill="#78350F"/><rect x="188" y="80" width="14" height="62" fill="#78350F"/>',
    lit: '<rect width="260" height="165" rx="12" fill="#EEF2FF"/><rect x="38" y="54" width="14" height="86" rx="3" fill="#78350F"/><rect x="208" y="76" width="14" height="64" rx="3" fill="#78350F"/><rect x="48" y="96" width="164" height="28" rx="6" fill="#A5B4FC" stroke="#4F46E5" stroke-width="2"/><rect x="54" y="76" width="44" height="20" rx="8" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="2"/><rect x="48" y="122" width="164" height="10" fill="#78350F"/>',
    etagere: '<rect width="260" height="165" rx="12" fill="#FFFBEB"/><rect x="64" y="20" width="132" height="126" rx="4" fill="#FDE68A" stroke="#92400E" stroke-width="5"/><rect x="64" y="62" width="132" height="6" fill="#92400E"/><rect x="64" y="104" width="132" height="6" fill="#92400E"/><rect x="78" y="28" width="12" height="34" fill="#DC2626"/><rect x="92" y="34" width="10" height="28" fill="#2563EB"/><rect x="104" y="26" width="12" height="36" fill="#16A34A"/><rect x="148" y="72" width="14" height="32" fill="#7C3AED"/><rect x="164" y="76" width="12" height="28" fill="#EA580C"/>',
    chat_sur_fauteuil: '<rect width="260" height="165" rx="12" fill="#F5F3FF"/><rect x="66" y="42" width="128" height="82" rx="18" fill="#8B5CF6"/><rect x="54" y="88" width="26" height="54" rx="10" fill="#6D28D9"/><rect x="180" y="88" width="26" height="54" rx="10" fill="#6D28D9"/><rect x="76" y="104" width="108" height="30" rx="8" fill="#7C3AED"/><ellipse cx="130" cy="92" rx="28" ry="15" fill="#475569"/><circle cx="152" cy="76" r="14" fill="#475569"/><polygon points="140,66 144,50 151,63" fill="#475569"/><polygon points="154,63 161,50 165,66" fill="#475569"/><path d="M104 92 Q84 82 94 64" fill="none" stroke="#475569" stroke-width="6" stroke-linecap="round"/><circle cx="147" cy="74" r="2" fill="#FDE047"/><circle cx="157" cy="74" r="2" fill="#FDE047"/>',
    lunettes: '<rect width="260" height="165" rx="12" fill="#F8FAFC"/><circle cx="88" cy="84" r="30" fill="#E0F2FE" stroke="#0F172A" stroke-width="6"/><circle cx="172" cy="84" r="30" fill="#E0F2FE" stroke="#0F172A" stroke-width="6"/><path d="M118 82 Q130 74 142 82" fill="none" stroke="#0F172A" stroke-width="5"/><line x1="58" y1="80" x2="34" y2="68" stroke="#0F172A" stroke-width="5" stroke-linecap="round"/><line x1="202" y1="80" x2="226" y2="68" stroke="#0F172A" stroke-width="5" stroke-linecap="round"/>',
    pantalon_bleu: '<rect width="260" height="165" rx="12" fill="#EFF6FF"/><path d="M88 26 H172 L182 142 H144 L130 78 L116 142 H78 Z" fill="#2563EB" stroke="#1E3A8A" stroke-width="3"/><line x1="88" y1="36" x2="172" y2="36" stroke="#1E3A8A" stroke-width="3"/>',
    robe_rouge: '<rect width="260" height="165" rx="12" fill="#FFF1F2"/><path d="M102 24 H158 L152 66 L186 142 H74 L108 66 Z" fill="#DC2626" stroke="#991B1B" stroke-width="3"/><path d="M112 24 Q130 40 148 24" fill="#FFF1F2" stroke="#991B1B" stroke-width="2"/>',
    chemise_blanche: '<rect width="260" height="165" rx="12" fill="#E2E8F0"/><path d="M90 30 L130 22 L170 30 L204 72 L182 90 L166 72 V142 H94 V72 L78 90 L56 72 Z" fill="#FFFFFF" stroke="#64748B" stroke-width="3"/><path d="M114 28 L130 48 L146 28" fill="none" stroke="#64748B" stroke-width="2.5"/><line x1="130" y1="48" x2="130" y2="142" stroke="#CBD5E1" stroke-width="2"/><circle cx="130" cy="68" r="2.5" fill="#64748B"/><circle cx="130" cy="92" r="2.5" fill="#64748B"/><circle cx="130" cy="116" r="2.5" fill="#64748B"/>',
    blouson_noir: '<rect width="260" height="165" rx="12" fill="#F1F5F9"/><path d="M88 30 H172 L206 78 L184 96 L168 74 V134 H92 V74 L76 96 L54 78 Z" fill="#1F2937" stroke="#0F172A" stroke-width="3"/><line x1="130" y1="30" x2="130" y2="134" stroke="#94A3B8" stroke-width="3"/><rect x="92" y="124" width="76" height="10" fill="#111827"/>',
    cahier: '<rect width="260" height="165" rx="12" fill="#ECFDF5"/><rect x="78" y="20" width="104" height="126" rx="8" fill="#10B981" stroke="#047857" stroke-width="3"/><rect x="68" y="34" width="18" height="10" rx="4" fill="#CBD5E1" stroke="#475569"/><rect x="68" y="62" width="18" height="10" rx="4" fill="#CBD5E1" stroke="#475569"/><rect x="68" y="90" width="18" height="10" rx="4" fill="#CBD5E1" stroke="#475569"/><rect x="68" y="118" width="18" height="10" rx="4" fill="#CBD5E1" stroke="#475569"/><rect x="102" y="44" width="60" height="28" rx="4" fill="#FFFFFF" stroke="#047857"/><line x1="112" y1="54" x2="152" y2="54" stroke="#64748B" stroke-width="2.5"/><line x1="112" y1="64" x2="144" y2="64" stroke="#94A3B8" stroke-width="2"/>',
    stylo: '<rect width="260" height="165" rx="12" fill="#EFF6FF"/><g transform="translate(130 84) rotate(-25)"><rect x="-70" y="-12" width="120" height="24" rx="6" fill="#2563EB" stroke="#1E3A8A" stroke-width="2.5"/><rect x="-70" y="-12" width="34" height="24" rx="4" fill="#1D4ED8"/><line x1="-60" y1="-12" x2="-60" y2="-22" stroke="#94A3B8" stroke-width="4" stroke-linecap="round"/><line x1="-60" y1="-20" x2="-24" y2="-20" stroke="#94A3B8" stroke-width="4" stroke-linecap="round"/><polygon points="50,-12 82,0 50,12" fill="#FDE68A" stroke="#D97706" stroke-width="2"/><polygon points="72,-4 82,0 72,4" fill="#0F172A"/></g>',
    tableau_classe: '<rect width="260" height="165" rx="12" fill="#F8FAFC"/><rect x="34" y="24" width="192" height="106" rx="4" fill="#065F46" stroke="#92400E" stroke-width="8"/><text x="130" y="68" text-anchor="middle" fill="#FFFFFF" font-size="16" font-weight="700">Bonjour !</text><line x1="76" y1="90" x2="184" y2="90" stroke="#A7F3D0" stroke-width="3"/><rect x="86" y="130" width="88" height="8" rx="2" fill="#92400E"/><rect x="104" y="124" width="22" height="6" rx="2" fill="#FFFFFF"/><rect x="136" y="124" width="18" height="6" rx="2" fill="#FACC15"/>'
  };
  var ILLUSTRATION_KEYS = Object.keys(ILLUS);

  function renderIllustration(preset, caption) {
    var inner = ILLUS[preset] || '<rect width="260" height="165" rx="12" fill="#F1F5F9"/><text x="130" y="88" text-anchor="middle" fill="#64748B" font-size="14">' + esc(preset || 'illustration') + '</text>';
    return '<figure class="illus-box"><svg class="illus-svg" viewBox="0 0 260 165" role="img" aria-label="' + esc(caption || preset) + '" xmlns="http://www.w3.org/2000/svg">' + inner + '</svg>' +
      (caption ? '<figcaption class="illus-caption">' + esc(caption) + '</figcaption>' : '') + '</figure>';
  }

  /* ===================================================================
   * 4B) DYNAMIC SCENE BUILDERS (room_prep, garment, portrait, preset)
   * =================================================================== */
  function drawMiniObj(id, cx, cy, col) {
    col = col || '#DC2626';
    switch (id) {
      case 'chat':
        return '<g transform="translate(' + cx + ' ' + cy + ')"><path d="M-16 6 Q-24 -2 -18 -10" stroke="#475569" stroke-width="4" fill="none" stroke-linecap="round"/>' +
          '<ellipse cx="0" cy="6" rx="15" ry="9" fill="#64748B"/><circle cx="13" cy="-5" r="8" fill="#64748B"/>' +
          '<polygon points="7,-10 9,-19 13,-12" fill="#64748B"/><polygon points="14,-12 18,-19 19,-10" fill="#64748B"/>' +
          '<circle cx="10" cy="-6" r="1.5" fill="#FDE047"/><circle cx="16" cy="-6" r="1.5" fill="#FDE047"/></g>';
      case 'livre':
        return '<g transform="translate(' + cx + ' ' + cy + ')"><rect x="-18" y="-7" width="36" height="14" rx="2" fill="#DC2626" stroke="#991B1B" stroke-width="1.5"/><rect x="-15" y="-4" width="28" height="4" fill="#FEE2E2"/></g>';
      case 'chapeau':
        return '<g transform="translate(' + cx + ' ' + cy + ')"><rect x="-12" y="-12" width="24" height="14" rx="5" fill="' + (col === '#DC2626' ? '#1E293B' : col) + '"/><ellipse cx="0" cy="3" rx="20" ry="5" fill="#111827"/><rect x="-12" y="-3" width="24" height="3" fill="#DC2626"/></g>';
      case 'vase':
        return '<g transform="translate(' + cx + ' ' + cy + ')"><path d="M-8 -16 H8 L12 16 H-12 Z" fill="#38BDF8" stroke="#0284C7" stroke-width="1.5"/><line x1="0" y1="-16" x2="-4" y2="-28" stroke="#16A34A" stroke-width="2"/><line x1="0" y1="-16" x2="5" y2="-27" stroke="#16A34A" stroke-width="2"/><circle cx="-4" cy="-29" r="4" fill="#F43F5E"/><circle cx="5" cy="-28" r="4" fill="#FACC15"/></g>';
      case 'fleurs':
        return '<g transform="translate(' + cx + ' ' + cy + ')"><line x1="0" y1="8" x2="-6" y2="-10" stroke="#16A34A" stroke-width="2.5"/><line x1="0" y1="8" x2="6" y2="-10" stroke="#16A34A" stroke-width="2.5"/><circle cx="-6" cy="-12" r="6" fill="#F43F5E"/><circle cx="6" cy="-12" r="6" fill="#FACC15"/></g>';
      case 'ordinateur':
        return '<g transform="translate(' + cx + ' ' + cy + ')"><rect x="-18" y="-18" width="36" height="22" rx="2" fill="#1E293B"/><rect x="-15" y="-15" width="30" height="16" fill="#38BDF8"/><polygon points="-22,6 22,6 25,13 -25,13" fill="#94A3B8"/></g>';
      case 'telephone':
        return '<g transform="translate(' + cx + ' ' + cy + ')"><rect x="-10" y="-15" width="20" height="30" rx="4" fill="#1E293B"/><rect x="-7" y="-11" width="14" height="19" fill="#60A5FA"/><circle cx="0" cy="11" r="1.8" fill="#CBD5E1"/></g>';
      case 'sac':
        return '<g transform="translate(' + cx + ' ' + cy + ')"><path d="M-9 -10 C-9 -20 9 -20 9 -10" fill="none" stroke="#92400E" stroke-width="4"/><rect x="-16" y="-10" width="32" height="24" rx="5" fill="#D97706" stroke="#78350F" stroke-width="2"/><rect x="-5" y="-2" width="10" height="6" rx="2" fill="#FDE047"/></g>';
      case 'stylo':
        return '<g transform="translate(' + cx + ' ' + cy + ') rotate(-20)"><rect x="-18" y="-3" width="32" height="6" rx="2" fill="#2563EB"/><polygon points="14,-3 22,0 14,3" fill="#FACC15"/></g>';
      case 'cahier':
        return '<g transform="translate(' + cx + ' ' + cy + ')"><rect x="-15" y="-17" width="30" height="34" rx="3" fill="#10B981" stroke="#047857" stroke-width="2"/><rect x="-8" y="-8" width="16" height="9" rx="2" fill="#fff"/></g>';
      case 'assiette':
        return '<g transform="translate(' + cx + ' ' + cy + ')"><ellipse cx="0" cy="0" rx="20" ry="8" fill="#FFFFFF" stroke="#64748B" stroke-width="2"/><ellipse cx="0" cy="0" rx="12" ry="4" fill="#F1F5F9" stroke="#CBD5E1"/></g>';
      case 'verre':
        return '<g transform="translate(' + cx + ' ' + cy + ')"><polygon points="-10,-14 10,-14 7,14 -7,14" fill="#E0F2FE" stroke="#0284C7" stroke-width="2"/></g>';
      case 'affiche':
        return '<g transform="translate(' + cx + ' ' + cy + ')"><rect x="-18" y="-22" width="36" height="44" rx="2" fill="#FFFFFF" stroke="#334155" stroke-width="2"/><circle cx="8" cy="-10" r="4" fill="#FACC15"/><polygon points="-13,16 -2,-4 8,16" fill="#22C55E"/></g>';
      case 'miroir':
        return '<g transform="translate(' + cx + ' ' + cy + ')"><ellipse cx="0" cy="0" rx="16" ry="22" fill="#E0F2FE" stroke="#CA8A04" stroke-width="3"/><line x1="-6" y1="-8" x2="4" y2="-16" stroke="#fff" stroke-width="2"/></g>';
      case 'blouson':
        return '<g transform="translate(' + cx + ' ' + cy + ')"><rect x="-16" y="-14" width="32" height="28" rx="5" fill="#1D4ED8" stroke="#1E3A8A" stroke-width="2"/><line x1="0" y1="-14" x2="0" y2="14" stroke="#93C5FD" stroke-width="2"/></g>';
      case 'lunettes':
        return '<g transform="translate(' + cx + ' ' + cy + ')"><circle cx="-9" cy="0" r="7" fill="#BAE6FD" stroke="#0F172A" stroke-width="2.5"/><circle cx="9" cy="0" r="7" fill="#BAE6FD" stroke="#0F172A" stroke-width="2.5"/><line x1="-2" y1="0" x2="2" y2="0" stroke="#0F172A" stroke-width="2"/></g>';
      default:
        return '<circle cx="' + cx + '" cy="' + cy + '" r="13" fill="' + col + '" stroke="#0F172A" stroke-width="2"/>';
    }
  }

  function drawRefObj(id, cx, cy) {
    switch (id) {
      case 'table':
        return '<g transform="translate(' + cx + ' ' + cy + ')"><rect x="-46" y="-14" width="92" height="10" rx="3" fill="#92400E"/><rect x="-38" y="-4" width="9" height="40" fill="#78350F"/><rect x="29" y="-4" width="9" height="40" fill="#78350F"/></g>';
      case 'chaise':
        return '<g transform="translate(' + cx + ' ' + cy + ')"><rect x="-20" y="-34" width="8" height="36" fill="#92400E"/><rect x="12" y="-34" width="8" height="36" fill="#92400E"/><rect x="-20" y="-28" width="40" height="8" fill="#B45309"/><rect x="-24" y="0" width="48" height="8" rx="2" fill="#B45309"/><rect x="-19" y="8" width="7" height="26" fill="#78350F"/><rect x="12" y="8" width="7" height="26" fill="#78350F"/></g>';
      case 'lit':
        return '<g transform="translate(' + cx + ' ' + cy + ')"><rect x="-50" y="-16" width="10" height="48" fill="#78350F"/><rect x="40" y="0" width="10" height="32" fill="#78350F"/><rect x="-42" y="6" width="84" height="18" rx="4" fill="#A5B4FC" stroke="#4F46E5" stroke-width="1.5"/><rect x="-38" y="-6" width="24" height="12" rx="5" fill="#fff" stroke="#CBD5E1"/><rect x="-42" y="22" width="84" height="7" fill="#78350F"/></g>';
      case 'fauteuil':
        return '<g transform="translate(' + cx + ' ' + cy + ')"><rect x="-34" y="-30" width="68" height="44" rx="10" fill="#8B5CF6"/><rect x="-40" y="-6" width="14" height="32" rx="6" fill="#6D28D9"/><rect x="26" y="-6" width="14" height="32" rx="6" fill="#6D28D9"/><rect x="-28" y="4" width="56" height="18" rx="5" fill="#7C3AED"/></g>';
      case 'etagere':
        return '<g transform="translate(' + cx + ' ' + cy + ')"><rect x="-32" y="-44" width="64" height="84" rx="3" fill="#FDE68A" stroke="#92400E" stroke-width="3"/><line x1="-32" y1="-16" x2="32" y2="-16" stroke="#92400E" stroke-width="4"/><line x1="-32" y1="12" x2="32" y2="12" stroke="#92400E" stroke-width="4"/></g>';
      case 'fenetre':
        return '<g transform="translate(' + cx + ' ' + cy + ')"><rect x="-34" y="-36" width="68" height="68" rx="3" fill="#BAE6FD" stroke="#78350F" stroke-width="4"/><line x1="0" y1="-36" x2="0" y2="32" stroke="#78350F" stroke-width="3"/><line x1="-34" y1="-2" x2="34" y2="-2" stroke="#78350F" stroke-width="3"/></g>';
      case 'mur':
        return '<g transform="translate(' + cx + ' ' + cy + ')"><rect x="-54" y="-46" width="108" height="82" rx="3" fill="#FED7AA" stroke="#C2410C" stroke-width="2"/><line x1="-54" y1="-18" x2="54" y2="-18" stroke="#EA580C" stroke-opacity=".35"/><line x1="-54" y1="10" x2="54" y2="10" stroke="#EA580C" stroke-opacity=".35"/></g>';
      case 'porte':
        return '<g transform="translate(' + cx + ' ' + cy + ')"><rect x="-24" y="-42" width="48" height="78" rx="3" fill="#B45309" stroke="#78350F" stroke-width="3"/><circle cx="14" cy="0" r="4" fill="#FACC15"/></g>';
      case 'vase':
        return '<g transform="translate(' + cx + ' ' + cy + ')"><path d="M-16 -14 H16 L24 32 H-24 Z" fill="#38BDF8" stroke="#0284C7" stroke-width="2.5"/></g>';
      case 'sac':
        return '<g transform="translate(' + cx + ' ' + cy + ')"><path d="M-16 -12 C-16 -30 16 -30 16 -12" fill="none" stroke="#92400E" stroke-width="5"/><rect x="-28" y="-12" width="56" height="44" rx="8" fill="#FDE68A" stroke="#92400E" stroke-width="3"/></g>';
      default:
        return drawRefObj('table', cx, cy);
    }
  }

  function renderRoomPrepScene(spec) {
    var prep = spec.prep || 'sur';
    var obj = spec.obj || 'livre';
    var ref = spec.ref || 'table';
    var s = '<rect width="260" height="165" rx="12" fill="#FFFBEB"/><rect x="0" y="132" width="260" height="33" fill="#E2C799"/>';
    if (prep === 'entre' && spec.ref2) {
      s += drawRefObj(ref, 62, 102) + drawRefObj(spec.ref2, 198, 102) + drawMiniObj(obj, 130, 114, spec.objColor);
    } else if (prep === 'sur') {
      var topY = ref === 'lit' ? 92 : (ref === 'chaise' ? 88 : (ref === 'fauteuil' ? 90 : (ref === 'etagere' ? 42 : 76)));
      s += drawRefObj(ref, 130, 100) + drawMiniObj(obj, 130, topY, spec.objColor);
    } else if (prep === 'sous') {
      s += drawRefObj(ref, 130, 86) + drawMiniObj(obj, 130, 126, spec.objColor);
    } else if (prep === 'dans') {
      var inY = ref === 'vase' ? 84 : (ref === 'sac' ? 86 : 94);
      s += drawRefObj(ref, 130, 102) + drawMiniObj(obj, 130, inY, spec.objColor);
    } else if (prep === 'devant') {
      s += drawRefObj(ref, 130, 88) + drawMiniObj(obj, 130, 124, spec.objColor);
    } else if (prep === 'derriere') {
      s += drawMiniObj(obj, 152, 74, spec.objColor) + drawRefObj(ref, 122, 102);
    } else if (prep === 'contre') {
      s += '<rect x="34" y="20" width="22" height="114" fill="#94A3B8"/><rect x="56" y="76" width="76" height="58" rx="4" fill="#B45309"/>' + drawRefObj(ref === 'mur' ? 'etagere' : ref, 90, 96);
    } else if (prep === 'a_gauche') {
      s += drawMiniObj(obj, 70, 114, spec.objColor) + drawRefObj(ref, 168, 100);
    } else if (prep === 'a_droite' || prep === 'a_cote') {
      s += drawRefObj(ref, 92, 100) + drawMiniObj(obj, 192, 114, spec.objColor);
    } else if (prep === 'au_dessus') {
      s += drawRefObj(ref, 130, 106) + drawMiniObj(obj, 130, 38, spec.objColor);
    } else if (prep === 'au_dessous') {
      s += drawRefObj(ref, 130, 62) + drawMiniObj(obj, 130, 120, spec.objColor);
    }
    return '<figure class="illus-box"><svg class="illus-svg" viewBox="0 0 260 165" role="img" aria-label="' + esc(spec.caption_vi || 'Hình minh họa vị trí') + '" xmlns="http://www.w3.org/2000/svg">' + s + '</svg>' +
      (spec.caption_vi ? '<figcaption class="illus-caption">' + esc(spec.caption_vi) + '</figcaption>' : '') + '</figure>';
  }

  function drawGarmentItem(name, colorKey, cx, cy, scale) {
    var col = (COLORS[colorKey] || COLORS.bleu).hex;
    var st = colorKey === 'blanc' ? '#64748B' : '#0F172A';
    var g = '';
    switch (name) {
      case 'pantalon':
      case 'jean':
        g = '<path d="M-38 -52 H38 L46 56 H10 L0 -4 L-10 56 H-46 Z" fill="' + col + '" stroke="' + st + '" stroke-width="3"/>';
        if (name === 'jean') g += '<line x1="-32" y1="-42" x2="32" y2="-42" stroke="#FACC15" stroke-width="2" stroke-dasharray="4 3"/>';
        break;
      case 'robe':
        g = '<path d="M-26 -54 H26 L20 -14 L52 56 H-52 L-20 -14 Z" fill="' + col + '" stroke="' + st + '" stroke-width="3"/>';
        break;
      case 'chemise':
        g = '<path d="M-36 -48 L0 -56 L36 -48 L66 -8 L46 8 L32 -8 V56 H-32 V-8 L-46 8 L-66 -8 Z" fill="' + col + '" stroke="' + st + '" stroke-width="3"/><path d="M-14 -50 L0 -32 L14 -50" fill="none" stroke="' + st + '" stroke-width="2"/>';
        break;
      case 'tee-shirt':
        g = '<path d="M-38 -48 H38 L68 -14 L48 6 L32 -10 V54 H-32 V-10 L-48 6 L-68 -14 Z" fill="' + col + '" stroke="' + st + '" stroke-width="3"/><path d="M-18 -48 Q0 -30 18 -48" fill="none" stroke="' + st + '" stroke-width="2.5"/>';
        break;
      case 'pull-over':
        g = '<path d="M-38 -46 H38 L68 0 L48 14 L32 -10 V54 H-32 V-10 L-48 14 L-68 0 Z" fill="' + col + '" stroke="' + st + '" stroke-width="3"/><rect x="-18" y="-54" width="36" height="10" rx="3" fill="' + col + '" stroke="' + st + '" stroke-width="2"/>';
        break;
      case 'blouson':
      case 'veste':
        g = '<path d="M-38 -48 H38 L68 -4 L48 12 L32 -8 V52 H-32 V-8 L-48 12 L-68 -4 Z" fill="' + col + '" stroke="' + st + '" stroke-width="3"/><line x1="0" y1="-48" x2="0" y2="52" stroke="' + st + '" stroke-width="2.5"/>';
        break;
      case 'manteau':
        g = '<path d="M-36 -56 H36 L66 0 L46 14 L32 -10 V60 H-32 V-10 L-46 14 L-66 0 Z" fill="' + col + '" stroke="' + st + '" stroke-width="3"/><line x1="0" y1="-46" x2="0" y2="60" stroke="' + st + '" stroke-width="2.5"/>';
        break;
      case 'chaussures':
      case 'baskets':
        g = '<path d="M-64 10 L-38 -24 H-8 L6 10 L42 18 Q50 30 42 36 H-64 Z" fill="' + col + '" stroke="' + st + '" stroke-width="3"/>' +
          '<path d="M-10 -2 L14 -34 H44 L56 0 L86 8 Q94 20 86 26 H-10 Z" fill="' + col + '" stroke="' + st + '" stroke-width="3"/>';
        break;
      case 'lunettes':
        g = '<circle cx="-36" cy="0" r="24" fill="#E0F2FE" stroke="' + col + '" stroke-width="6"/><circle cx="36" cy="0" r="24" fill="#E0F2FE" stroke="' + col + '" stroke-width="6"/><line x1="-12" y1="0" x2="12" y2="0" stroke="' + col + '" stroke-width="5"/>';
        break;
      case 'chapeau':
        g = '<rect x="-38" y="-34" width="76" height="52" rx="16" fill="' + col + '" stroke="' + st + '" stroke-width="3"/><ellipse cx="0" cy="22" rx="68" ry="14" fill="' + col + '" stroke="' + st + '" stroke-width="3"/>';
        break;
      case 'sac':
        g = '<path d="M-24 -24 C-24 -50 24 -50 24 -24" fill="none" stroke="' + st + '" stroke-width="6"/><rect x="-48" y="-24" width="96" height="66" rx="10" fill="' + col + '" stroke="' + st + '" stroke-width="3"/>';
        break;
      default:
        g = '<rect x="-36" y="-44" width="72" height="88" rx="10" fill="' + col + '" stroke="' + st + '" stroke-width="3"/>';
    }
    if (scale && scale !== 1) return '<g transform="translate(' + cx + ' ' + cy + ') scale(' + scale + ')">' + g + '</g>';
    return '<g transform="translate(' + cx + ' ' + cy + ')">' + g + '</g>';
  }

  function renderGarmentScene(spec) {
    var s = '<rect width="260" height="165" rx="12" fill="#F8FAFC"/>';
    if (spec.item2) {
      s += drawGarmentItem(spec.item, spec.color || 'bleu', 74, 84, 0.72);
      s += drawGarmentItem(spec.item2, spec.color2 || 'noir', 186, 84, 0.72);
    } else if (spec.plural && !['chaussures', 'baskets', 'lunettes'].includes(spec.item)) {
      s += drawGarmentItem(spec.item, spec.color || 'bleu', 76, 84, 0.72);
      s += drawGarmentItem(spec.item, spec.color || 'bleu', 184, 84, 0.72);
    } else {
      s += drawGarmentItem(spec.item || 'tee-shirt', spec.color || 'bleu', 130, 84, 0.92);
    }
    return '<figure class="illus-box"><svg class="illus-svg" viewBox="0 0 260 165" role="img" aria-label="' + esc(spec.caption_vi || 'Hình minh họa trang phục') + '" xmlns="http://www.w3.org/2000/svg">' + s + '</svg>' +
      (spec.caption_vi ? '<figcaption class="illus-caption">' + esc(spec.caption_vi) + '</figcaption>' : '') + '</figure>';
  }

  function renderPortraitScene(spec) {
    var c = {
      sex: spec.sex || 'f',
      tall: spec.tall !== false,
      build: spec.build || 'normal',
      hair: spec.hair || 'brun',
      eyes: spec.eyes || null,
      glasses: !!spec.glasses,
      top: spec.top || 'chemise',
      topColor: spec.topColor || 'bleu',
      bottom: spec.bottom || 'pantalon',
      bottomColor: spec.bottomColor || 'noir',
      shoes: spec.shoes || 'chaussures',
      shoeColor: spec.shoeColor || 'noir'
    };
    var av = avatarSVG(c);
    var eyeBadge = spec.eyes ? '<span class="eye-pill"><span class="eye-dot" style="background:' + (EYE_HEX[spec.eyes] || '#78350F') + '"></span>Mắt ' + esc({ bleu: 'xanh dương', vert: 'xanh lá', marron: 'nâu', noir: 'đen' }[spec.eyes] || spec.eyes) + '</span>' : '';
    return '<figure class="illus-box illus-portrait">' + av + eyeBadge +
      (spec.caption_vi ? '<figcaption class="illus-caption">' + esc(spec.caption_vi) + '</figcaption>' : '') + '</figure>';
  }

  function renderQuestionVisual(q) {
    if (!q) return '';
    if (q.visual_scene && q.visual_scene.kind) {
      var vs = q.visual_scene;
      if (vs.kind === 'room_prep') return '<div class="q-visual-stage">' + renderRoomPrepScene(vs) + '</div>';
      if (vs.kind === 'garment') return '<div class="q-visual-stage">' + renderGarmentScene(vs) + '</div>';
      if (vs.kind === 'portrait') return '<div class="q-visual-stage">' + renderPortraitScene(vs) + '</div>';
      if (vs.kind === 'preset' && vs.key) {
        if (root.VisualVocab && root.VisualVocab.hasKey(vs.key)) {
          return '<div class="q-visual-stage"><figure class="illus-box">' +
            root.VisualVocab.renderSVG(vs.key, vs.caption_vi || '', { quizMode: !!vs.hide_text }) +
            (vs.caption_vi ? '<figcaption class="illus-caption">' + esc(vs.caption_vi) + '</figcaption>' : '') + '</figure></div>';
        }
        return '<div class="q-visual-stage">' + renderIllustration(vs.key, vs.caption_vi) + '</div>';
      }
    }
    if (q.svg_preset) return '<div class="img-write-stage">' + renderIllustration(q.svg_preset, q.image_caption_vi) + '</div>';
    return '';
  }

  /* ===================================================================
   * 5) AUDIO PLAYER CHO FILE MP3 GỐC (assets/audio/*.mp3)
   * =================================================================== */
  function fmtSec(s) {
    if (!isFinite(s) || s < 0) return '00:00';
    var m = Math.floor(s / 60), sec = Math.floor(s % 60);
    return String(m).padStart(2, '0') + ':' + String(sec).padStart(2, '0');
  }

  function mountAudioPlayer(container, tracks) {
    if (!container || !tracks || !tracks.length) return function () {};
    var idx = 0, rate = 1.0;
    container.innerHTML =
      '<div class="audio-player">' +
      '<div class="ap-head"><span class="chip chip-soft">🎧 Audio gốc CD (Le Nouveau Taxi! 1)</span><span class="muted small" data-ap="page"></span></div>' +
      '<div class="ap-tracks">' + tracks.map(function (t, i) {
        return '<button type="button" class="chip-btn' + (i === 0 ? ' active' : '') + '" data-ap-track="' + i + '">' + esc(t.title) + '</button>';
      }).join('') + '</div>' +
      '<div class="ap-controls">' +
      '<button type="button" class="btn btn-primary btn-sm" data-ap="play">▶ Nghe</button>' +
      '<button type="button" class="btn btn-outline btn-sm" data-ap="rew">↺ -5s</button>' +
      '<button type="button" class="btn btn-ghost btn-sm" data-ap="rate">1.0x Chuẩn</button>' +
      '<input type="range" class="ap-seek" data-ap="seek" min="0" max="100" value="0" aria-label="Tiến độ audio">' +
      '<span class="ap-time muted small" data-ap="time">00:00 / 00:00</span>' +
      '</div>' +
      '<audio preload="metadata"></audio>' +
      '<div class="ap-err muted small hidden" data-ap="err">Không tải được file âm thanh này. Hãy kiểm tra kết nối máy chủ HTTP.</div>' +
      '</div>';

    var aud = container.querySelector('audio');
    var playBtn = container.querySelector('[data-ap="play"]');
    var rateBtn = container.querySelector('[data-ap="rate"]');
    var seek = container.querySelector('[data-ap="seek"]');
    var timeEl = container.querySelector('[data-ap="time"]');
    var pageEl = container.querySelector('[data-ap="page"]');
    var errEl = container.querySelector('[data-ap="err"]');

    function loadTrack(i, autoplay) {
      idx = i;
      var tr = tracks[i];
      errEl.classList.add('hidden');
      aud.src = tr.src;
      aud.playbackRate = rate;
      pageEl.textContent = tr.page_ref || '';
      seek.value = 0;
      timeEl.textContent = '00:00 / 00:00';
      playBtn.textContent = '▶ Nghe';
      Array.prototype.forEach.call(container.querySelectorAll('[data-ap-track]'), function (b, k) {
        b.classList.toggle('active', k === i);
      });
      if (autoplay) {
        if (root.Speech && root.Speech.stop) root.Speech.stop();
        var p = aud.play();
        if (p && p.catch) p.catch(function () {});
      }
    }

    aud.addEventListener('play', function () {
      if (root.Speech && root.Speech.stop) root.Speech.stop();
      playBtn.textContent = '⏸ Tạm dừng';
    });
    aud.addEventListener('pause', function () { playBtn.textContent = '▶ Nghe'; });
    aud.addEventListener('ended', function () { playBtn.textContent = '▶ Nghe'; });
    aud.addEventListener('error', function () { errEl.classList.remove('hidden'); playBtn.textContent = '▶ Nghe'; });
    aud.addEventListener('loadedmetadata', function () {
      timeEl.textContent = fmtSec(aud.currentTime) + ' / ' + fmtSec(aud.duration);
    });
    aud.addEventListener('timeupdate', function () {
      if (isFinite(aud.duration) && aud.duration > 0) {
        seek.value = Math.round((aud.currentTime / aud.duration) * 100);
        timeEl.textContent = fmtSec(aud.currentTime) + ' / ' + fmtSec(aud.duration);
      }
    });

    container.addEventListener('click', function (e) {
      var tb = e.target.closest && e.target.closest('[data-ap-track]');
      if (tb) { loadTrack(Number(tb.getAttribute('data-ap-track')), true); return; }
      var ctl = e.target.closest && e.target.closest('[data-ap]');
      if (!ctl) return;
      var act = ctl.getAttribute('data-ap');
      if (act === 'play') {
        if (aud.paused) {
          if (root.Speech && root.Speech.stop) root.Speech.stop();
          var pr = aud.play();
          if (pr && pr.catch) pr.catch(function () {});
        } else aud.pause();
      } else if (act === 'rew') {
        aud.currentTime = Math.max(0, (aud.currentTime || 0) - 5);
      } else if (act === 'rate') {
        rate = rate === 1.0 ? 0.75 : 1.0;
        aud.playbackRate = rate;
        rateBtn.textContent = rate === 1.0 ? '1.0x Chuẩn' : '0.75x Chậm';
      }
    });
    seek.addEventListener('input', function () {
      if (isFinite(aud.duration) && aud.duration > 0) {
        aud.currentTime = (Number(seek.value) / 100) * aud.duration;
      }
    });

    loadTrack(0, false);
    return function destroy() { try { aud.pause(); aud.removeAttribute('src'); } catch (e) { /* ignore */ } };
  }

  root.Components = {
    accentBar: accentBar, initAccentBars: initAccentBars, insertAtCursor: insertAtCursor,
    mountRoom: mountRoom, mountPortrait: mountPortrait, speakBtns: speakBtns,
    renderIllustration: renderIllustration, ILLUSTRATION_KEYS: ILLUSTRATION_KEYS, mountAudioPlayer: mountAudioPlayer,
    renderRoomPrepScene: renderRoomPrepScene, renderGarmentScene: renderGarmentScene,
    renderPortraitScene: renderPortraitScene, renderQuestionVisual: renderQuestionVisual,
    // phơi bày để kiểm thử
    _room: { FACTS: FACTS, R: R, sentenceOf: sentenceOf, withPrep: withPrep, np: np },
    _portrait: { describe: describe, randomChar: randomChar, distinctSet: distinctSet, avatarSVG: avatarSVG, colorForm: colorForm }
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.Components;
})(typeof window !== 'undefined' ? window : globalThis);

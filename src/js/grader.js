/* =====================================================================
 * grader.js — Smart Answer Checker (3 mức) + chẩn đoán lỗi tiếng Việt
 *   EXACT (1đ) | ACCENT_WARNING (0.5đ) | INCORRECT (0đ)
 * Riêng bài `accent_fix` BẮT BUỘC đúng 100% dấu & chữ hoa.
 * ===================================================================== */
(function (root) {
  'use strict';

  /* ---------- Nhãn tiếng Việt cho mã lỗi & 5 trụ cột ---------- */
  var SKILL_LABELS = {
    conj_etre_avoir: 'Chia être / avoir (kể cả nói tuổi)',
    conj_sappeler_aller: "Chia s'appeler / aller",
    gender_agreement: 'Hợp giống đực / cái',
    plural_agreement: 'Số nhiều',
    article_choice: 'Chọn mạo từ (le/la/l\'/un/une/des)',
    country_preposition: 'Giới từ en / au / à',
    possessive_vowel_trap: 'Sở hữu trước nguyên âm (mon amie)',
    possessive_plural: 'Sở hữu số nhiều (mes, ses, leurs…)',
    negation_article_de: "Phủ định ne… pas de/d'",
    preposition_location: 'Giới từ chỉ vị trí',
    register_tu_vous: 'Xưng hô tu / vous',
    accent_orthographe: 'Dấu & chính tả',
    numbers_1_69: 'Số đếm 1–69',
    reading_dialogue: 'Đọc hiểu & hội thoại',
    vocab_general: 'Từ vựng chung',
    phonetics: 'Phát âm & nối âm'
  };
  // Bài nên ôn lại theo mã lỗi (bảng Error Taxonomy trong SKILL_grading_and_error_diagnosis)
  var SKILL_REVIEW_LESSON = {
    conj_etre_avoir: [1, 3, 5, 6], conj_sappeler_aller: [1, 3], gender_agreement: [1, 2, 6], plural_agreement: [5, 6],
    article_choice: [2, 3, 5], country_preposition: [2], possessive_vowel_trap: [3], possessive_plural: [6],
    negation_article_de: [6], preposition_location: [5], register_tu_vous: [1, 3], accent_orthographe: [4],
    numbers_1_69: [0, 3], reading_dialogue: [2, 4], vocab_general: [0], phonetics: [0, 6]
  };
  var PILLARS = [
    { id: 'grammar', label: 'Ngữ pháp', tags: ['gender_agreement', 'plural_agreement', 'article_choice', 'country_preposition', 'possessive_vowel_trap', 'possessive_plural', 'negation_article_de', 'preposition_location', 'register_tu_vous'] },
    { id: 'conjugation', label: 'Chia động từ', tags: ['conj_etre_avoir', 'conj_sappeler_aller'] },
    { id: 'vocab', label: 'Từ vựng', tags: ['numbers_1_69', 'vocab_general'] },
    { id: 'reading', label: 'Đọc hiểu', tags: ['reading_dialogue'] },
    { id: 'spelling', label: 'Chính tả & Viết', tags: ['accent_orthographe', 'phonetics'] }
  ];
  var TYPE_LABELS = {
    mcq: 'Trắc nghiệm', fill_blank: 'Điền từ', matching: 'Nối cặp', ordering: 'Sắp xếp thứ tự',
    odd_one_out: 'Tìm từ khác loại', transform: 'Chuyển đổi câu', true_false: 'Đúng / Sai',
    accent_fix: 'Sửa dấu & viết hoa', visual_identify: 'Nhận diện qua mô tả', image_write: 'Nhìn hình viết từ',
    question_formulation: 'Viết đặt câu hỏi', bio_writing: 'Viết giới thiệu nhân vật', short_writing: 'Viết ngắn'
  };

  /* ---------- Chuẩn hóa chuỗi ---------- */
  function normBasic(s) {
    return String(s == null ? '' : s).normalize('NFC')
      .replace(/[\u2018\u2019\u02BC\u0060\u00B4]/g, "'")   // ’ ‘ ʼ ` ´ → '
      .replace(/[\u2013\u2014\u2212]/g, '-')               // – — − → -
      .replace(/[\u00A0\u202F]/g, ' ')
      .replace(/\s+/g, ' ').trim();
  }
  function canon(s, keepCase) {
    var t = normBasic(s);
    t = t.replace(/\s+([?!:;,.])/g, '$1');   // "c'est ?" ≡ "c'est?"
    t = t.replace(/\s*,\s*/g, ', ');
    t = t.replace(/[.!?\s]+$/, '');          // bỏ dấu kết câu cuối
    return keepCase ? t : t.toLowerCase();
  }
  function stripAccents(s) {
    return String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/œ/g, 'oe').replace(/Œ/g, 'OE').replace(/æ/g, 'ae').replace(/Æ/g, 'AE');
  }
  function digitsOnly(s) { return String(s).replace(/\D/g, ''); }
  function isDigitLike(s) { return /^[\d\s.\-]+$/.test(String(s).trim()) && /\d/.test(s); }

  /* ---------- Chẩn đoán lỗi phổ biến → gợi ý tiếng Việt ---------- */
  function diagnose(q, user) {
    var u = ' ' + normBasic(user).toLowerCase() + ' ';
    var tag = q.skill_tag;
    if (/\b(ne|n')\s*[\wéèêàâîïôûç]+\s+pas\s+(des|un|une|du)\b/.test(u))
      return "Sau « ne… pas » với động từ thường, un/une/des bắt buộc đổi thành de/d' (vd: Il n'a pas de lunettes).";
    if (/\b(ma|ta|sa)\s+[aeiouyéèêâîôûœh]/.test(u))
      return "Trước danh từ giống cái bắt đầu bằng nguyên âm phải dùng mon/ton/son (mon amie, son adresse), không dùng ma/ta/sa.";
    if (/\b(suis|es|est|êtes|sont|sommes)\s+[\w-]+\s+ans?\b/.test(u))
      return "Nói tuổi trong tiếng Pháp dùng động từ « avoir » (J'ai 20 ans), không dùng « être ».";
    if (/\ben\s+(japon|canada|mexique|portugal|brésil|bresil|sénégal|senegal|maroc)\b/.test(u))
      return "Quốc gia giống đực dùng « au » (au Japon, au Canada, au Mexique, au Sénégal…).";
    if (/\bau\s+(france|italie|espagne|suisse|belgique|allemagne|autriche|pologne|chine|guyane)\b/.test(u))
      return "Quốc gia giống cái / bắt đầu bằng nguyên âm dùng « en » (en France, en Italie…).";
    if (/\b(monsieur|madame)\b/.test(u) && /\b(tu|ton|ta|tes|salut)\b/.test(u))
      return "Không trộn « monsieur/madame » (vous) với « tu/ton/salut ». Giữ nhất quán một cách xưng hô.";
    if (/\bc'est\s+des\b/.test(u))
      return "Với danh từ số nhiều dùng « Ce sont des… », không dùng « C'est des… ».";
    if (/\bde le\b/.test(u))
      return "de + le phải gộp thành « du » (à côté du lit).";
    if (tag === 'numbers_1_69' && q.type !== 'mcq') {
      var cands = [q.answer].concat(q.accepted_variants || []).filter(function (x) { return typeof x === 'string'; });
      var hyph = cands.some(function (c) { return canon(c).replace(/-/g, ' ') === canon(user).replace(/-/g, ' '); });
      if (hyph) return "Chú ý dấu gạch nối: các số ghép dùng « - » (dix-sept, quarante-huit); riêng 21/31/41/51/61 dùng « et » (vingt et un).";
    }
    return '';
  }

  /* ---------- Hiển thị đáp án ---------- */
  function correctText(q) {
    if (q.type === 'true_false') return q.answer === true || q.answer === 'true' ? 'Vrai (Đúng)' : 'Faux (Sai)';
    if (q.type === 'matching') return (q.pairs || []).map(function (p) { return p.left + ' ↔ ' + p.right; }).join(' ; ');
    if (q.type === 'ordering') return (q.items_in_correct_order || []).map(function (x, i) { return (i + 1) + '. ' + x; }).join('  ');
    if (Array.isArray(q.answer)) return q.answer.join(', ');
    return String(q.answer == null ? '' : q.answer);
  }
  function answerText(q, ans) {
    if (ans == null) return '';
    if (q.type === 'true_false') return ans === true ? 'Vrai (Đúng)' : 'Faux (Sai)';
    if (q.type === 'matching') return Object.keys(ans).map(function (l) { return l + ' ↔ ' + ans[l]; }).join(' ; ');
    if (q.type === 'ordering') return (ans || []).map(function (x, i) { return (i + 1) + '. ' + x; }).join('  ');
    return String(ans);
  }
  function isAnswered(q, ans) {
    if (ans == null) return false;
    switch (q.type) {
      case 'true_false': return ans === true || ans === false;
      case 'matching': return Object.keys(ans).length === (q.pairs || []).length;
      case 'ordering': return Array.isArray(ans) && ans.length > 0;
      case 'mcq': case 'odd_one_out': case 'visual_identify': return typeof ans === 'string' && ans !== '';
      default: return String(ans).trim() !== '';
    }
  }

  /* ---------- Chấm bài ---------- */
  function result(status, q, ans, extra) {
    var r = {
      status: status, score: status === 'EXACT' ? 1 : (status === 'ACCENT_WARNING' ? 0.5 : 0),
      correct: correctText(q), user: answerText(q, ans), hint: ''
    };
    return Object.assign(r, extra || {});
  }

  function gradeText(q, ans) {
    var cands = [q.answer].concat(q.accepted_variants || []).filter(function (x) { return typeof x === 'string' && x !== ''; });
    var strict = q.type === 'accent_fix';
    var userText = String(ans);

    if (cands.length && cands.every(isDigitLike) && isDigitLike(userText)) {
      if (cands.some(function (c) { return digitsOnly(c) === digitsOnly(userText); })) return result('EXACT', q, ans);
    }
    var u = canon(userText, strict);
    var cc = cands.map(function (c) { return canon(c, strict); });
    if (cc.indexOf(u) >= 0) return result('EXACT', q, ans);

    if (q.type === 'question_formulation') {
      var uQ = u.replace(/-\s*/g, ' ').replace(/\s+/g, ' ');
      var ccQ = cc.map(function (c) { return c.replace(/-\s*/g, ' ').replace(/\s+/g, ' '); });
      if (ccQ.indexOf(uQ) >= 0) return result('EXACT', q, ans);
    }

    var uS = stripAccents(canon(userText, false));
    var cS = cands.map(function (c) { return stripAccents(canon(c, false)); });
    if (cS.indexOf(uS) >= 0) {
      if (strict) {
        return result('INCORRECT', q, ans, { hint: 'Gần đúng! Bài này yêu cầu đúng 100% dấu (é è ê à ç…) và chữ viết hoa — hãy kiểm tra lại từng từ.' });
      }
      var good = cands.filter(function (c) { return stripAccents(canon(c, false)) === uS; })[0] || cands[0];
      return result('ACCENT_WARNING', q, ans, { hint: 'Đúng từ nhưng nhớ thêm dấu: ' + good });
    }
    return result('INCORRECT', q, ans, { hint: diagnose(q, userText) });
  }

  /**
   * Chấm 1 câu. `ans` tùy loại:
   *  mcq/odd_one_out/visual_identify: chuỗi lựa chọn | true_false: boolean
   *  matching: {left: right} | ordering: [items] | còn lại: chuỗi
   */
  function grade(q, ans) {
    switch (q.type) {
      case 'mcq': case 'odd_one_out': case 'visual_identify':
        return result(String(ans) === String(q.answer) ? 'EXACT' : 'INCORRECT', q, ans, { hint: String(ans) === String(q.answer) ? '' : diagnose(q, ans) });
      case 'true_false':
        var truth = (q.answer === true || q.answer === 'true');
        return result(ans === truth ? 'EXACT' : 'INCORRECT', q, ans);
      case 'matching': {
        var wrong = (q.pairs || []).filter(function (p) { return !ans || ans[p.left] !== p.right; });
        return result(wrong.length === 0 ? 'EXACT' : 'INCORRECT', q, ans, {
          wrongPairs: wrong.map(function (p) { return p.left; }),
          hint: wrong.length ? 'Cặp chưa đúng: ' + wrong.map(function (p) { return p.left; }).join(', ') : ''
        });
      }
      case 'ordering': {
        var ok = Array.isArray(ans) && ans.length === (q.items_in_correct_order || []).length &&
          ans.every(function (x, i) { return x === q.items_in_correct_order[i]; });
        return result(ok ? 'EXACT' : 'INCORRECT', q, ans);
      }
      case 'short_writing':
      case 'bio_writing':
        return result('INCORRECT', q, ans, { score: 0, status: 'MANUAL', hint: '' });
      default:
        return gradeText(q, ans);
    }
  }

  /**
   * Chấm tự động Phần 5 (bio_writing, thang 15 điểm: 5đ nội dung + 4đ chia động từ + 3đ hợp giống/từ vựng + 3đ chính tả dấu/độ dài).
   */
  function gradeBioWriting(q, userText) {
    var raw = normBasic(userText || '');
    var words = raw ? raw.split(/\s+/).filter(Boolean) : [];
    var wc = words.length;
    var ac = q.auto_check || {};
    var lower = raw.toLowerCase();
    var minW = ac.word_count_min || 35;
    var maxW = ac.word_count_max || 85;

    if (!raw) {
      return {
        status: 'AUTO_RUBRIC', score: 0, earned: 0, maxScore: 15, wordCount: 0,
        criteria: [
          { name: 'Hoàn thành thông tin nhân vật (Fiche d\'identité)', max_points: 5, earned: 0, detail: 'Chưa viết nội dung.' },
          { name: 'Chia động từ ngôi thứ 3 (s\'appelle, a, est, habite, parle, porte)', max_points: 4, earned: 0, detail: 'Chưa có động từ chia đúng.' },
          { name: 'Hợp giống/số & cấu trúc A1 (màu sắc, quốc tịch, nghề không mạo từ)', max_points: 3, earned: 0, detail: 'Chưa có dữ liệu kiểm tra.' },
          { name: 'Chính tả dấu tiếng Pháp & độ dài (35–85 từ)', max_points: 3, earned: 0, detail: '0 từ (cần ' + minW + '–' + maxW + ' từ).' }
        ],
        warnings: ['Bạn chưa viết đoạn giới thiệu nhân vật.'],
        matchedFacts: [], missedFacts: (ac.required_facts || []).map(function (f) { return f.label; })
      };
    }

    // 1. Kiểm tra đủ ý từ Fiche d'identité (5đ)
    var facts = ac.required_facts || [];
    var matchedFacts = [], missedFacts = [];
    facts.forEach(function (f) {
      var hit = (f.patterns || []).some(function (pat) {
        try { return new RegExp(pat, 'i').test(raw); } catch (e) { return lower.indexOf(String(pat).toLowerCase()) >= 0; }
      });
      if (hit) matchedFacts.push(f.label);
      else missedFacts.push(f.label);
    });
    var c1 = facts.length ? +(5 * (matchedFacts.length / facts.length)).toFixed(1) : 5;

    // 2. Chia động từ ngôi thứ 3 (4đ)
    var verbs = ac.required_verbs || [];
    var hitVerbs = [];
    verbs.forEach(function (pat) {
      try { if (new RegExp(pat, 'i').test(raw)) hitVerbs.push(pat); } catch (e) { /* ignore */ }
    });
    var ageTrap = /\b(il|elle)\s+est\s+\d+\s*ans?\b|\b(il|elle)\s+est\s+[a-zà-ÿ-]+\s+ans?\b/i.test(raw);
    var c2 = verbs.length ? +(4 * (hitVerbs.length / verbs.length)).toFixed(1) : 4;
    var warnings = [];
    if (ageTrap) {
      c2 = Math.max(0, +(c2 - 1).toFixed(1));
      warnings.push("Phát hiện lỗi dùng « être » để nói tuổi — phải dùng « avoir » (Il/Elle a … ans).");
    }

    // 3. Hợp giống/số & ngữ pháp (3đ)
    var agrs = ac.agreement_checks || [];
    var hitAgr = 0;
    agrs.forEach(function (pat) {
      try { if (new RegExp(pat, 'i').test(raw)) hitAgr++; } catch (e) { /* ignore */ }
    });
    var c3 = agrs.length ? +(3 * (hitAgr / agrs.length)).toFixed(1) : 3;
    var capNat = /\s+(Française?|Italienne?|Japonaise?|Belge|Espagnole?|Allemande?|Suisse|Canadienne?|Marocaine?)\b/.test(' ' + raw);
    if (capNat) {
      c3 = Math.max(0, +(c3 - 0.5).toFixed(1));
      warnings.push("Không viết hoa tính từ chỉ quốc tịch (vd: française, italien, japonais…).");
    }
    var profArt = /\b(il|elle)\s+est\s+(un|une)\s+(professeur|directeur|directrice|secrétaire|dentiste|photographe|étudiant|étudiante|journaliste|médecin|serveuse|serveur|boulanger|boulangère|acteur|actrice)\b/i.test(raw);
    if (profArt) {
      c3 = Math.max(0, +(c3 - 0.5).toFixed(1));
      warnings.push("Sau « Il/Elle est » giới thiệu nghề nghiệp KHÔNG dùng mạo từ un/une (vd: Elle est journaliste).");
    }

    // 4. Dấu tiếng Pháp & Độ dài (3đ)
    var missingAcc = [];
    ['etudiant', 'etudiante', 'secretaire', 'francais', 'francaise', 'prenom', 'telephone', 'nationalite', 'age'].forEach(function (bad) {
      if (new RegExp('\\b' + bad + '\\b', 'i').test(raw)) missingAcc.push(bad);
    });
    var lenOk = wc >= minW && wc <= maxW;
    var c4 = (lenOk ? 1.5 : (wc >= 20 ? 0.8 : 0.3)) + Math.max(0, 1.5 - missingAcc.length * 0.5);
    c4 = +Math.min(3, c4).toFixed(1);
    if (!lenOk) warnings.push('Độ dài hiện tại ' + wc + ' từ (khuyến nghị ' + minW + '–' + maxW + ' từ).');
    if (missingAcc.length) warnings.push('Một số từ có thể bị thiếu dấu phụ: ' + missingAcc.join(', ') + '.');

    var earned = +Math.min(15, c1 + c2 + c3 + c4).toFixed(1);
    return {
      status: 'AUTO_RUBRIC',
      score: +(earned / 15).toFixed(4),
      earned: earned,
      maxScore: 15,
      wordCount: wc,
      criteria: [
        { name: 'Hoàn thành thông tin nhân vật', max_points: 5, earned: c1, detail: 'Đạt ' + matchedFacts.length + '/' + facts.length + ' ý' + (missedFacts.length ? ' (còn thiếu: ' + missedFacts.join(', ') + ')' : ' (đủ 100%)') },
        { name: 'Chia động từ ngôi thứ 3', max_points: 4, earned: c2, detail: 'Đạt ' + hitVerbs.length + '/' + verbs.length + ' nhóm động từ' },
        { name: 'Hợp giống/số & cấu trúc A1', max_points: 3, earned: c3, detail: 'Đạt ' + hitAgr + '/' + agrs.length + ' cấu trúc hợp giống/màu sắc/quốc tịch' },
        { name: 'Chính tả dấu & độ dài', max_points: 3, earned: c4, detail: wc + ' từ' + (missingAcc.length ? ', ' + missingAcc.length + ' từ nghi thiếu dấu' : ', sạch dấu tốt') }
      ],
      warnings: warnings,
      matchedFacts: matchedFacts,
      missedFacts: missedFacts
    };
  }

  /** Ghi nhận kết quả vào Store (XP, mastery, skillStats, mistakeBank). */
  function record(q, res, ctx) {
    ctx = ctx || {};
    var S = root.Store;
    if (!S || res.status === 'MANUAL') return { xp: 0 };
    var lessonId = q.lesson != null ? q.lesson : q.lesson_ref;
    return S.recordExercise({
      id: q.id, lessonId: lessonId, skillTag: q.skill_tag || 'vocab_general', score: res.score,
      wrongAnswer: res.user, correctAnswer: res.correct, source: ctx.source || 'lesson', noXP: !!ctx.noXP
    });
  }

  /* ---------- Số đếm 1–69 (Leçon 0 & 3) ---------- */
  var UNITS = ['', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix', 'onze', 'douze', 'treize', 'quatorze', 'quinze', 'seize', 'dix-sept', 'dix-huit', 'dix-neuf'];
  var TENS = { 2: 'vingt', 3: 'trente', 4: 'quarante', 5: 'cinquante', 6: 'soixante' };
  /** n ∈ [0, 69]. 0 → "zéro". Dùng « et » cho 21/31/41/51/61, gạch nối cho các số còn lại. */
  function numberToFrench(n) {
    if (n === 0) return 'zéro';
    if (n < 0 || n > 69 || !Number.isInteger(n)) throw new RangeError('Chỉ hỗ trợ 0–69 (phạm vi Leçon 0–6)');
    if (n < 20) return UNITS[n];
    var t = Math.floor(n / 10), u = n % 10;
    if (u === 0) return TENS[t];
    if (u === 1) return TENS[t] + ' et un';
    return TENS[t] + '-' + UNITS[u];
  }

  root.Grader = {
    SKILL_LABELS: SKILL_LABELS, SKILL_REVIEW_LESSON: SKILL_REVIEW_LESSON, PILLARS: PILLARS, TYPE_LABELS: TYPE_LABELS,
    normBasic: normBasic, canon: canon, stripAccents: stripAccents, diagnose: diagnose,
    grade: grade, gradeBioWriting: gradeBioWriting, record: record, isAnswered: isAnswered, correctText: correctText, answerText: answerText,
    numberToFrench: numberToFrench,
    skillLabel: function (tag) { return SKILL_LABELS[tag] || tag; }
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.Grader;
})(typeof window !== 'undefined' ? window : globalThis);

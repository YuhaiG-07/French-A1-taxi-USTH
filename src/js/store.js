/* =====================================================================
 * store.js — State, localStorage, SM-2 SRS, Exam Readiness, Export/Import
 * Khóa localStorage chuẩn: userProfile, lessonProgress, srsCards,
 * mistakeBank, examHistory (+ skillStats để phân tích 5 trụ cột).
 * Không đổi cấu trúc khóa mà không có migrate() tương thích ngược.
 * ===================================================================== */
(function (root) {
  'use strict';

  var APP_ID = 'french-a1-l0-l6';
  var SCHEMA_VERSION = 1;
  var KEYS = ['userProfile', 'lessonProgress', 'srsCards', 'mistakeBank', 'examHistory', 'skillStats'];

  /* ---------- Storage (fallback in-memory nếu localStorage bị chặn) ---------- */
  var memStore = {};
  var storage = (function () {
    try {
      if (typeof localStorage !== 'undefined' && localStorage) {
        localStorage.setItem('__frA1_probe', '1');
        localStorage.removeItem('__frA1_probe');
        return localStorage;
      }
    } catch (e) { /* bị chặn */ }
    return {
      getItem: function (k) { return Object.prototype.hasOwnProperty.call(memStore, k) ? memStore[k] : null; },
      setItem: function (k, v) { memStore[k] = String(v); },
      removeItem: function (k) { delete memStore[k]; }
    };
  })();

  /* ---------- Ngày tháng (theo giờ địa phương) ---------- */
  function pad(n) { return String(n).padStart(2, '0'); }
  function fmt(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function parseDate(s) { var p = String(s).split('-').map(Number); return new Date(p[0], p[1] - 1, p[2]); }
  function addDays(s, n) { var d = parseDate(s); d.setDate(d.getDate() + n); return fmt(d); }
  function diffDays(a, b) { return Math.round((parseDate(b) - parseDate(a)) / 86400000); }
  var todayFn = function () { return fmt(new Date()); };
  function today() { return todayFn(); }

  /* ---------- State ---------- */
  var S = {};
  var catalog = {};          // {0:{exerciseIds:[], vocabIds:[]}, ...}
  var cardIndex = new Map(); // cardId -> card

  function defaultProfile() {
    return {
      schemaVersion: SCHEMA_VERSION, name: 'Học viên A1', examDate: null, dailyGoalMinutes: 30,
      streakDays: 0, bestStreak: 0, totalXP: 0, lastStudyDate: null,
      mistakesTotal: 0, mistakesResolved: 0, badges: [], createdAt: today()
    };
  }

  function read(key, fallback) {
    try {
      var raw = storage.getItem(key);
      if (raw == null) return fallback;
      var v = JSON.parse(raw);
      return v == null ? fallback : v;
    } catch (e) { return fallback; }
  }
  function write(key) {
    try { storage.setItem(key, JSON.stringify(S[key])); }
    catch (e) { if (root.console) console.warn('Không thể lưu ' + key, e); }
  }
  function writeAll() { KEYS.forEach(write); }

  function isObj(v) { return v && typeof v === 'object' && !Array.isArray(v); }

  /** Migration tương thích ngược: bổ sung field thiếu, không xóa dữ liệu cũ. */
  function normalize() {
    if (!isObj(S.userProfile)) S.userProfile = {};
    S.userProfile = Object.assign(defaultProfile(), S.userProfile);
    S.userProfile.schemaVersion = SCHEMA_VERSION;
    if (!Array.isArray(S.userProfile.badges)) S.userProfile.badges = [];
    if (!isObj(S.lessonProgress)) S.lessonProgress = {};
    Object.keys(S.lessonProgress).forEach(function (k) {
      var lp = S.lessonProgress[k];
      if (!isObj(lp)) { S.lessonProgress[k] = lp = {}; }
      if (!isObj(lp.exercises)) lp.exercises = {};
      if (typeof lp.mastery !== 'number') lp.mastery = 0;
      if (typeof lp.completed !== 'boolean') lp.completed = false;
    });
    if (!Array.isArray(S.srsCards)) S.srsCards = [];
    if (!Array.isArray(S.mistakeBank)) S.mistakeBank = [];
    if (!Array.isArray(S.examHistory)) S.examHistory = [];
    if (!isObj(S.skillStats)) S.skillStats = {};
    cardIndex = new Map();
    S.srsCards.forEach(function (c) { if (c && c.cardId) cardIndex.set(c.cardId, c); });
  }

  function load() {
    S.userProfile = read('userProfile', {});
    S.lessonProgress = read('lessonProgress', {});
    S.srsCards = read('srsCards', []);
    S.mistakeBank = read('mistakeBank', []);
    S.examHistory = read('examHistory', []);
    S.skillStats = read('skillStats', {});
    normalize();
  }

  /* ---------- Hồ sơ, XP, Streak ---------- */
  function touchStudy() {
    var p = S.userProfile, t = today();
    if (p.lastStudyDate === t) return;
    if (p.lastStudyDate && diffDays(p.lastStudyDate, t) === 1) p.streakDays += 1;
    else p.streakDays = 1;
    p.lastStudyDate = t;
    p.bestStreak = Math.max(p.bestStreak || 0, p.streakDays);
    write('userProfile');
  }
  /** Streak hiệu lực: nếu bỏ qua >1 ngày thì hiển thị 0. */
  function currentStreak() {
    var p = S.userProfile;
    if (!p.lastStudyDate) return 0;
    return diffDays(p.lastStudyDate, today()) > 1 ? 0 : p.streakDays;
  }
  function addXP(n) {
    if (!n) return;
    touchStudy();
    S.userProfile.totalXP += n;
    write('userProfile');
  }
  function updateProfile(patch) {
    Object.assign(S.userProfile, patch || {});
    write('userProfile');
  }
  function daysUntilExam() {
    var d = S.userProfile.examDate;
    if (!d || !/^\d{4}-\d{2}-\d{2}$/.test(d)) return null;
    return diffDays(today(), d);
  }

  /* ---------- Catalog & Mastery ---------- */
  function registerCatalog(cat) {
    catalog = cat || {};
    Object.keys(catalog).forEach(function (k) { refreshLesson(Number(k)); });
  }
  function lp(lid, create) {
    var k = 'L' + lid;
    if (!S.lessonProgress[k] && create) {
      S.lessonProgress[k] = { completed: false, mastery: 0, lastStudied: null, exercises: {} };
    }
    return S.lessonProgress[k];
  }
  function exerciseScore(lid) {
    var c = catalog[lid]; if (!c || !c.exerciseIds.length) return 0;
    var p = lp(lid), ex = (p && p.exercises) || {}, sum = 0;
    c.exerciseIds.forEach(function (id) { if (typeof ex[id] === 'number') sum += ex[id]; });
    return sum / c.exerciseIds.length;
  }
  function vocabScore(lid) {
    var c = catalog[lid]; if (!c || !c.vocabIds.length) return 0;
    var sum = 0;
    c.vocabIds.forEach(function (id) { var card = cardIndex.get(id); if (card) sum += Math.min(1, (card.reps || 0) / 3); });
    return sum / c.vocabIds.length;
  }
  function attemptedAll(lid) {
    var c = catalog[lid]; if (!c || !c.exerciseIds.length) return false;
    var p = lp(lid), ex = (p && p.exercises) || {};
    return c.exerciseIds.every(function (id) { return typeof ex[id] === 'number'; });
  }
  function attemptedCount(lid) {
    var c = catalog[lid]; if (!c) return 0;
    var p = lp(lid), ex = (p && p.exercises) || {};
    return c.exerciseIds.filter(function (id) { return typeof ex[id] === 'number'; }).length;
  }
  /** Mastery = 70% kết quả bài tập mới nhất + 30% độ thuộc từ vựng (SRS). */
  function getMastery(lid) { return Math.round(100 * (0.7 * exerciseScore(lid) + 0.3 * vocabScore(lid))); }
  function isCompleted(lid) { return attemptedAll(lid) && exerciseScore(lid) >= 0.7; }
  function refreshLesson(lid) {
    var p = lp(lid, true);
    p.mastery = getMastery(lid);
    p.completed = isCompleted(lid);
    return p;
  }
  function lessonInfo(lid) {
    var p = refreshLesson(lid);
    return { mastery: p.mastery, completed: p.completed, lastStudied: p.lastStudied, attempted: attemptedCount(lid), total: (catalog[lid] || { exerciseIds: [] }).exerciseIds.length };
  }
  function avgMastery() {
    var sum = 0;
    for (var i = 0; i <= 6; i++) sum += getMastery(i);
    return sum / 7;
  }
  function completedCount() {
    var n = 0;
    for (var i = 0; i <= 6; i++) if (isCompleted(i)) n++;
    return n;
  }

  /* ---------- Ghi nhận kết quả 1 câu hỏi ---------- */
  function recordSkill(tag, score) {
    var st = S.skillStats[tag] || (S.skillStats[tag] = { attempts: 0, score: 0 });
    st.attempts += 1; st.score += score;
    write('skillStats');
  }

  /**
   * info: {id, lessonId, skillTag, score(0|0.5|1), wrongAnswer, correctAnswer,
   *        source:'lesson'|'exam', noXP, promptFr}
   */
  function recordExercise(info) {
    touchStudy();
    var score = info.score, xp = 0, t = today();
    recordSkill(info.skillTag || 'vocab_general', score);

    var lid = info.lessonId;
    var c = catalog[lid];
    if (c && c.exerciseIds.indexOf(info.id) >= 0) {
      var p = lp(lid, true);
      p.exercises[info.id] = score;
      p.lastStudied = t;
      refreshLesson(lid);
      write('lessonProgress');
    }

    if (!info.noXP) { xp = score >= 1 ? 10 : (score > 0 ? 5 : 0); }
    if (xp) S.userProfile.totalXP += xp;

    if (score < 1) {
      var tag = score > 0 ? 'accent_orthographe' : (info.skillTag || 'vocab_general');
      var m = null;
      for (var i = 0; i < S.mistakeBank.length; i++) if (S.mistakeBank[i].questionId === info.id) { m = S.mistakeBank[i]; break; }
      if (m) {
        m.count += 1; m.wrongAnswer = info.wrongAnswer; m.errorTag = tag; m.lastDate = t; m.correctAnswer = info.correctAnswer;
      } else {
        S.mistakeBank.push({
          questionId: info.id, lessonId: lid, source: info.source || 'lesson', errorTag: tag,
          wrongAnswer: info.wrongAnswer, correctAnswer: info.correctAnswer, count: 1, firstDate: t, lastDate: t
        });
        S.userProfile.mistakesTotal += 1;
      }
      write('mistakeBank');
    } else {
      resolveMistake(info.id, true);
    }
    write('userProfile');
    return { xp: xp };
  }

  /* ---------- Sổ tay lỗi sai ---------- */
  function getMistakes() { return S.mistakeBank.slice(); }
  function resolveMistake(questionId, silent) {
    var before = S.mistakeBank.length;
    S.mistakeBank = S.mistakeBank.filter(function (m) { return m.questionId !== questionId; });
    if (S.mistakeBank.length < before) {
      S.userProfile.mistakesResolved += 1;
      write('mistakeBank');
      if (!silent) write('userProfile');
      return true;
    }
    return false;
  }
  function mistakesByTag() {
    var map = {};
    S.mistakeBank.forEach(function (m) {
      var g = map[m.errorTag] || (map[m.errorTag] = { tag: m.errorTag, items: [], total: 0 });
      g.items.push(m); g.total += m.count;
    });
    return Object.keys(map).map(function (k) { return map[k]; }).sort(function (a, b) { return b.total - a.total; });
  }

  /* ---------- SRS (SM-2 rút gọn) ---------- */
  function getCard(id) { return cardIndex.get(id) || null; }
  function cardState(id) {
    var c = cardIndex.get(id);
    if (!c) return 'new';
    if (c.nextReview <= today()) return 'due';
    return (c.reps || 0) >= 3 ? 'mature' : 'learning';
  }
  function previewInterval(cardId, rating) {
    var c = cardIndex.get(cardId) || { interval: 0, easeFactor: 2.5, reps: 0 };
    switch (rating) {
      case 'again': return 0;
      case 'hard': return Math.max(1, Math.round((c.interval || 1) * 1.2));
      case 'good':
        if (c.reps === 0) return 1;
        if (c.reps === 1) return 3;
        return Math.round(c.interval * c.easeFactor);
      case 'easy': return Math.round(Math.max(c.interval, 1) * c.easeFactor * 1.3);
      default: return 1;
    }
  }
  function rateCard(cardId, lessonId, rating) {
    touchStudy();
    var t = today();
    var c = cardIndex.get(cardId);
    if (!c) {
      c = { cardId: cardId, lessonId: lessonId, interval: 0, easeFactor: 2.5, reps: 0, lapses: 0, nextReview: t, lastReview: null };
      S.srsCards.push(c); cardIndex.set(cardId, c);
    }
    var xp = 0;
    switch (rating) {
      case 'again':
        c.reps = 0; c.interval = 1; c.lapses = (c.lapses || 0) + 1;
        c.easeFactor = Math.max(1.3, c.easeFactor - 0.2);
        c.nextReview = t; // ôn lại ngay trong phiên
        break;
      case 'hard':
        c.interval = Math.max(1, Math.round((c.interval || 1) * 1.2));
        c.easeFactor = Math.max(1.3, c.easeFactor - 0.15);
        c.nextReview = addDays(t, c.interval); xp = 1;
        break;
      case 'good':
        if (c.reps === 0) c.interval = 1;
        else if (c.reps === 1) c.interval = 3;
        else c.interval = Math.round(c.interval * c.easeFactor);
        c.reps += 1; c.nextReview = addDays(t, c.interval); xp = 2;
        break;
      case 'easy':
        c.interval = Math.round(Math.max(c.interval, 1) * c.easeFactor * 1.3);
        c.easeFactor = c.easeFactor + 0.15;
        c.reps += 1; c.nextReview = addDays(t, c.interval); xp = 3;
        break;
      default: return c;
    }
    c.lastReview = t;
    write('srsCards');
    if (xp) { S.userProfile.totalXP += xp; write('userProfile'); }
    if (catalog[c.lessonId]) { refreshLesson(c.lessonId); write('lessonProgress'); }
    return c;
  }
  function dueCards(lessonId) {
    var t = today();
    return S.srsCards.filter(function (c) {
      return c.nextReview <= t && (lessonId == null || c.lessonId === lessonId);
    });
  }
  function countDue(lessonId) { return dueCards(lessonId).length; }

  /* ---------- Lịch sử thi ---------- */
  function addExam(entry) {
    S.examHistory.push(entry);
    if (S.examHistory.length > 60) S.examHistory = S.examHistory.slice(-60);
    write('examHistory');
    return S.examHistory.length - 1;
  }
  function updateExam(index, patch) {
    if (!S.examHistory[index]) return;
    Object.assign(S.examHistory[index], patch);
    write('examHistory');
  }
  function latestMock() {
    for (var i = S.examHistory.length - 1; i >= 0; i--) if (S.examHistory[i].mode === 'mock') return S.examHistory[i];
    return null;
  }

  /* ---------- Exam Readiness (0–100) ---------- */
  function totalAttempts() {
    var n = 0;
    Object.keys(S.skillStats).forEach(function (k) { n += S.skillStats[k].attempts || 0; });
    return n;
  }
  function computeReadiness() {
    var avg = avgMastery();
    var mock = latestMock();
    var mockScore = mock ? mock.score : null;
    var p = S.userProfile;
    var resolutionRate;
    if (p.mistakesTotal > 0) resolutionRate = 100 * p.mistakesResolved / p.mistakesTotal;
    else resolutionRate = totalAttempts() > 0 ? 100 : 0;
    var consistency = Math.min(100, currentStreak() / 7 * 100);
    // Công thức: 0.40*mastery + 0.35*mock + 0.15*resolution + 0.10*consistency
    // Nếu chưa thi thử: chuẩn hóa lại trọng số trên 3 thành phần còn lại.
    var score;
    if (mockScore == null) score = (0.40 * avg + 0.15 * resolutionRate + 0.10 * consistency) / 0.65;
    else score = 0.40 * avg + 0.35 * mockScore + 0.15 * resolutionRate + 0.10 * consistency;
    score = Math.max(0, Math.min(100, Math.round(score)));
    var band = score >= 90 ? { id: 'excellent', label: 'Xuất sắc' } :
      score >= 75 ? { id: 'ready', label: 'Sẵn sàng thi' } :
        score >= 50 ? { id: 'progress', label: 'Đang tiến bộ' } : { id: 'foundation', label: 'Cần củng cố nền tảng' };
    return { score: score, avgMastery: Math.round(avg), mock: mockScore, hasMock: mockScore != null, resolutionRate: Math.round(resolutionRate), consistency: Math.round(consistency), band: band };
  }

  /* ---------- Huy hiệu ---------- */
  var BADGES = [
    { id: 'premier_pas', name: 'Premier Pas', desc: 'Hoàn thành Leçon 0', icon: '🚕', test: function () { return isCompleted(0); } },
    { id: 'maitre_rencontres', name: 'Maître des Rencontres', desc: 'Hoàn thành Leçon 1–4', icon: '🤝', test: function () { return [1, 2, 3, 4].every(isCompleted); } },
    { id: 'detective_portraits', name: 'Détective de Portraits', desc: 'Hoàn thành Leçon 5–6', icon: '🕵️', test: function () { return isCompleted(5) && isCompleted(6); } },
    { id: 'pret_examen', name: "Prêt pour l'Examen !", desc: 'Đạt ≥ 80/100 ở đề thi thử 45 phút', icon: '🎓', test: function () { var m = latestMockBest(); return m >= 80; } }
  ];
  function latestMockBest() {
    var best = 0;
    S.examHistory.forEach(function (e) { if (e.mode === 'mock' && e.score > best) best = e.score; });
    return best;
  }
  function earnedBadgeIds() {
    return BADGES.filter(function (b) { return b.test(); }).map(function (b) { return b.id; });
  }
  /** Trả về huy hiệu MỚI đạt (và lưu vào hồ sơ). */
  function checkBadges() {
    var have = {}; S.userProfile.badges.forEach(function (b) { have[b.id] = true; });
    var fresh = [];
    BADGES.forEach(function (b) {
      if (!have[b.id] && b.test()) { S.userProfile.badges.push({ id: b.id, date: today() }); fresh.push(b); }
    });
    if (fresh.length) write('userProfile');
    return fresh;
  }

  /* ---------- Export / Import / Reset ---------- */
  function exportAll() {
    var data = {};
    KEYS.forEach(function (k) { data[k] = S[k]; });
    return JSON.stringify({ app: APP_ID, schemaVersion: SCHEMA_VERSION, exportedAt: new Date().toISOString(), data: data }, null, 2);
  }
  function importAll(text) {
    var o;
    try { o = JSON.parse(text); } catch (e) { throw new Error('File không phải JSON hợp lệ.'); }
    if (!o || o.app !== APP_ID || !isObj(o.data)) throw new Error('File không phải bản xuất tiến độ của ứng dụng này.');
    var d = o.data;
    if (!isObj(d.userProfile) || !isObj(d.lessonProgress) || !Array.isArray(d.srsCards) || !Array.isArray(d.mistakeBank) || !Array.isArray(d.examHistory)) {
      throw new Error('Cấu trúc dữ liệu tiến độ không đầy đủ.');
    }
    S.userProfile = d.userProfile; S.lessonProgress = d.lessonProgress; S.srsCards = d.srsCards;
    S.mistakeBank = d.mistakeBank; S.examHistory = d.examHistory; S.skillStats = isObj(d.skillStats) ? d.skillStats : {};
    normalize();
    Object.keys(catalog).forEach(function (k) { refreshLesson(Number(k)); });
    writeAll();
    return { cards: S.srsCards.length, mistakes: S.mistakeBank.length, exams: S.examHistory.length, xp: S.userProfile.totalXP };
  }
  function resetAll() {
    KEYS.forEach(function (k) { storage.removeItem(k); });
    S = {}; load();
    Object.keys(catalog).forEach(function (k) { refreshLesson(Number(k)); });
    writeAll();
  }

  load();

  root.Store = {
    APP_ID: APP_ID, KEYS: KEYS, BADGES: BADGES,
    init: function (cat) { registerCatalog(cat); },
    state: function () { return S; },
    reload: load,
    today: today, addDays: addDays, diffDays: diffDays,
    _setToday: function (fn) { todayFn = fn; },
    profile: function () { return S.userProfile; },
    updateProfile: updateProfile, touchStudy: touchStudy, currentStreak: currentStreak,
    addXP: addXP, daysUntilExam: daysUntilExam,
    registerCatalog: registerCatalog, getMastery: getMastery, isCompleted: isCompleted, lessonInfo: lessonInfo,
    exerciseScore: exerciseScore, avgMastery: avgMastery, completedCount: completedCount, lessonProgress: lp,
    recordExercise: recordExercise, recordSkill: recordSkill,
    getMistakes: getMistakes, resolveMistake: resolveMistake, mistakesByTag: mistakesByTag,
    getCard: getCard, cardState: cardState, previewInterval: previewInterval, rateCard: rateCard, dueCards: dueCards, countDue: countDue,
    addExam: addExam, updateExam: updateExam, latestMock: latestMock, examHistory: function () { return S.examHistory; },
    skillStats: function () { return S.skillStats; }, totalAttempts: totalAttempts,
    computeReadiness: computeReadiness, checkBadges: checkBadges, earnedBadgeIds: earnedBadgeIds,
    exportAll: exportAll, importAll: importAll, resetAll: resetAll
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.Store;
})(typeof window !== 'undefined' ? window : globalThis);

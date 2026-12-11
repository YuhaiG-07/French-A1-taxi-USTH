/* =====================================================================
 * speech.js — French TTS Engine (Web Speech API)
 * - Ưu tiên giọng fr-FR (fallback fr-CA / fr-*).
 * - 2 tốc độ: 1.0 (Chuẩn) và 0.7 (Chậm).
 * - LUÔN cancel() trước khi đọc câu mới → không chồng tiếng.
 * - Không crash nếu trình duyệt không hỗ trợ / không có giọng Pháp.
 * ===================================================================== */
(function (root) {
  'use strict';

  var synth = null;
  try {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window && typeof window.SpeechSynthesisUtterance !== 'undefined') {
      synth = window.speechSynthesis;
    }
  } catch (e) { synth = null; }

  var voices = [];
  var token = 0;          // chống race-condition khi bấm liên tiếp
  var current = null;     // giữ tham chiếu utterance (tránh bị GC trên Chrome)
  var warnedNoVoice = false;
  var warnedUnsupported = false;
  var listeners = [];

  function loadVoices() {
    if (!synth) return;
    try { voices = synth.getVoices() || []; } catch (e) { voices = []; }
  }
  if (synth) {
    loadVoices();
    try {
      if (typeof synth.addEventListener === 'function') synth.addEventListener('voiceschanged', loadVoices);
      else synth.onvoiceschanged = loadVoices;
    } catch (e) { /* ignore */ }
  }

  function pickVoice() {
    if (!voices.length) loadVoices();
    var fr = voices.filter(function (v) { return /^fr([-_]|$)/i.test(v.lang || ''); });
    return fr.find(function (v) { return /^fr[-_]FR$/i.test(v.lang); }) ||
      fr.find(function (v) { return /^fr[-_]CA$/i.test(v.lang); }) || fr[0] || null;
  }

  /** Làm sạch văn bản trước khi đọc (bỏ chỗ trống, gạch dưới nối âm, ký hiệu). */
  function clean(text) {
    return String(text == null ? '' : text)
      .replace(/_{2,}/g, ', ')
      .replace(/([A-Za-zÀ-ÿ])_([A-Za-zÀ-ÿ])/g, '$1 $2')
      .replace(/\s+\/\s+/g, ', ')
      .replace(/[→↘↗«»*]/g, ' ')
      .replace(/\s+[—–]\s+/g, ', ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function notify(kind) {
    listeners.forEach(function (fn) { try { fn(kind); } catch (e) { /* ignore */ } });
  }

  /** Tạm dừng mọi thẻ <audio> CD đang phát để không chồng tiếng với TTS. */
  function pauseAudioElements() {
    if (typeof document === 'undefined') return;
    try {
      var auds = document.querySelectorAll('audio');
      for (var i = 0; i < auds.length; i++) {
        if (!auds[i].paused) auds[i].pause();
      }
    } catch (e) { /* ignore */ }
  }

  /** Đọc `text` với tốc độ `rate` (1.0 | 0.7). Trả về true nếu đã gửi yêu cầu đọc. */
  function speak(text, rate, onEnd) {
    var t = clean(text);
    if (!t) return false;
    pauseAudioElements();
    if (!synth) {
      if (!warnedUnsupported) { warnedUnsupported = true; notify('unsupported'); }
      return false;
    }
    try { synth.cancel(); } catch (e) { /* ignore */ }
    var my = ++token;
    setTimeout(function () {
      if (my !== token) return; // đã có yêu cầu mới hơn
      try {
        try { synth.resume(); } catch (e) { /* ignore */ }
        var u = new window.SpeechSynthesisUtterance(t);
        var v = pickVoice();
        u.lang = 'fr-FR';
        if (v) { u.voice = v; u.lang = v.lang; }
        else if (!warnedNoVoice) { warnedNoVoice = true; notify('no-french-voice'); }
        u.rate = rate || 1.0;
        u.pitch = 1;
        u.onend = u.onerror = function () { if (current === u) current = null; if (typeof onEnd === 'function') onEnd(); };
        current = u;
        synth.speak(u);
      } catch (e) { if (root.console) console.warn('TTS lỗi:', e); }
    }, 40);
    return true;
  }

  function stop() {
    token++;
    if (synth) { try { synth.cancel(); } catch (e) { /* ignore */ } }
  }

  function status() {
    var v = synth ? pickVoice() : null;
    return { supported: !!synth, hasFrenchVoice: !!v, voice: v ? v.name + ' (' + v.lang + ')' : null };
  }

  root.Speech = {
    speak: speak, stop: stop, status: status, clean: clean,
    onNotice: function (fn) { if (typeof fn === 'function') listeners.push(fn); }
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.Speech;
})(typeof window !== 'undefined' ? window : globalThis);

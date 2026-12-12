/* =====================================================================
 * visual_vocab.js — Từ điển Hình ảnh Trực quan & Visual Quiz (Leçon 0 – Leçon 6)
 *  - 100% vector SVG sắc nét tự vẽ + hỗ trợ image_url (có onerror fallback sang SVG)
 *  - Chế độ Khám phá (Visual Grid) + Luyện Nhìn Hình Đoán Từ (MCQ & Gõ từ có dấu)
 * ===================================================================== */
(function (root) {
  'use strict';

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function shuffle(a) {
    var r = a.slice();
    for (var i = r.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = r[i]; r[i] = r[j]; r[j] = t;
    }
    return r;
  }

  var TOPICS = [
    { id: 'premiers_mots', label: '🌟 Khởi động & Đời sống' },
    { id: 'pays_nationalites', label: '🌍 Quốc gia & Quốc tịch' },
    { id: 'professions', label: '💼 Nghề nghiệp & Công sở' },
    { id: 'nombres_contact', label: '🔢 Số đếm & Liên hệ' },
    { id: 'loisirs_famille', label: '🎨 Sở thích & Gia đình' },
    { id: 'chambre_objets', label: '🛋️ Nội thất & Căn phòng' },
    { id: 'vetements_couleurs', label: '👕 Trang phục & Màu sắc' },
    { id: 'apparence', label: '🧑 Ngoại hình' }
  ];

  /* ---------- SVG Builders (viewBox 0 0 260 165) ---------- */
  function numSVG(n, bg, circleFill) {
    return '<rect width="260" height="165" rx="12" fill="' + bg + '"/>' +
      '<circle cx="130" cy="82" r="54" fill="' + circleFill + '"/>' +
      '<text x="130" y="99" text-anchor="middle" fill="#FFFFFF" font-size="48" font-weight="800">' + esc(n) + '</text>';
  }

  function colorSwatchSVG(fill, stroke, bg) {
    return '<rect width="260" height="165" rx="12" fill="' + bg + '"/>' +
      '<path d="M130 28 C162 66 176 92 176 112 A46 46 0 1 1 84 112 C84 92 98 66 130 28 Z" fill="' + fill + '" stroke="' + stroke + '" stroke-width="4"/>' +
      '<ellipse cx="114" cy="102" rx="10" ry="16" fill="rgba(255,255,255,.32)" transform="rotate(-18 114 102)"/>';
  }

  function flagSVG(country, landmark) {
    var inner = '<rect width="260" height="165" rx="12" fill="#F1F5F9"/>';
    if (country === 'france') {
      inner += '<rect x="45" y="28" width="56" height="108" fill="#1D4ED8"/><rect x="101" y="28" width="58" height="108" fill="#FFFFFF"/><rect x="159" y="28" width="56" height="108" fill="#DC2626"/>';
      if (landmark) inner += '<path d="M130 42 L123 94 L110 128 H150 L137 94 Z" fill="rgba(15,23,42,.38)"/>';
    } else if (country === 'italie') {
      inner += '<rect x="45" y="28" width="56" height="108" fill="#16A34A"/><rect x="101" y="28" width="58" height="108" fill="#FFFFFF"/><rect x="159" y="28" width="56" height="108" fill="#DC2626"/>';
      if (landmark) inner += '<rect x="120" y="54" width="22" height="72" rx="3" fill="rgba(15,23,42,.3)" transform="rotate(8 131 90)"/>';
    } else if (country === 'belgique') {
      inner += '<rect x="45" y="28" width="56" height="108" fill="#111827"/><rect x="101" y="28" width="58" height="108" fill="#FACC15"/><rect x="159" y="28" width="56" height="108" fill="#DC2626"/>';
    } else if (country === 'allemagne') {
      inner += '<rect x="45" y="28" width="170" height="36" fill="#111827"/><rect x="45" y="64" width="170" height="36" fill="#DC2626"/><rect x="45" y="100" width="170" height="36" fill="#FACC15"/>';
    } else if (country === 'espagne') {
      inner += '<rect x="45" y="28" width="170" height="27" fill="#DC2626"/><rect x="45" y="55" width="170" height="54" fill="#FACC15"/><rect x="45" y="109" width="170" height="27" fill="#DC2626"/><circle cx="96" cy="82" r="12" fill="#B91C1C"/>';
    } else if (country === 'pologne') {
      inner += '<rect x="45" y="28" width="170" height="54" fill="#FFFFFF"/><rect x="45" y="82" width="170" height="54" fill="#DC2626"/>';
    } else if (country === 'japon') {
      inner += '<rect x="45" y="28" width="170" height="108" fill="#FFFFFF"/><circle cx="130" cy="82" r="30" fill="#DC2626"/>';
      if (landmark) inner += '<polygon points="64,136 112,86 148,86 196,136" fill="rgba(30,41,59,.35)"/><polygon points="104,95 112,86 148,86 156,95 140,100 120,100" fill="#FFFFFF"/>';
    } else if (country === 'chine') {
      inner += '<rect x="45" y="28" width="170" height="108" fill="#DC2626"/><polygon points="72,44 76,56 88,56 78,63 82,75 72,68 62,75 66,63 56,56 68,56" fill="#FACC15"/>';
    } else if (country === 'usa') {
      inner += '<rect x="45" y="28" width="170" height="108" fill="#FFFFFF"/>';
      for (var k = 0; k < 6; k++) inner += '<rect x="45" y="' + (28 + k * 18) + '" width="170" height="9" fill="#DC2626"/>';
      inner += '<rect x="45" y="28" width="76" height="54" fill="#1E3A8A"/><circle cx="64" cy="44" r="3" fill="#fff"/><circle cx="84" cy="44" r="3" fill="#fff"/><circle cx="102" cy="44" r="3" fill="#fff"/><circle cx="74" cy="60" r="3" fill="#fff"/><circle cx="94" cy="60" r="3" fill="#fff"/>';
    } else if (country === 'autriche') {
      inner += '<rect x="45" y="28" width="170" height="36" fill="#DC2626"/><rect x="45" y="64" width="170" height="36" fill="#FFFFFF"/><rect x="45" y="100" width="170" height="36" fill="#DC2626"/>';
    } else if (country === 'suisse') {
      inner += '<rect x="45" y="28" width="170" height="108" fill="#DC2626"/><rect x="118" y="48" width="24" height="68" fill="#FFFFFF"/><rect x="96" y="70" width="68" height="24" fill="#FFFFFF"/>';
    } else if (country === 'grece') {
      inner += '<rect x="45" y="28" width="170" height="108" fill="#FFFFFF"/>';
      for (var g = 0; g < 5; g++) inner += '<rect x="45" y="' + (28 + g * 24) + '" width="170" height="12" fill="#2563EB"/>';
      inner += '<rect x="45" y="28" width="60" height="60" fill="#2563EB"/><rect x="70" y="28" width="10" height="60" fill="#FFFFFF"/><rect x="45" y="53" width="60" height="10" fill="#FFFFFF"/>';
    } else if (country === 'mexique') {
      inner += '<rect x="45" y="28" width="56" height="108" fill="#16A34A"/><rect x="101" y="28" width="58" height="108" fill="#FFFFFF"/><rect x="159" y="28" width="56" height="108" fill="#DC2626"/><circle cx="130" cy="82" r="14" fill="#92400E"/>';
    } else if (country === 'canada') {
      inner += '<rect x="45" y="28" width="44" height="108" fill="#DC2626"/><rect x="89" y="28" width="82" height="108" fill="#FFFFFF"/><rect x="171" y="28" width="44" height="108" fill="#DC2626"/><polygon points="130,52 138,72 156,70 142,84 148,100 130,92 112,100 118,84 104,70 122,72" fill="#DC2626"/>';
    } else if (country === 'russie') {
      inner += '<rect x="45" y="28" width="170" height="36" fill="#FFFFFF"/><rect x="45" y="64" width="170" height="36" fill="#2563EB"/><rect x="45" y="100" width="170" height="36" fill="#DC2626"/>';
    }
    if (landmark && country !== 'france' && country !== 'italie' && country !== 'japon') {
      inner += '<circle cx="196" cy="118" r="18" fill="#0EA5E9" stroke="#fff" stroke-width="2"/><path d="M180 118 H212 M196 100 V136" stroke="#fff" stroke-width="1.5"/>';
    }
    return inner + '<rect x="45" y="28" width="170" height="108" fill="none" stroke="#CBD5E1" stroke-width="2"/>';
  }

  function prepSVG(kind) {
    var box = '<rect x="86" y="74" width="88" height="60" rx="6" fill="#B45309" stroke="#78350F" stroke-width="3"/>';
    var ball = function (cx, cy) { return '<circle cx="' + cx + '" cy="' + cy + '" r="20" fill="#E11D48" stroke="#9F1239" stroke-width="2.5"/><circle cx="' + (cx - 6) + '" cy="' + (cy - 6) + '" r="5" fill="rgba(255,255,255,.45)"/>'; };
    if (kind === 'sur') return '<rect width="260" height="165" rx="12" fill="#FFFBEB"/>' + box + ball(130, 52);
    if (kind === 'sous') return '<rect width="260" height="165" rx="12" fill="#EFF6FF"/><rect x="64" y="42" width="132" height="14" rx="4" fill="#92400E"/><rect x="74" y="56" width="12" height="82" fill="#78350F"/><rect x="174" y="56" width="12" height="82" fill="#78350F"/>' + ball(130, 114);
    if (kind === 'contre') return '<rect width="260" height="165" rx="12" fill="#F8FAFC"/><rect x="40" y="20" width="22" height="125" fill="#94A3B8"/><rect x="62" y="84" width="90" height="61" rx="4" fill="#B45309" stroke="#78350F" stroke-width="2.5"/>';
    if (kind === 'a_cote') return '<rect width="260" height="165" rx="12" fill="#F0FDF4"/><rect x="54" y="68" width="76" height="68" rx="6" fill="#2563EB"/>' + ball(168, 116);
    if (kind === 'devant') return '<rect width="260" height="165" rx="12" fill="#EFF6FF"/>' + box + ball(130, 124);
    if (kind === 'derriere') return '<rect width="260" height="165" rx="12" fill="#F8FAFC"/>' + ball(154, 72) + box;
    if (kind === 'dans') return '<rect width="260" height="165" rx="12" fill="#ECFEFF"/><path d="M86 64 V134 H174 V64" fill="#E0F2FE" stroke="#0284C7" stroke-width="5"/>' + ball(130, 108);
    if (kind === 'au_dessus') return '<rect width="260" height="165" rx="12" fill="#FFFBEB"/>' + box + ball(130, 34);
    if (kind === 'au_dessous') return '<rect width="260" height="165" rx="12" fill="#F1F5F9"/><rect x="86" y="34" width="88" height="44" rx="6" fill="#B45309" stroke="#78350F" stroke-width="3"/>' + ball(130, 122);
    // entre
    return '<rect width="260" height="165" rx="12" fill="#FDF2F8"/><rect x="34" y="64" width="60" height="72" rx="6" fill="#2563EB"/><rect x="166" y="64" width="60" height="72" rx="6" fill="#2563EB"/>' + ball(130, 114);
  }

  function personPortrait(o) {
    // o: { bg, shirt, hair, longHair, tall, tie, hat, bag, glass }
    var sc = o.tall === 'high' ? 1.06 : (o.tall === 'low' ? 0.78 : 0.95);
    var hair = o.hair || '#451A03';
    var s = '<rect width="260" height="165" rx="12" fill="' + (o.bg || '#EFF6FF') + '"/>';
    s += '<line x1="20" y1="148" x2="240" y2="148" stroke="#CBD5E1" stroke-width="2"/>';
    if (o.tall) {
      s += '<line x1="208" y1="24" x2="208" y2="146" stroke="#64748B" stroke-width="2" stroke-dasharray="4 3"/>';
      s += '<polygon points="208,' + (o.tall === 'high' ? '20 202,32 214,32' : '58 202,46 214,46') + '" fill="#E11D48"/>';
    }
    s += '<g transform="translate(130 148) scale(' + sc + ') translate(-130 -148)">';
    if (o.longHair) s += '<path d="M98 62 Q94 22 130 22 Q166 22 162 62 L166 102 L94 102 Z" fill="' + hair + '"/>';
    s += '<path d="M84 148 Q84 88 130 88 Q176 88 176 148 Z" fill="' + (o.shirt || '#2563EB') + '"/>';
    if (o.tie) s += '<polygon points="130,88 124,104 130,132 136,104" fill="#DC2626"/>';
    if (o.apron) s += '<rect x="104" y="96" width="52" height="52" rx="4" fill="#FFFFFF" stroke="#CBD5E1"/>';
    s += '<rect x="122" y="74" width="16" height="18" fill="#F2C9A0"/>';
    s += '<circle cx="130" cy="54" r="24" fill="#F2C9A0"/>';
    if (o.longHair) s += '<path d="M106 52 Q108 26 130 26 Q152 26 154 52 Q142 36 130 36 Q118 36 106 52 Z" fill="' + hair + '"/>';
    else s += '<path d="M106 50 Q108 24 130 24 Q152 24 154 50 Q142 36 130 36 Q118 36 106 50 Z" fill="' + hair + '"/>';
    s += '<circle cx="121" cy="55" r="2.6" fill="#1F2937"/><circle cx="139" cy="55" r="2.6" fill="#1F2937"/>';
    s += '<path d="M122 65 Q130 71 138 65" stroke="#9A3412" stroke-width="2.2" fill="none" stroke-linecap="round"/>';
    if (o.glass) s += '<circle cx="121" cy="55" r="8" fill="rgba(186,230,253,.35)" stroke="#0F172A" stroke-width="2"/><circle cx="139" cy="55" r="8" fill="rgba(186,230,253,.35)" stroke="#0F172A" stroke-width="2"/><line x1="129" y1="55" x2="131" y2="55" stroke="#0F172A" stroke-width="2"/>';
    if (o.bag) s += '<rect x="164" y="106" width="32" height="24" rx="4" fill="#78350F"/><rect x="174" y="100" width="12" height="6" fill="none" stroke="#78350F" stroke-width="2"/>';
    s += '</g>';
    return s;
  }

  function getSVGInner(key, opts) {
    var quiz = !!(opts && opts.quizMode);
    var direct = {
      // Leçon 0
      musique: '<rect width="260" height="165" rx="12" fill="#FDF2F8"/><circle cx="102" cy="116" r="18" fill="#DB2777"/><circle cx="164" cy="102" r="18" fill="#9333EA"/><path d="M116 116 V46 L178 34 V102" fill="none" stroke="#4F46E5" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/><line x1="116" y1="60" x2="178" y2="48" stroke="#4F46E5" stroke-width="6"/>',
      sport: '<rect width="260" height="165" rx="12" fill="#ECFDF5"/><circle cx="88" cy="86" r="36" fill="#F97316" stroke="#9A3412" stroke-width="3"/><path d="M52 86 H124 M88 50 V122 M64 60 Q88 86 64 112 M112 60 Q88 86 112 112" fill="none" stroke="#9A3412" stroke-width="2.5"/><rect x="148" y="42" width="60" height="84" rx="8" fill="#2563EB"/><circle cx="178" cy="72" r="14" fill="#FACC15"/><path d="M162 114 L178 90 L194 114 Z" fill="#FFFFFF"/>',
      mode: '<rect width="260" height="165" rx="12" fill="#FFF1F2"/><path d="M130 28 C130 18 144 18 144 28 C144 36 130 38 130 46" fill="none" stroke="#64748B" stroke-width="4" stroke-linecap="round"/><path d="M76 74 L130 46 L184 74" fill="none" stroke="#64748B" stroke-width="5" stroke-linecap="round"/><path d="M98 66 H162 L176 142 H84 Z" fill="#E11D48" stroke="#9F1239" stroke-width="3"/>',
      guide: '<rect width="260" height="165" rx="12" fill="#EFF6FF"/><rect x="74" y="22" width="112" height="122" rx="8" fill="#2563EB" stroke="#1E40AF" stroke-width="3"/><rect x="86" y="22" width="12" height="122" fill="#1D4ED8"/><circle cx="136" cy="70" r="24" fill="#DBEAFE"/><path d="M136 46 V94 M112 70 H160 M120 54 Q136 70 120 86 M152 54 Q136 70 152 86" fill="none" stroke="#1E40AF" stroke-width="2"/><line x1="108" y1="114" x2="164" y2="114" stroke="#fff" stroke-width="4" stroke-linecap="round"/>',
      interview: '<rect width="260" height="165" rx="12" fill="#F5F3FF"/><rect x="114" y="34" width="32" height="58" rx="16" fill="#475569" stroke="#1E293B" stroke-width="3"/><path d="M98 76 A32 32 0 0 0 162 76" fill="none" stroke="#7C3AED" stroke-width="4"/><line x1="130" y1="108" x2="130" y2="134" stroke="#7C3AED" stroke-width="5"/><line x1="106" y1="134" x2="154" y2="134" stroke="#7C3AED" stroke-width="5" stroke-linecap="round"/><path d="M52 52 H88 V76 H66 L54 86 V76 H52 Z" fill="#C4B5FD"/><path d="M172 44 H210 V70 H198 L206 82 L188 70 H172 Z" fill="#A5B4FC"/>',
      num_1: numSVG('1', '#EFF6FF', '#2563EB'),
      num_5: numSVG('5', '#ECFDF5', '#059669'),
      num_8: numSVG('8', '#FFFBEB', '#D97706'),
      num_11: numSVG('11', '#FDF2F8', '#DB2777'),
      num_12: numSVG('12', '#F5F3FF', '#7C3AED'),
      num_16: numSVG('16', '#FFF1F2', '#E11D48'),
      num_17: numSVG('17', '#ECFEFF', '#0891B2'),
      num_61: numSVG('61', '#EFF6FF', '#1D4ED8'),
      num_69: numSVG('69', '#ECFDF5', '#16A34A'),

      // Leçon 1
      monsieur: personPortrait({ bg: '#EFF6FF', shirt: '#1E3A8A', tie: true, hair: '#334155' }),
      madame: personPortrait({ bg: '#FDF2F8', shirt: '#BE185D', longHair: true, hair: '#5A3825' }),
      femme: personPortrait({ bg: '#FFF1F2', shirt: '#EC4899', longHair: true, hair: '#78350F' }),
      homme: personPortrait({ bg: '#F1F5F9', shirt: '#2563EB', hair: '#1E293B' }),
      flag_france: flagSVG('france', false),
      flag_italie: flagSVG('italie', false),
      flag_espagne: flagSVG('espagne', false),
      flag_allemagne: flagSVG('allemagne', false),
      flag_pologne: flagSVG('pologne', false),
      flag_usa: flagSVG('usa', false),

      // Leçon 2
      professeur: '<rect width="260" height="165" rx="12" fill="#ECFDF5"/><rect x="44" y="24" width="172" height="84" rx="4" fill="#065F46" stroke="#92400E" stroke-width="5"/><line x1="68" y1="54" x2="148" y2="54" stroke="#E2E8F0" stroke-width="4" stroke-linecap="round"/><line x1="68" y1="74" x2="124" y2="74" stroke="#A7F3D0" stroke-width="4" stroke-linecap="round"/><circle cx="176" cy="96" r="18" fill="#F2C9A0"/><path d="M148 150 Q148 116 176 116 Q204 116 204 150 Z" fill="#2563EB"/>',
      directeur: personPortrait({ bg: '#EFF6FF', shirt: '#1E293B', tie: true, glass: true, bag: true, hair: '#475569' }),
      directrice: personPortrait({ bg: '#F5F3FF', shirt: '#4F46E5', longHair: true, glass: true, bag: true, hair: '#451A03' }),
      assistant: personPortrait({ bg: '#ECFEFF', shirt: '#0284C7', hair: '#78350F' }),
      assistante: personPortrait({ bg: '#FDF2F8', shirt: '#0D9488', longHair: true, hair: '#92400E' }),
      secretaire: '<rect width="260" height="165" rx="12" fill="#F8FAFC"/><circle cx="130" cy="46" r="18" fill="#F2C9A0"/><path d="M108 50 Q108 24 130 24 Q152 24 152 50 Z" fill="#78350F"/><path d="M96 110 Q96 76 130 76 Q164 76 164 110 Z" fill="#0EA5E9"/><rect x="46" y="106" width="168" height="36" rx="4" fill="#92400E"/><rect x="100" y="76" width="60" height="34" rx="4" fill="#334155"/><rect x="106" y="81" width="48" height="24" fill="#BAE6FD"/>',
      bureau: '<rect width="260" height="165" rx="12" fill="#F1F5F9"/><rect x="44" y="88" width="172" height="14" rx="3" fill="#92400E"/><rect x="54" y="102" width="16" height="44" fill="#78350F"/><rect x="190" y="102" width="40" height="44" fill="#B45309"/><rect x="86" y="44" width="62" height="38" rx="3" fill="#1E293B"/><rect x="91" y="49" width="52" height="28" fill="#60A5FA"/><rect x="108" y="82" width="18" height="6" fill="#475569"/><rect x="172" y="64" width="22" height="24" rx="2" fill="#FACC15"/>',
      the: '<rect width="260" height="165" rx="12" fill="#ECFDF5"/><ellipse cx="130" cy="128" rx="56" ry="11" fill="#D1FAE5" stroke="#10B981" stroke-width="2"/><path d="M88 74 H168 L158 122 Q130 132 98 122 Z" fill="#FFFFFF" stroke="#047857" stroke-width="3"/><path d="M167 84 Q188 84 188 100 Q188 114 162 114" fill="none" stroke="#047857" stroke-width="5"/><ellipse cx="128" cy="74" rx="40" ry="7" fill="#16A34A"/><line x1="142" y1="74" x2="148" y2="96" stroke="#94A3B8" stroke-width="2"/><rect x="142" y="96" width="12" height="14" rx="2" fill="#FDE047" stroke="#CA8A04"/>',
      flag_belgique: flagSVG('belgique', false),
      flag_japon: flagSVG('japon', false),
      flag_chine: flagSVG('chine', false),
      pays_france: flagSVG('france', true),
      pays_japon: flagSVG('japon', true),
      pays_italie: flagSVG('italie', true),

      // Leçon 3
      salut: '<rect width="260" height="165" rx="12" fill="#FEFCE8"/><circle cx="130" cy="60" r="24" fill="#F2C9A0"/><path d="M106 54 Q108 28 130 28 Q152 28 154 54 Z" fill="#451A03"/><path d="M88 144 Q88 92 130 92 Q172 92 172 144 Z" fill="#3B82F6"/><circle cx="121" cy="60" r="2.5" fill="#1F2937"/><circle cx="139" cy="60" r="2.5" fill="#1F2937"/><path d="M120 71 Q130 80 140 71" stroke="#9A3412" stroke-width="2.5" fill="none"/><path d="M164 114 L190 66" stroke="#F2C9A0" stroke-width="14" stroke-linecap="round"/><path d="M180 48 Q196 40 206 54" fill="none" stroke="#F59E0B" stroke-width="3" stroke-linecap="round"/>',
      bonsoir: '<rect width="260" height="165" rx="12" fill="#1E1B4B"/><path d="M0 116 Q130 96 260 116 V165 H0 Z" fill="#312E81"/><path d="M160 36 A32 32 0 1 0 198 74 A24 24 0 1 1 160 36 Z" fill="#FDE047"/><circle cx="72" cy="48" r="3" fill="#fff"/><circle cx="102" cy="36" r="2" fill="#fff"/><circle cx="62" cy="80" r="2.5" fill="#fff"/>',
      bonne_nuit: '<rect width="260" height="165" rx="12" fill="#0F172A"/><rect x="44" y="96" width="172" height="32" rx="6" fill="#6366F1"/><rect x="52" y="78" width="44" height="18" rx="7" fill="#FFFFFF"/><circle cx="76" cy="74" r="14" fill="#F2C9A0"/><path d="M172 28 A22 22 0 1 0 198 56 A16 16 0 1 1 172 28 Z" fill="#FACC15"/><text x="116" y="64" fill="#93C5FD" font-size="16" font-weight="800">Z</text><text x="132" y="48" fill="#93C5FD" font-size="20" font-weight="800">Z</text>',
      au_revoir: '<rect width="260" height="165" rx="12" fill="#F0FDF4"/><rect x="86" y="22" width="88" height="122" rx="4" fill="#D97706" stroke="#78350F" stroke-width="4"/><polygon points="86,22 146,34 146,132 86,144" fill="#F59E0B" stroke="#78350F" stroke-width="3"/><circle cx="136" cy="84" r="5" fill="#78350F"/><circle cx="188" cy="70" r="16" fill="#F2C9A0"/><path d="M168 142 Q168 94 188 94 Q208 94 208 142 Z" fill="#2563EB"/><path d="M168 106 L150 82" stroke="#F2C9A0" stroke-width="9" stroke-linecap="round"/>',
      adresse: '<rect width="260" height="165" rx="12" fill="#F8FAFC"/><path d="M130 22 C100 22 76 46 76 76 C76 112 130 148 130 148 C130 148 184 112 184 76 C184 46 160 22 130 22 Z" fill="#E11D48"/><circle cx="130" cy="74" r="22" fill="#FFFFFF"/><path d="M116 74 L130 62 L144 74 V88 H116 Z" fill="#E11D48"/>',
      bebe: '<rect width="260" height="165" rx="12" fill="#FFFBEB"/><circle cx="130" cy="76" r="36" fill="#F2C9A0"/><path d="M124 40 Q130 26 138 38" fill="none" stroke="#92400E" stroke-width="4" stroke-linecap="round"/><circle cx="116" cy="72" r="4" fill="#1F2937"/><circle cx="144" cy="72" r="4" fill="#1F2937"/><circle cx="130" cy="88" r="8" fill="#38BDF8" stroke="#0284C7" stroke-width="2"/><ellipse cx="104" cy="82" rx="6" ry="4" fill="#FDA4AF"/><ellipse cx="156" cy="82" rx="6" ry="4" fill="#FDA4AF"/>',
      garcon: personPortrait({ bg: '#EFF6FF', shirt: '#0EA5E9', tall: 'low', hair: '#78350F' }),
      fille: personPortrait({ bg: '#FDF2F8', shirt: '#F43F5E', longHair: true, tall: 'low', hair: '#D97706' }),

      // Leçon 4
      litterature: '<rect width="260" height="165" rx="12" fill="#FEF3C7"/><rect x="52" y="96" width="124" height="22" rx="3" fill="#1D4ED8"/><rect x="64" y="72" width="120" height="24" rx="3" fill="#DC2626"/><rect x="56" y="48" width="116" height="24" rx="3" fill="#16A34A"/><path d="M188 118 L214 38 L224 44 L196 118 Z" fill="#FFFFFF" stroke="#B45309" stroke-width="2"/>',
      nature: '<rect width="260" height="165" rx="12" fill="#DCFCE7"/><rect x="0" y="114" width="260" height="51" fill="#22C55E"/><polygon points="48,114 96,46 144,114" fill="#15803D"/><polygon points="108,114 156,58 204,114" fill="#166534"/><circle cx="206" cy="44" r="16" fill="#FACC15"/><rect x="192" y="94" width="12" height="32" fill="#78350F"/><circle cx="198" cy="80" r="24" fill="#16A34A"/>',
      musique_classique: '<rect width="260" height="165" rx="12" fill="#FFFBEB"/><path d="M116 96 C94 96 90 128 114 138 C134 146 158 134 154 110 C150 94 142 88 144 74 C146 60 156 50 144 40 C134 32 122 44 126 58 C128 70 124 88 116 96 Z" fill="#B45309" stroke="#78350F" stroke-width="3"/><line x1="146" y1="22" x2="112" y2="140" stroke="#78350F" stroke-width="4" stroke-linecap="round"/><line x1="168" y1="54" x2="212" y2="114" stroke="#451A03" stroke-width="3"/>',
      volleyball: '<rect width="260" height="165" rx="12" fill="#FEFCE8"/><line x1="0" y1="112" x2="260" y2="112" stroke="#94A3B8" stroke-width="4"/><line x1="20" y1="96" x2="240" y2="96" stroke="#CBD5E1" stroke-width="2" stroke-dasharray="6 4"/><circle cx="130" cy="68" r="38" fill="#FFFFFF" stroke="#2563EB" stroke-width="3"/><path d="M96 52 Q130 74 164 52 M96 84 Q130 62 164 84 M130 30 Q144 68 130 106" fill="none" stroke="#FACC15" stroke-width="5"/>',
      golf: '<rect width="260" height="165" rx="12" fill="#ECFDF5"/><ellipse cx="130" cy="130" rx="92" ry="18" fill="#16A34A"/><ellipse cx="154" cy="128" rx="14" ry="5" fill="#1E293B"/><line x1="154" y1="36" x2="154" y2="128" stroke="#FFFFFF" stroke-width="4"/><polygon points="154,36 200,50 154,64" fill="#DC2626"/><circle cx="96" cy="124" r="10" fill="#FFFFFF" stroke="#94A3B8" stroke-width="2"/>',
      danse: '<rect width="260" height="165" rx="12" fill="#FDF2F8"/><circle cx="130" cy="36" r="14" fill="#F2C9A0"/><path d="M96 54 Q130 72 164 46" fill="none" stroke="#F2C9A0" stroke-width="7" stroke-linecap="round"/><path d="M122 52 H138 L166 104 H94 Z" fill="#EC4899"/><line x1="122" y1="104" x2="110" y2="142" stroke="#F2C9A0" stroke-width="6" stroke-linecap="round"/><line x1="138" y1="104" x2="158" y2="132" stroke="#F2C9A0" stroke-width="6" stroke-linecap="round"/>',
      photographie: '<rect width="260" height="165" rx="12" fill="#F1F5F9"/><rect x="44" y="40" width="112" height="82" rx="10" fill="#1E293B"/><rect x="78" y="28" width="36" height="14" rx="3" fill="#334155"/><circle cx="100" cy="81" r="24" fill="#0EA5E9" stroke="#E2E8F0" stroke-width="4"/><rect x="148" y="54" width="70" height="58" rx="4" fill="#FFFFFF" stroke="#64748B" stroke-width="2" transform="rotate(8 183 83)"/><rect x="156" y="62" width="54" height="36" fill="#86EFAC" transform="rotate(8 183 83)"/>',
      pere: personPortrait({ bg: '#EFF6FF', shirt: '#1E40AF', tie: true, glass: true, hair: '#64748B' }),
      mere: personPortrait({ bg: '#FFF1F2', shirt: '#E11D48', longHair: true, hair: '#78350F' }),
      frere: personPortrait({ bg: '#ECFDF5', shirt: '#16A34A', hair: '#451A03' }),
      correspondant: '<rect width="260" height="165" rx="12" fill="#EFF6FF"/><rect x="34" y="34" width="84" height="58" rx="6" fill="#FFFFFF" stroke="#2563EB" stroke-width="2.5"/><polyline points="36,38 76,66 116,38" fill="none" stroke="#2563EB" stroke-width="2.5"/><circle cx="182" cy="64" r="20" fill="#F2C9A0"/><path d="M154 142 Q154 94 182 94 Q210 94 210 142 Z" fill="#16A34A"/><path d="M108 106 Q130 120 150 100" fill="none" stroke="#2563EB" stroke-width="3" stroke-dasharray="4 4"/>',
      serveur: '<rect width="260" height="165" rx="12" fill="#FFFBEB"/><circle cx="110" cy="48" r="18" fill="#F2C9A0"/><path d="M84 144 Q84 82 110 82 Q136 82 136 144 Z" fill="#1E293B"/><polygon points="102,84 118,84 110,94" fill="#FFFFFF"/><ellipse cx="174" cy="84" rx="42" ry="8" fill="#94A3B8"/><rect x="156" y="54" width="20" height="28" rx="2" fill="#FFFFFF" stroke="#475569" stroke-width="2"/><path d="M192 50 H206 L202 82 H196 Z" fill="#FDE047"/>',

      // Leçon 5
      chambre: '<rect width="260" height="165" rx="12" fill="#FEF3C7"/><rect x="0" y="128" width="260" height="37" fill="#D6B98C"/><rect x="26" y="28" width="56" height="60" rx="3" fill="#BAE6FD" stroke="#78350F" stroke-width="4"/><rect x="128" y="88" width="106" height="44" rx="5" fill="#A5B4FC" stroke="#4F46E5" stroke-width="2"/><rect x="194" y="72" width="32" height="16" rx="5" fill="#FFFFFF"/><rect x="34" y="96" width="76" height="12" fill="#92400E"/><rect x="42" y="108" width="8" height="26" fill="#78350F"/><rect x="94" y="108" width="8" height="26" fill="#78350F"/>',
      mur: '<rect width="260" height="165" rx="12" fill="#FEE2E2"/><rect x="24" y="24" width="212" height="118" rx="4" fill="#FCA5A5" stroke="#991B1B" stroke-width="3"/><line x1="24" y1="64" x2="236" y2="64" stroke="#991B1B" stroke-width="2"/><line x1="24" y1="104" x2="236" y2="104" stroke="#991B1B" stroke-width="2"/><line x1="94" y1="24" x2="94" y2="64" stroke="#991B1B" stroke-width="2"/><line x1="166" y1="24" x2="166" y2="64" stroke="#991B1B" stroke-width="2"/><line x1="130" y1="64" x2="130" y2="104" stroke="#991B1B" stroke-width="2"/><line x1="94" y1="104" x2="94" y2="142" stroke="#991B1B" stroke-width="2"/><line x1="166" y1="104" x2="166" y2="142" stroke="#991B1B" stroke-width="2"/>',
      fenetre: '<rect width="260" height="165" rx="12" fill="#FEFCE8"/><rect x="64" y="20" width="132" height="124" rx="6" fill="#BAE6FD" stroke="#78350F" stroke-width="7"/><line x1="130" y1="20" x2="130" y2="144" stroke="#78350F" stroke-width="5"/><line x1="64" y1="82" x2="196" y2="82" stroke="#78350F" stroke-width="5"/><circle cx="100" cy="48" r="12" fill="#FDE047"/>',
      porte: '<rect width="260" height="165" rx="12" fill="#F8FAFC"/><rect x="82" y="16" width="96" height="134" rx="4" fill="#B45309" stroke="#78350F" stroke-width="5"/><rect x="96" y="30" width="68" height="44" rx="2" fill="#D97706"/><rect x="96" y="88" width="68" height="44" rx="2" fill="#D97706"/><circle cx="164" cy="84" r="6" fill="#FACC15"/>',
      fauteuil: '<rect width="260" height="165" rx="12" fill="#F5F3FF"/><rect x="66" y="32" width="128" height="86" rx="18" fill="#8B5CF6"/><rect x="50" y="78" width="28" height="62" rx="10" fill="#6D28D9"/><rect x="182" y="78" width="28" height="62" rx="10" fill="#6D28D9"/><rect x="74" y="96" width="112" height="36" rx="8" fill="#7C3AED"/><rect x="74" y="132" width="12" height="16" fill="#4C1D95"/><rect x="174" y="132" width="12" height="16" fill="#4C1D95"/>',
      livre: '<rect width="260" height="165" rx="12" fill="#EFF6FF"/><rect x="68" y="24" width="124" height="118" rx="6" fill="#DC2626" stroke="#991B1B" stroke-width="3"/><rect x="68" y="24" width="18" height="118" fill="#991B1B"/><rect x="98" y="48" width="74" height="24" rx="3" fill="#FEF2F2"/>',
      affiche: '<rect width="260" height="165" rx="12" fill="#F1F5F9"/><rect x="74" y="18" width="112" height="128" rx="4" fill="#FFFFFF" stroke="#334155" stroke-width="4"/><circle cx="152" cy="46" r="12" fill="#FACC15"/><polygon points="88,128 122,68 152,128" fill="#22C55E"/><polygon points="128,128 156,82 178,128" fill="#15803D"/>',
      vase: '<rect width="260" height="165" rx="12" fill="#ECFEFF"/><path d="M108 42 H152 L144 68 C168 88 164 138 144 144 H116 C96 138 92 88 116 68 Z" fill="#38BDF8" stroke="#0284C7" stroke-width="3"/><ellipse cx="130" cy="42" rx="22" ry="6" fill="#0284C7"/>',
      fleur: '<rect width="260" height="165" rx="12" fill="#FDF2F8"/><line x1="130" y1="68" x2="130" y2="146" stroke="#16A34A" stroke-width="6"/><ellipse cx="110" cy="112" rx="18" ry="8" fill="#22C55E" transform="rotate(-24 110 112)"/><circle cx="130" cy="36" r="16" fill="#FB7185"/><circle cx="156" cy="54" r="16" fill="#FB7185"/><circle cx="148" cy="82" r="16" fill="#FB7185"/><circle cx="112" cy="82" r="16" fill="#FB7185"/><circle cx="104" cy="54" r="16" fill="#FB7185"/><circle cx="130" cy="62" r="15" fill="#FACC15"/>',
      ordinateur: '<rect width="260" height="165" rx="12" fill="#EFF6FF"/><rect x="58" y="26" width="144" height="90" rx="6" fill="#1E293B"/><rect x="66" y="34" width="128" height="72" fill="#38BDF8"/><polygon points="44,120 216,120 228,142 32,142" fill="#94A3B8" stroke="#475569" stroke-width="2"/>',
      telephone_obj: '<rect width="260" height="165" rx="12" fill="#F1F5F9"/><rect x="92" y="18" width="76" height="130" rx="14" fill="#1E293B"/><rect x="100" y="30" width="60" height="96" rx="4" fill="#60A5FA"/><circle cx="130" cy="136" r="5" fill="#94A3B8"/>',
      sac: '<rect width="260" height="165" rx="12" fill="#FFFBEB"/><path d="M98 54 C98 28 162 28 162 54" fill="none" stroke="#92400E" stroke-width="8" stroke-linecap="round"/><rect x="64" y="54" width="132" height="86" rx="14" fill="#D97706" stroke="#78350F" stroke-width="3"/><path d="M64 84 H196" stroke="#78350F" stroke-width="3"/><rect x="118" y="76" width="24" height="18" rx="4" fill="#FDE047"/>',
      chapeau: '<rect width="260" height="165" rx="12" fill="#F8FAFC"/><rect x="86" y="42" width="88" height="62" rx="18" fill="#1F2937"/><rect x="86" y="84" width="88" height="12" fill="#DC2626"/><ellipse cx="130" cy="106" rx="84" ry="18" fill="#111827"/>',
      chat: '<rect width="260" height="165" rx="12" fill="#FFF7ED"/><path d="M74 114 Q42 94 62 66" fill="none" stroke="#64748B" stroke-width="10" stroke-linecap="round"/><ellipse cx="122" cy="112" rx="44" ry="26" fill="#64748B"/><circle cx="164" cy="76" r="24" fill="#64748B"/><polygon points="144,60 148,34 160,54" fill="#64748B"/><polygon points="168,54 180,34 184,60" fill="#64748B"/><circle cx="156" cy="74" r="3.5" fill="#FDE047"/><circle cx="172" cy="74" r="3.5" fill="#FDE047"/>',
      miroir: '<rect width="260" height="165" rx="12" fill="#FEFCE8"/><ellipse cx="130" cy="82" rx="46" ry="62" fill="#E0F2FE" stroke="#CA8A04" stroke-width="8"/><path d="M106 54 L126 36 M112 72 L144 44" stroke="#FFFFFF" stroke-width="5" stroke-linecap="round"/>',
      prep_sur: prepSVG('sur'),
      prep_sous: prepSVG('sous'),
      prep_contre: prepSVG('contre'),
      prep_a_cote: prepSVG('a_cote'),
      prep_entre: prepSVG('entre'),

      // Leçon 6
      teeshirt: '<rect width="260" height="165" rx="12" fill="#EFF6FF"/><path d="M88 30 H172 L206 66 L184 88 L166 72 V140 H94 V72 L76 88 L54 66 Z" fill="#FACC15" stroke="#CA8A04" stroke-width="3"/><path d="M110 30 Q130 48 150 30" fill="#EFF6FF" stroke="#CA8A04" stroke-width="3"/>',
      jean: '<rect width="260" height="165" rx="12" fill="#F1F5F9"/><path d="M86 24 H174 L184 144 H144 L130 78 L116 144 H76 Z" fill="#1D4ED8" stroke="#1E3A8A" stroke-width="3"/><line x1="94" y1="36" x2="166" y2="36" stroke="#FACC15" stroke-width="2" stroke-dasharray="5 3"/><line x1="130" y1="36" x2="130" y2="78" stroke="#FACC15" stroke-width="2" stroke-dasharray="4 3"/>',
      pullover: '<rect width="260" height="165" rx="12" fill="#ECFDF5"/><path d="M88 32 H172 L206 84 L184 98 L166 72 V138 H94 V72 L76 98 L54 84 Z" fill="#16A34A" stroke="#14532D" stroke-width="3"/><rect x="110" y="24" width="40" height="12" rx="4" fill="#14532D"/><rect x="94" y="128" width="72" height="10" fill="#14532D"/>',
      manteau: '<rect width="260" height="165" rx="12" fill="#FFFBEB"/><path d="M90 22 H170 L204 82 L182 96 L168 70 V148 H92 V70 L78 96 L56 82 Z" fill="#92400E" stroke="#451A03" stroke-width="3"/><line x1="130" y1="32" x2="130" y2="148" stroke="#451A03" stroke-width="2.5"/><circle cx="140" cy="64" r="4" fill="#FACC15"/><circle cx="140" cy="90" r="4" fill="#FACC15"/><circle cx="140" cy="116" r="4" fill="#FACC15"/>',
      veste: '<rect width="260" height="165" rx="12" fill="#F8FAFC"/><path d="M88 28 H172 L204 82 L182 96 L166 72 V136 H94 V72 L78 96 L56 82 Z" fill="#334155" stroke="#0F172A" stroke-width="3"/><polygon points="110,28 130,86 150,28" fill="#FFFFFF"/><line x1="130" y1="86" x2="130" y2="136" stroke="#0F172A" stroke-width="2.5"/>',
      chaussures: '<rect width="260" height="165" rx="12" fill="#F8FAFC"/><path d="M44 106 L74 68 H108 L122 104 L164 114 Q174 128 164 134 H44 Z" fill="#451A03" stroke="#1E293B" stroke-width="3"/><path d="M104 94 L132 58 H164 L178 94 L216 104 Q226 118 216 124 H104 Z" fill="#78350F" stroke="#1E293B" stroke-width="3"/>',
      baskets: '<rect width="260" height="165" rx="12" fill="#EFF6FF"/><path d="M46 112 L72 68 H114 L138 100 L196 106 Q210 116 204 128 H46 Z" fill="#2563EB" stroke="#1E3A8A" stroke-width="3"/><rect x="46" y="120" width="158" height="12" rx="5" fill="#FFFFFF" stroke="#94A3B8" stroke-width="2"/><line x1="112" y1="78" x2="132" y2="86" stroke="#fff" stroke-width="3"/><line x1="120" y1="88" x2="140" y2="96" stroke="#fff" stroke-width="3"/>',
      app_grand: personPortrait({ bg: '#EFF6FF', shirt: '#2563EB', tall: 'high', hair: '#451A03' }),
      app_petit: personPortrait({ bg: '#FFFBEB', shirt: '#F59E0B', tall: 'low', hair: '#78350F' }),
      app_blond: personPortrait({ bg: '#FEFCE8', shirt: '#0EA5E9', longHair: true, hair: '#FACC15' }),
      app_brun: personPortrait({ bg: '#F8FAFC', shirt: '#E11D48', longHair: true, hair: '#3E2723' }),
      col_blanc: colorSwatchSVG('#FFFFFF', '#94A3B8', '#E2E8F0'),
      col_noir: colorSwatchSVG('#111827', '#475569', '#F1F5F9'),
      col_vert: colorSwatchSVG('#16A34A', '#14532D', '#ECFDF5'),
      col_bleu: colorSwatchSVG('#2563EB', '#1E3A8A', '#EFF6FF'),
      col_jaune: colorSwatchSVG('#FACC15', '#CA8A04', '#FEFCE8'),
      col_rouge: colorSwatchSVG('#DC2626', '#991B1B', '#FFF1F2'),
      col_gris: colorSwatchSVG('#6B7280', '#374151', '#F1F5F9'),
      col_marron: colorSwatchSVG('#78350F', '#451A03', '#FFFBEB'),
      col_orange: colorSwatchSVG('#F97316', '#C2410C', '#FFF7ED'),
      // Bổ sung quét vét SGK & SBT L0–L6
      cahier: '<rect width="260" height="165" rx="12" fill="#ECFDF5"/><rect x="74" y="20" width="112" height="126" rx="6" fill="#10B981" stroke="#047857" stroke-width="3"/><circle cx="74" cy="40" r="6" fill="#fff" stroke="#047857" stroke-width="2"/><circle cx="74" cy="68" r="6" fill="#fff" stroke="#047857" stroke-width="2"/><circle cx="74" cy="96" r="6" fill="#fff" stroke="#047857" stroke-width="2"/><circle cx="74" cy="124" r="6" fill="#fff" stroke="#047857" stroke-width="2"/><rect x="98" y="42" width="68" height="28" rx="4" fill="#FFFFFF"/>',
      stylo: '<rect width="260" height="165" rx="12" fill="#EFF6FF"/><g transform="translate(130 84) rotate(-25)"><rect x="-70" y="-12" width="118" height="24" rx="5" fill="#2563EB" stroke="#1E40AF" stroke-width="2"/><polygon points="48,-12 80,0 48,12" fill="#FACC15" stroke="#854D0E" stroke-width="2"/><rect x="-78" y="-10" width="12" height="20" rx="2" fill="#64748B"/></g>',
      tableau_classe: '<rect width="260" height="165" rx="12" fill="#F8FAFC"/><rect x="34" y="24" width="192" height="108" rx="4" fill="#065F46" stroke="#92400E" stroke-width="6"/><line x1="60" y1="54" x2="152" y2="54" stroke="#E2E8F0" stroke-width="4" stroke-linecap="round"/><line x1="60" y1="78" x2="188" y2="78" stroke="#A7F3D0" stroke-width="4" stroke-linecap="round"/><rect x="70" y="132" width="120" height="8" fill="#78350F"/>',
      classe: '<rect width="260" height="165" rx="12" fill="#EFF6FF"/><rect x="46" y="20" width="168" height="58" rx="3" fill="#047857" stroke="#92400E" stroke-width="4"/><rect x="44" y="96" width="70" height="10" fill="#B45309"/><rect x="146" y="96" width="70" height="10" fill="#B45309"/><rect x="52" y="106" width="8" height="36" fill="#78350F"/><rect x="100" y="106" width="8" height="36" fill="#78350F"/><rect x="154" y="106" width="8" height="36" fill="#78350F"/><rect x="202" y="106" width="8" height="36" fill="#78350F"/>',
      num_0: numSVG('0', '#F1F5F9', '#475569'),
      num_20: numSVG('20', '#EFF6FF', '#2563EB'),
      num_30: numSVG('30', '#ECFDF5', '#059669'),
      num_40: numSVG('40', '#FFFBEB', '#D97706'),
      num_50: numSVG('50', '#FDF2F8', '#DB2777'),
      num_60: numSVG('60', '#F5F3FF', '#7C3AED'),
      enchante: '<rect width="260" height="165" rx="12" fill="#FDF2F8"/><circle cx="88" cy="58" r="18" fill="#F2C9A0"/><path d="M62 136 Q62 90 88 90 Q114 90 114 136 Z" fill="#2563EB"/><circle cx="172" cy="58" r="18" fill="#F2C9A0"/><path d="M146 136 Q146 90 172 90 Q198 90 198 136 Z" fill="#EC4899"/><path d="M112 106 Q130 116 148 106" stroke="#F2C9A0" stroke-width="10" fill="none" stroke-linecap="round"/><circle cx="130" cy="40" r="10" fill="#FB7185"/>',
      merci: '<rect width="260" height="165" rx="12" fill="#FEFCE8"/><circle cx="130" cy="82" r="46" fill="#FDE047" stroke="#CA8A04" stroke-width="3"/><circle cx="114" cy="72" r="5" fill="#1F2937"/><circle cx="146" cy="72" r="5" fill="#1F2937"/><path d="M108 92 Q130 112 152 92" stroke="#B45309" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M188 46 C188 38 198 38 198 46 C198 54 188 60 188 60 C188 60 178 54 178 46 C178 38 188 38 188 46 Z" fill="#E11D48"/>',
      pardon: '<rect width="260" height="165" rx="12" fill="#F1F5F9"/><circle cx="130" cy="76" r="36" fill="#F2C9A0"/><circle cx="118" cy="72" r="4" fill="#1E293B"/><circle cx="142" cy="72" r="4" fill="#1E293B"/><path d="M118 92 Q130 84 142 92" stroke="#9A3412" stroke-width="3" fill="none"/><path d="M184 36 C194 36 198 50 186 58 L184 72" stroke="#2563EB" stroke-width="5" fill="none" stroke-linecap="round"/><circle cx="184" cy="84" r="3.5" fill="#2563EB"/>',
      flag_autriche: flagSVG('autriche', false),
      flag_suisse: flagSVG('suisse', false),
      flag_grece: flagSVG('grece', false),
      flag_mexique: flagSVG('mexique', false),
      flag_canada: flagSVG('canada', false),
      flag_russie: flagSVG('russie', false),
      pays_usa: flagSVG('usa', true),
      pays_canada: flagSVG('canada', true),
      pays_mexique: flagSVG('mexique', true),
      pays_belgique: flagSVG('belgique', true),
      pays_suisse: flagSVG('suisse', true),
      pays_espagne: flagSVG('espagne', true),
      pays_allemagne: flagSVG('allemagne', true),
      medecin: '<rect width="260" height="165" rx="12" fill="#ECFEFF"/><circle cx="130" cy="48" r="20" fill="#F2C9A0"/><path d="M90 146 Q90 84 130 84 Q170 84 170 146 Z" fill="#FFFFFF" stroke="#94A3B8" stroke-width="2"/><path d="M110 88 C110 124 150 124 150 88" fill="none" stroke="#0F172A" stroke-width="4"/><circle cx="130" cy="126" r="7" fill="#0EA5E9"/><rect x="176" y="34" width="32" height="32" rx="6" fill="#EF4444"/><rect x="189" y="40" width="6" height="20" fill="#fff"/><rect x="182" y="47" width="20" height="6" fill="#fff"/>',
      journaliste: '<rect width="260" height="165" rx="12" fill="#EFF6FF"/><rect x="44" y="32" width="110" height="100" rx="6" fill="#FFFFFF" stroke="#475569" stroke-width="3"/><rect x="56" y="46" width="86" height="16" fill="#2563EB"/><line x1="56" y1="74" x2="142" y2="74" stroke="#94A3B8" stroke-width="4"/><line x1="56" y1="90" x2="132" y2="90" stroke="#CBD5E1" stroke-width="4"/><line x1="56" y1="106" x2="142" y2="106" stroke="#CBD5E1" stroke-width="4"/><rect x="182" y="48" width="24" height="44" rx="12" fill="#1E293B"/><line x1="194" y1="92" x2="194" y2="132" stroke="#1E293B" stroke-width="5"/>',
      acteur: '<rect width="260" height="165" rx="12" fill="#1E1B4B"/><path d="M62 42 H122 V88 Q122 118 92 126 Q62 118 62 88 Z" fill="#FDE047" stroke="#CA8A04" stroke-width="2"/><path d="M78 88 Q92 102 106 88" stroke="#1E293B" stroke-width="3" fill="none"/><path d="M138 52 H198 V98 Q198 128 168 136 Q138 128 138 98 Z" fill="#F8FAFC" stroke="#94A3B8" stroke-width="2"/><path d="M154 106 Q168 92 182 106" stroke="#1E293B" stroke-width="3" fill="none"/>',
      chanteur: '<rect width="260" height="165" rx="12" fill="#FDF2F8"/><circle cx="116" cy="54" r="20" fill="#F2C9A0"/><path d="M84 146 Q84 90 116 90 Q148 90 148 146 Z" fill="#7C3AED"/><line x1="168" y1="42" x2="168" y2="146" stroke="#334155" stroke-width="4"/><circle cx="168" cy="40" r="10" fill="#1E293B"/><circle cx="196" cy="52" r="8" fill="#EC4899"/><path d="M204 52 V24 L222 18" stroke="#EC4899" stroke-width="4" fill="none"/>',
      pharmacien: '<rect width="260" height="165" rx="12" fill="#ECFDF5"/><rect x="108" y="28" width="44" height="110" rx="6" fill="#16A34A"/><rect x="75" y="61" width="110" height="44" rx="6" fill="#16A34A"/>',
      rue: '<rect width="260" height="165" rx="12" fill="#E0F2FE"/><rect x="0" y="96" width="260" height="69" fill="#64748B"/><polygon points="104,96 156,96 196,165 64,165" fill="#475569"/><line x1="130" y1="102" x2="130" y2="160" stroke="#FACC15" stroke-width="4" stroke-dasharray="10 8"/><rect x="24" y="42" width="52" height="54" fill="#FDE68A"/><rect x="184" y="34" width="52" height="62" fill="#DBEAFE"/>',
      club: '<rect width="260" height="165" rx="12" fill="#EFF6FF"/><rect x="34" y="36" width="192" height="104" rx="8" fill="#FFFFFF" stroke="#2563EB" stroke-width="3"/><path d="M34 114 Q84 100 130 114 Q176 128 226 114 V140 H34 Z" fill="#38BDF8"/><circle cx="88" cy="70" r="16" fill="#FACC15"/><path d="M132 58 H196 M132 76 H180" stroke="#1E40AF" stroke-width="5" stroke-linecap="round"/>',
      bar: '<rect width="260" height="165" rx="12" fill="#FFF7ED"/><rect x="44" y="106" width="172" height="38" rx="4" fill="#92400E"/><path d="M84 54 H124 L118 96 H90 Z" fill="#FDE047" stroke="#B45309" stroke-width="2.5"/><path d="M148 64 H182 L176 96 H154 Z" fill="#BAE6FD" stroke="#0284C7" stroke-width="2.5"/>',
      fiche_inscription: '<rect width="260" height="165" rx="12" fill="#F8FAFC"/><rect x="52" y="18" width="156" height="130" rx="6" fill="#FFFFFF" stroke="#2563EB" stroke-width="3"/><rect x="68" y="32" width="38" height="42" rx="4" fill="#DBEAFE"/><line x1="118" y1="40" x2="192" y2="40" stroke="#0F172A" stroke-width="4"/><line x1="118" y1="58" x2="180" y2="58" stroke="#64748B" stroke-width="3"/><line x1="68" y1="94" x2="192" y2="94" stroke="#CBD5E1" stroke-width="3"/><line x1="68" y1="112" x2="192" y2="112" stroke="#CBD5E1" stroke-width="3"/><line x1="68" y1="130" x2="156" y2="130" stroke="#CBD5E1" stroke-width="3"/>',
      ecole: '<rect width="260" height="165" rx="12" fill="#EFF6FF"/><rect x="44" y="52" width="172" height="94" fill="#FEF3C7" stroke="#B45309" stroke-width="3"/><polygon points="34,52 130,18 226,52" fill="#DC2626"/><circle cx="130" cy="40" r="10" fill="#FFFFFF" stroke="#1E293B" stroke-width="2"/><rect x="114" y="106" width="32" height="40" fill="#78350F"/><rect x="64" y="72" width="28" height="24" fill="#BAE6FD"/><rect x="168" y="72" width="28" height="24" fill="#BAE6FD"/>',
      rap: '<rect width="260" height="165" rx="12" fill="#111827"/><circle cx="130" cy="82" r="42" fill="none" stroke="#FACC15" stroke-width="8"/><circle cx="88" cy="96" r="16" fill="#FACC15"/><circle cx="172" cy="96" r="16" fill="#FACC15"/><rect x="118" y="68" width="24" height="44" rx="12" fill="#E11D48"/>',
      rock: '<rect width="260" height="165" rx="12" fill="#1E1B4B"/><path d="M96 106 L140 58 L164 82 L120 130 Q98 134 96 106 Z" fill="#E11D48" stroke="#fff" stroke-width="2"/><line x1="152" y1="70" x2="198" y2="26" stroke="#CBD5E1" stroke-width="6" stroke-linecap="round"/>',
      assiette: '<rect width="260" height="165" rx="12" fill="#F8FAFC"/><ellipse cx="130" cy="86" rx="64" ry="42" fill="#FFFFFF" stroke="#64748B" stroke-width="4"/><ellipse cx="130" cy="86" rx="40" ry="26" fill="#F1F5F9" stroke="#CBD5E1" stroke-width="2"/>',
      verre: '<rect width="260" height="165" rx="12" fill="#ECFEFF"/><polygon points="94,32 166,32 152,136 108,136" fill="#BAE6FD" stroke="#0284C7" stroke-width="4"/><ellipse cx="130" cy="32" rx="36" ry="7" fill="#E0F2FE" stroke="#0284C7" stroke-width="3"/>',
      meuble: '<rect width="260" height="165" rx="12" fill="#FFFBEB"/><rect x="64" y="34" width="132" height="100" rx="6" fill="#B45309" stroke="#78350F" stroke-width="3"/><line x1="64" y1="68" x2="196" y2="68" stroke="#78350F" stroke-width="3"/><line x1="64" y1="102" x2="196" y2="102" stroke="#78350F" stroke-width="3"/><circle cx="130" cy="51" r="4" fill="#FACC15"/><circle cx="130" cy="85" r="4" fill="#FACC15"/><circle cx="130" cy="119" r="4" fill="#FACC15"/>',
      prep_devant: prepSVG('devant'),
      prep_derriere: prepSVG('derriere'),
      prep_dans: prepSVG('dans'),
      prep_au_dessus: prepSVG('au_dessus'),
      prep_au_dessous: prepSVG('au_dessous'),
      app_mince: '<rect width="260" height="165" rx="12" fill="#ECFEFF"/><circle cx="130" cy="44" r="18" fill="#F2C9A0"/><rect x="116" y="64" width="28" height="80" rx="8" fill="#0EA5E9"/>',
      app_gros: '<rect width="260" height="165" rx="12" fill="#FFFBEB"/><circle cx="130" cy="44" r="22" fill="#F2C9A0"/><ellipse cx="130" cy="108" rx="46" ry="38" fill="#D97706"/>',
      app_chatain: personPortrait({ bg: '#FFF7ED', shirt: '#16A34A', longHair: true, hair: '#8D5524' }),
      app_roux: personPortrait({ bg: '#FFF1F2', shirt: '#2563EB', longHair: true, hair: '#C2410C' }),
      yeux: '<rect width="260" height="165" rx="12" fill="#F8FAFC"/><ellipse cx="82" cy="82" rx="34" ry="20" fill="#FFFFFF" stroke="#0F172A" stroke-width="3"/><circle cx="82" cy="82" r="14" fill="#2563EB"/><circle cx="82" cy="82" r="6" fill="#0F172A"/><ellipse cx="178" cy="82" rx="34" ry="20" fill="#FFFFFF" stroke="#0F172A" stroke-width="3"/><circle cx="178" cy="82" r="14" fill="#2563EB"/><circle cx="178" cy="82" r="6" fill="#0F172A"/>'
    };

    if (direct[key]) return direct[key];

    // Xử lý biến thể sạch chữ trong Quiz Mode cho các preset từ Components.renderIllustration
    if (quiz) {
      if (key === 'taxi') {
        return '<rect width="260" height="165" rx="12" fill="#F1F5F9"/><rect x="0" y="128" width="260" height="37" fill="#475569"/><path d="M48 110 L68 74 H178 L202 92 L214 110 Z" fill="#FACC15" stroke="#854D0E" stroke-width="3"/><rect x="108" y="58" width="40" height="16" rx="3" fill="#111827"/><rect x="76" y="80" width="38" height="22" rx="3" fill="#BAE6FD"/><rect x="122" y="80" width="44" height="22" rx="3" fill="#BAE6FD"/><circle cx="78" cy="116" r="16" fill="#1E293B"/><circle cx="78" cy="116" r="7" fill="#CBD5E1"/><circle cx="182" cy="116" r="16" fill="#1E293B"/><circle cx="182" cy="116" r="7" fill="#CBD5E1"/>';
      }
      if (key === 'badge_nom') {
        return '<rect width="260" height="165" rx="12" fill="#F8FAFC"/><rect x="46" y="34" width="168" height="104" rx="10" fill="#FFFFFF" stroke="#2563EB" stroke-width="3"/><rect x="46" y="34" width="168" height="26" rx="8" fill="#2563EB"/><circle cx="80" cy="96" r="18" fill="#DBEAFE"/><circle cx="80" cy="90" r="7" fill="#2563EB"/><path d="M68 108 Q80 98 92 108" fill="#2563EB"/><line x1="112" y1="86" x2="188" y2="86" stroke="#94A3B8" stroke-width="5" stroke-linecap="round"/><line x1="112" y1="108" x2="168" y2="108" stroke="#2563EB" stroke-width="6" stroke-linecap="round"/>';
      }
      if (key === 'carte_visite') {
        return '<rect width="260" height="165" rx="12" fill="#F1F5F9"/><rect x="34" y="32" width="192" height="102" rx="8" fill="#FFFFFF" stroke="#94A3B8" stroke-width="2"/><rect x="34" y="32" width="12" height="102" fill="#2563EB"/><line x1="62" y1="60" x2="160" y2="60" stroke="#0F172A" stroke-width="6" stroke-linecap="round"/><line x1="62" y1="80" x2="140" y2="80" stroke="#2563EB" stroke-width="4" stroke-linecap="round"/><line x1="62" y1="106" x2="195" y2="106" stroke="#CBD5E1" stroke-width="4" stroke-linecap="round"/>';
      }
      if (key === 'telephone_num') {
        return '<rect width="260" height="165" rx="12" fill="#F0FDF4"/><rect x="34" y="26" width="66" height="114" rx="12" fill="#1E293B"/><rect x="42" y="40" width="50" height="78" rx="4" fill="#38BDF8"/><circle cx="67" cy="128" r="5" fill="#94A3B8"/><rect x="112" y="54" width="118" height="54" rx="8" fill="#FFFFFF" stroke="#16A34A" stroke-width="2.5"/><text x="171" y="88" text-anchor="middle" fill="#0F172A" font-size="14" font-weight="800">01 47 52 40 36</text>';
      }
    }

    // Fallback đọc từ Components.renderIllustration nếu key tồn tại bên Components
    if (root.Components && typeof root.Components.renderIllustration === 'function') {
      var rendered = root.Components.renderIllustration(key, '');
      var m = /<svg[^>]*>([\s\S]*?)<\/svg>/.exec(rendered);
      if (m && root.Components.ILLUSTRATION_KEYS && root.Components.ILLUSTRATION_KEYS.indexOf(key) >= 0) {
        return m[1];
      }
    }
    return null;
  }

  function hasKey(key) {
    return !!getSVGInner(key, { quizMode: false });
  }

  function renderSVG(key, alt, opts) {
    var inner = getSVGInner(key, opts) || '<rect width="260" height="165" rx="12" fill="#F1F5F9"/>';
    return '<svg class="vv-svg" viewBox="0 0 260 165" role="img" aria-label="' + esc(alt || key) + '" xmlns="http://www.w3.org/2000/svg">' + inner + '</svg>';
  }

  function renderMedia(v, opts) {
    var svg = renderSVG(v.visual_svg_key, (opts && opts.quizMode) ? 'Hình minh họa từ vựng' : v.term_fr, opts);
    if (v.image_url) {
      return '<div class="vv-media"><img class="vv-img" src="' + esc(v.image_url) + '" alt="' + esc((opts && opts.quizMode) ? 'Hình minh họa' : v.term_fr) + '" loading="lazy" onerror="this.hidden=true;this.nextElementSibling.hidden=false;">' +
        '<div class="vv-svg-wrap" hidden>' + svg + '</div></div>';
    }
    return '<div class="vv-media"><div class="vv-svg-wrap">' + svg + '</div></div>';
  }

  /* ===================================================================
   * VISUAL VOCABULARY STUDIO (Khám phá Lưới Ảnh + Luyện Nhìn Hình Đoán Từ)
   * =================================================================== */
  function buildTypingQuestion(v) {
    var parts = String(v.term_fr || '').split(/\s*\/\s*/).map(function (s) { return s.trim(); }).filter(Boolean);
    var ans = parts[0] || v.term_fr;
    var variants = parts.concat([v.term_fr]);
    return {
      id: 'vvq_' + v.id,
      lesson: v.lesson_id != null ? v.lesson_id : 0,
      type: 'fill_blank',
      skill_tag: 'vocab_general',
      answer: ans,
      accepted_variants: Array.from(new Set(variants)),
      explanation_vi: v.meaning_vi + (v.ipa ? ' (' + v.ipa + ')' : '')
    };
  }

  function mountStudio(container, opts) {
    opts = opts || {};
    var allItems = (opts.items || []).filter(function (v) { return !!v.visual_svg_key; });
    var scopeLesson = opts.scopeLesson != null ? opts.scopeLesson : null;
    var escFn = opts.esc || esc;
    var genderBadges = opts.genderBadges || function () { return ''; };
    var speakBtns = opts.speakBtns || function () { return ''; };
    var setKeyHandler = opts.setKeyHandler || function () {};
    var onXP = opts.onXP || function () {};

    var st = {
      mode: 'grid', // 'grid' | 'quiz'
      lesson: scopeLesson != null ? String(scopeLesson) : (opts.initialLesson != null ? String(opts.initialLesson) : 'all'),
      topic: opts.initialTopic || 'all',
      hideVi: false,
      revealedIds: {},
      quizType: 'mcq', // 'mcq' | 'typing'
      quizQueue: [],
      qIdx: 0,
      qAnswered: false,
      qCorrectCount: 0,
      qHintOpen: false,
      qOptions: [],
      qResult: null,
      qSel: null
    };

    function filtered() {
      return allItems.filter(function (v) {
        if (st.lesson !== 'all' && String(v.lesson_id) !== st.lesson) return false;
        if (st.topic !== 'all' && v.visual_topic !== st.topic) return false;
        return true;
      });
    }

    function activeTopics(list) {
      var map = {};
      list.forEach(function (v) { map[v.visual_topic] = (map[v.visual_topic] || 0) + 1; });
      return TOPICS.filter(function (t) { return map[t.id] > 0; }).map(function (t) {
        return { id: t.id, label: t.label, count: map[t.id] };
      });
    }

    function startQuizRound() {
      var pool = filtered();
      if (!pool.length) pool = allItems;
      st.quizQueue = shuffle(pool).slice(0, Math.min(10, pool.length));
      st.qIdx = 0;
      st.qCorrectCount = 0;
      prepareQuestion();
    }

    function prepareQuestion() {
      st.qAnswered = false;
      st.qHintOpen = false;
      st.qResult = null;
      st.qSel = null;
      var q = st.quizQueue[st.qIdx];
      if (!q) return;
      var sameTopic = allItems.filter(function (x) { return x.id !== q.id && x.visual_topic === q.visual_topic; });
      var others = allItems.filter(function (x) { return x.id !== q.id && x.visual_topic !== q.visual_topic; });
      var distractors = shuffle(sameTopic).concat(shuffle(others)).slice(0, 3);
      st.qOptions = shuffle([q].concat(distractors));
    }

    function headerHTML(list) {
      var byLesson = scopeLesson != null ? allItems : allItems.filter(function (v) { return st.lesson === 'all' || String(v.lesson_id) === st.lesson; });
      var topicList = activeTopics(byLesson);
      var lessonOpts = scopeLesson != null ? '' : '<div class="filter-row">' +
        '<span class="muted small">Bài học:</span>' +
        '<button type="button" class="chip-btn' + (st.lesson === 'all' ? ' active' : '') + '" data-vv="lesson" data-v="all">Tất cả (' + allItems.length + ')</button>' +
        [0, 1, 2, 3, 4, 5, 6].map(function (lid) {
          var cnt = allItems.filter(function (x) { return x.lesson_id === lid; }).length;
          return '<button type="button" class="chip-btn' + (st.lesson === String(lid) ? ' active' : '') + '" data-vv="lesson" data-v="' + lid + '">L' + lid + ' (' + cnt + ')</button>';
        }).join('') + '</div>';

      var topicRow = '<div class="filter-row"><span class="muted small">Chủ đề:</span>' +
        '<button type="button" class="chip-btn' + (st.topic === 'all' ? ' active' : '') + '" data-vv="topic" data-v="all">Tất cả (' + byLesson.length + ')</button>' +
        topicList.map(function (t) {
          return '<button type="button" class="chip-btn' + (st.topic === t.id ? ' active' : '') + '" data-vv="topic" data-v="' + t.id + '">' + escFn(t.label) + ' (' + t.count + ')</button>';
        }).join('') + '</div>';

      return '<section class="card vv-head-card">' +
        '<div class="vv-toolbar">' +
        '<div class="seg" role="tablist">' +
        '<button type="button" class="seg-btn' + (st.mode === 'grid' ? ' active' : '') + '" data-vv="mode" data-v="grid">🖼️ Khám phá (' + list.length + ' thẻ ảnh)</button>' +
        '<button type="button" class="seg-btn' + (st.mode === 'quiz' ? ' active' : '') + '" data-vv="mode" data-v="quiz">🎯 Nhìn hình đoán từ</button>' +
        '</div>' +
        (st.mode === 'grid'
          ? '<button type="button" class="btn btn-outline btn-sm" data-vv="toggle-all-vi">' + (st.hideVi ? '👁 Hiện tất cả nghĩa Việt' : '🙈 Ẩn nghĩa Việt để tự nhẩm') + '</button>'
          : '<div class="seg"><button type="button" class="seg-btn' + (st.quizType === 'mcq' ? ' active' : '') + '" data-vv="qtype" data-v="mcq">Trắc nghiệm</button><button type="button" class="seg-btn' + (st.quizType === 'typing' ? ' active' : '') + '" data-vv="qtype" data-v="typing">Gõ từ tiếng Pháp</button></div>') +
        '</div>' + lessonOpts + topicRow + '</section>';
    }

    function gridHTML(list) {
      if (!list.length) {
        return '<section class="card"><p class="muted">Không có từ vựng hình ảnh nào khớp bộ lọc hiện tại.</p></section>';
      }
      return '<div class="vv-grid">' + list.map(function (v) {
        var showMeaning = !st.hideVi || !!st.revealedIds[v.id];
        return '<article class="vv-card card">' +
          renderMedia(v, { quizMode: false }) +
          '<div class="vv-card-body">' +
          '<div class="vv-top-row"><span class="fr-text vv-term">' + escFn(v.term_fr) + '</span>' + genderBadges(v.gender) + '</div>' +
          '<div class="vv-meta-row">' +
          (v.ipa ? '<span class="ipa">' + escFn(v.ipa) + '</span>' : '<span></span>') +
          '<span class="chip chip-soft">L' + (v.lesson_id != null ? v.lesson_id : scopeLesson) + '</span></div>' +
          '<div class="vv-vi-wrap' + (showMeaning ? '' : ' is-hidden') + '">' +
          '<p class="vv-vi">' + escFn(v.meaning_vi) + '</p>' +
          (v.example_fr ? '<p class="vv-ex"><span class="fr-text">' + escFn(v.example_fr) + '</span></p>' : '') +
          '</div>' +
          '<div class="vv-actions"><span class="speak-row">' + speakBtns(v.term_fr) + '</span>' +
          '<button type="button" class="btn btn-ghost btn-sm" data-vv="card-vi" data-id="' + escFn(v.id) + '">' + (showMeaning ? 'Ẩn nghĩa' : '👁 Xem nghĩa') + '</button>' +
          '</div></div></article>';
      }).join('') + '</div>';
    }

    function quizHTML() {
      if (!st.quizQueue.length) {
        return '<section class="card"><p class="muted">Chưa có đủ từ vựng trong bộ lọc để luyện quiz.</p></section>';
      }
      if (st.qIdx >= st.quizQueue.length) {
        var total = st.quizQueue.length;
        var pctScore = total ? Math.round(100 * st.qCorrectCount / total) : 0;
        return '<section class="card summary vv-quiz-summary">' +
          '<h2>' + (pctScore >= 80 ? 'Xuất sắc! Ghi nhớ hình ảnh rất tốt 🎉' : 'Hoàn thành vòng luyện nhìn hình! 💪') + '</h2>' +
          '<p class="lead">Bạn trả lời đúng <b>' + st.qCorrectCount + '/' + total + '</b> từ (' + pctScore + '%).</p>' +
          '<div class="btn-row"><button type="button" class="btn btn-primary" data-vv="q-restart">🎯 Chơi vòng mới</button>' +
          '<button type="button" class="btn btn-outline" data-vv="mode" data-v="grid">🖼️ Về lưới hình ảnh</button></div></section>';
      }

      var q = st.quizQueue[st.qIdx];
      var pctDone = Math.round(100 * st.qIdx / st.quizQueue.length);
      var hintHTML = '<div class="vv-quiz-hint"><button type="button" class="btn btn-ghost btn-sm" data-vv="q-hint">' +
        (st.qHintOpen ? '🙈 Ẩn gợi ý nghĩa Việt' : '💡 Gợi ý nghĩa Việt') + '</button>' +
        (st.qHintOpen ? ' <span class="chip chip-soft">' + escFn(q.meaning_vi) + '</span>' : '') + '</div>';

      var inputArea = '';
      if (st.quizType === 'mcq') {
        inputArea = '<div class="options vv-quiz-opts">' + st.qOptions.map(function (opt, i) {
          var cls = 'opt';
          if (st.qAnswered) {
            if (opt.id === q.id) cls += ' correct';
            else if (st.qSel === opt.id) cls += ' wrong';
          }
          return '<button type="button" class="' + cls + '" data-vv="q-pick" data-id="' + escFn(opt.id) + '" ' + (st.qAnswered ? 'disabled' : '') + '>' +
            '<span class="opt-key">' + (i + 1) + '</span><span class="fr-text">' + escFn(opt.term_fr) + '</span> ' + genderBadges(opt.gender) + '</button>';
        }).join('') + '</div>';
      } else {
        var accent = (!st.qAnswered && root.Components && root.Components.accentBar) ? root.Components.accentBar('vv-quiz-in') : '';
        var clsRes = st.qResult ? (' res-' + st.qResult.status.toLowerCase()) : '';
        inputArea = accent +
          '<input id="vv-quiz-in" class="txt fr-text' + clsRes + '" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Nhìn hình và gõ từ/cụm từ tiếng Pháp…"' +
          (st.qAnswered ? ' readonly value="' + escFn(st.qResult ? st.qResult.user : '') + '"' : '') + '>' +
          (st.qAnswered ? '' : '<div class="btn-row"><button type="button" class="btn btn-primary" data-vv="q-check">Kiểm tra</button></div>');
      }

      var fbHTML = '';
      if (st.qAnswered && st.qResult) {
        var ok = st.qResult.status === 'EXACT';
        var warn = st.qResult.status === 'ACCENT_WARNING';
        fbHTML = '<div class="inline-fb ' + (ok ? 'ok' : (warn ? 'warn' : 'bad')) + '">' +
          '<b>' + (ok ? '✔ Chính xác!' : (warn ? '⚠ Gần đúng — thiếu/nhầm dấu!' : '✘ Chưa đúng.')) + '</b> ' +
          '<span class="fr-text"><b>' + escFn(q.term_fr) + '</b></span> ' + genderBadges(q.gender) +
          ' <span class="speak-row">' + speakBtns(q.term_fr) + '</span>' +
          '<div class="muted small">' + escFn(q.meaning_vi) + (q.ipa ? ' · ' + escFn(q.ipa) : '') + '</div>' +
          (st.qResult.hint ? '<div class="fb-hint">' + escFn(st.qResult.hint) + '</div>' : '') +
          '<div class="btn-row"><button type="button" class="btn btn-primary btn-sm" id="vv-next-btn" data-vv="q-next">' +
          (st.qIdx === st.quizQueue.length - 1 ? 'Xem kết quả →' : 'Từ tiếp theo →') + '</button></div></div>';
      }

      return '<section class="card vv-quiz-card">' +
        '<div class="vv-quiz-top"><span>Từ <b>' + (st.qIdx + 1) + '/' + st.quizQueue.length + '</b> · Đúng <b>' + st.qCorrectCount + '</b></span>' +
        '<span class="chip">Leçon ' + (q.lesson_id != null ? q.lesson_id : scopeLesson) + '</span></div>' +
        '<div class="bar brand"><span style="width:' + pctDone + '%"></span></div>' +
        '<div class="vv-quiz-media">' + renderMedia(q, { quizMode: true }) + '</div>' +
        '<div class="vv-quiz-badges">' + genderBadges(q.gender) + (q.pos ? ' <span class="chip chip-pos">' + escFn(q.pos) + '</span>' : '') + '</div>' +
        hintHTML + inputArea + fbHTML + '</section>';
    }

    function installKeys() {
      if (st.mode !== 'quiz') { setKeyHandler(null); return; }
      setKeyHandler(function (e) {
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        var typingInBox = e.target && e.target.id === 'vv-quiz-in';
        if (e.key === 'Enter') {
          if (!st.qAnswered && st.quizType === 'typing' && typingInBox) {
            e.preventDefault(); checkTyping();
          } else if (st.qAnswered) {
            e.preventDefault(); st.qIdx++; prepareQuestion(); render();
          }
          return;
        }
        if (!st.qAnswered && st.quizType === 'mcq' && /^[1-4]$/.test(e.key) && !typingInBox) {
          var opt = st.qOptions[parseInt(e.key, 10) - 1];
          if (opt) { e.preventDefault(); pickMcq(opt.id); }
        }
      });
    }

    function pickMcq(id) {
      if (st.qAnswered) return;
      var q = st.quizQueue[st.qIdx];
      var ok = id === q.id;
      st.qAnswered = true;
      st.qSel = id;
      if (ok) { st.qCorrectCount++; onXP(5); }
      st.qResult = { status: ok ? 'EXACT' : 'INCORRECT', user: id, correct: q.term_fr, hint: '' };
      render();
    }

    function checkTyping() {
      if (st.qAnswered) return;
      var inp = container.querySelector('#vv-quiz-in');
      var val = inp ? inp.value : '';
      if (!val.trim()) return;
      var q = st.quizQueue[st.qIdx];
      var res;
      if (root.Grader && typeof root.Grader.grade === 'function') {
        res = root.Grader.grade(buildTypingQuestion(q), val);
      } else {
        var okFallback = val.trim().toLowerCase() === q.term_fr.toLowerCase();
        res = { status: okFallback ? 'EXACT' : 'INCORRECT', score: okFallback ? 1 : 0, user: val, correct: q.term_fr, hint: '' };
      }
      st.qAnswered = true;
      st.qResult = res;
      if (res.status === 'EXACT') { st.qCorrectCount++; onXP(5); }
      else if (res.status === 'ACCENT_WARNING') { onXP(3); }
      render();
    }

    function render() {
      var list = filtered();
      container.innerHTML = '<div class="vv-studio">' + headerHTML(list) + (st.mode === 'grid' ? gridHTML(list) : quizHTML()) + '</div>';
      installKeys();
      if (st.mode === 'quiz' && st.quizType === 'typing' && !st.qAnswered) {
        var inp = container.querySelector('#vv-quiz-in');
        if (inp) inp.focus();
      }
    }

    container.addEventListener('click', function (e) {
      var btn = e.target.closest && e.target.closest('[data-vv]');
      if (!btn) return;
      var act = btn.getAttribute('data-vv');
      if (act === 'mode') {
        st.mode = btn.getAttribute('data-v');
        if (st.mode === 'quiz') startQuizRound();
        render();
      } else if (act === 'lesson') {
        st.lesson = btn.getAttribute('data-v');
        st.topic = 'all';
        if (st.mode === 'quiz') startQuizRound();
        render();
      } else if (act === 'topic') {
        st.topic = btn.getAttribute('data-v');
        if (st.mode === 'quiz') startQuizRound();
        render();
      } else if (act === 'toggle-all-vi') {
        st.hideVi = !st.hideVi;
        st.revealedIds = {};
        render();
      } else if (act === 'card-vi') {
        var cid = btn.getAttribute('data-id');
        if (st.hideVi) st.revealedIds[cid] = !st.revealedIds[cid];
        else { st.revealedIds[cid] = false; }
        // Cập nhật trực tiếp card không re-render toàn lưới
        var card = btn.closest('.vv-card');
        if (card) {
          var wrap = card.querySelector('.vv-vi-wrap');
          var isHiddenNow = wrap.classList.toggle('is-hidden');
          btn.textContent = isHiddenNow ? '👁 Xem nghĩa' : 'Ẩn nghĩa';
        }
      } else if (act === 'qtype') {
        st.quizType = btn.getAttribute('data-v');
        prepareQuestion();
        render();
      } else if (act === 'q-hint') {
        st.qHintOpen = !st.qHintOpen;
        render();
      } else if (act === 'q-pick') {
        pickMcq(btn.getAttribute('data-id'));
      } else if (act === 'q-check') {
        checkTyping();
      } else if (act === 'q-next') {
        st.qIdx++;
        prepareQuestion();
        render();
      } else if (act === 'q-restart') {
        startQuizRound();
        render();
      }
    });

    render();
  }

  root.VisualVocab = {
    TOPICS: TOPICS,
    hasKey: hasKey,
    renderSVG: renderSVG,
    renderMedia: renderMedia,
    mountStudio: mountStudio
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.VisualVocab;
})(typeof window !== 'undefined' ? window : globalThis);

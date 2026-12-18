/* Shared reward art: rank medals + collectible badges (SVG, no images, no emoji). */
(function () {
  let uid = 0;
  const P = (n) => n.toFixed(2);
  const starPts = (cx, cy, R, r, n, rot) => {
    const a0 = (rot == null ? -90 : rot) * Math.PI / 180, pts = [];
    for (let i = 0; i < n * 2; i++) {
      const rr = i % 2 ? r : R, a = a0 + i * Math.PI / n;
      pts.push(P(cx + rr * Math.cos(a)) + ',' + P(cy + rr * Math.sin(a)));
    }
    return pts.join(' ');
  };
  const gear = (cx, cy, R, r, n) => starPts(cx, cy, R, r, n, 0);
  const polyPts = (cx, cy, R, n, rot) => {
    const pts = [];
    for (let i = 0; i < n; i++) { const a = (rot + i * 360 / n) * Math.PI / 180; pts.push(P(cx + R * Math.cos(a)) + ',' + P(cy + R * Math.sin(a))); }
    return pts.join(' ');
  };
  const sparkle = (x, y, s, c) => `<path d="M${x} ${y - s}Q${x} ${y} ${x + s} ${y}Q${x} ${y} ${x} ${y + s}Q${x} ${y} ${x - s} ${y}Q${x} ${y} ${x} ${y - s}Z" fill="${c || '#fff'}"/>`;
  const laurel = (cx, cy, rad, from, to, n, col, col2) => {
    let s = '';
    for (const side of [-1, 1]) {
      const p0 = from * Math.PI / 180, p1 = to * Math.PI / 180;
      s += `<path d="M${P(cx + side * rad * Math.sin(p0))} ${P(cy + rad * Math.cos(p0))}A${rad} ${rad} 0 0 ${side > 0 ? 0 : 1} ${P(cx + side * rad * Math.sin(p1))} ${P(cy + rad * Math.cos(p1))}" fill="none" stroke="${col2}" stroke-width="1.4"/>`;
      for (let i = 0; i < n; i++) {
        const ph = p0 + (p1 - p0) * i / (n - 1);
        const x = cx + side * rad * Math.sin(ph), y = cy + rad * Math.cos(ph);
        const tan = Math.atan2(-rad * Math.sin(ph), side * rad * Math.cos(ph)) * 180 / Math.PI;
        for (const off of [-1, 1]) {
          const ang = tan + off * 38;
          s += `<path d="M0 0Q5.5 -3.2 11 0Q5.5 3.2 0 0Z" transform="translate(${P(x)} ${P(y)}) rotate(${P(ang)})" fill="${off > 0 ? col : col2}"/>`;
        }
      }
    }
    return s;
  };

  /* ---------- rank medals ---------- */
  const METAL = [
    { name: '青铜', m: ['#f7c79a', '#c0773b', '#7a3f17', '#e9a66b', '#8f4a1d'], core: ['#d98b4c', '#7a3f17'], rib: ['#1f3a6d', '#3e66b3'] },
    { name: '白银', m: ['#ffffff', '#c9d1dc', '#7d8898', '#eef2f7', '#8e99a8'], core: ['#dfe5ee', '#7d8898'], rib: ['#1b6f8a', '#36b3d6'] },
    { name: '黄金', m: ['#fff6c2', '#f5c542', '#b07a06', '#ffe27a', '#c48a0a'], core: ['#ffd84d', '#b07a06'], rib: ['#b3122b', '#ef3e4a'] },
    { name: '钻石', m: ['#ffffff', '#bfe9ff', '#4aa3d9', '#e6f7ff', '#5fb4e6'], core: ['#3ec1f0', '#1258a8'], rib: ['#0e4f7a', '#2ec4c4'] },
    { name: '星耀', m: ['#fff0ff', '#d9a8ff', '#7b3fd6', '#f1d6ff', '#8f4ce6'], core: ['#9b5cff', '#3b1680'], rib: ['#3b1680', '#c04bd6'] },
    { name: '王者', m: ['#fff6c2', '#f5c542', '#b07a06', '#ffe27a', '#c48a0a'], core: ['#d7263d', '#6b0a1a'], rib: ['#6b0a1a', '#f5c542'] },
  ];
  function medal(tier, size) {
    tier = Math.max(0, Math.min(5, tier | 0));
    const T = METAL[tier], k = 'bm' + (++uid), cx = 60, cy = 92;
    const g = (id, c, x2, y2) => `<linearGradient id="${k}${id}" x1="0" y1="0" x2="${x2 || 1}" y2="${y2 || 1}">${c.map((v, i) => `<stop offset="${P(i / (c.length - 1))}" stop-color="${v}"/>`).join('')}</linearGradient>`;
    let emb = '';
    const light = T.m[0], dark = T.m[2];
    if (tier === 0) emb = `<polygon points="${starPts(cx, cy, 17, 7.2, 5)}" fill="url(#${k}a)" stroke="${dark}" stroke-width="1.2"/>`;
    if (tier === 1) emb = laurel(cx, cy + 2, 23, 25, 135, 5, '#ffffff', '#aab4c2') + `<polygon points="${starPts(cx, cy - 1, 15, 6.4, 5)}" fill="#ffffff" stroke="${dark}" stroke-width="1.2"/>`;
    if (tier === 2) emb = laurel(cx, cy + 2, 24, 20, 145, 6, '#fff3b0', '#e0a91a') + `<polygon points="${starPts(cx, cy - 1, 16, 6.8, 5)}" fill="#fff8d6" stroke="${dark}" stroke-width="1.2"/>` + `<polygon points="${starPts(cx, cy - 1, 8, 3.4, 5)}" fill="#f5c542"/>`;
    if (tier === 3) emb = `<g stroke="#0b4a85" stroke-width="1" stroke-linejoin="round"><polygon points="${cx - 18},${cy - 6} ${cx - 10},${cy - 16} ${cx + 10},${cy - 16} ${cx + 18},${cy - 6} ${cx},${cy + 19}" fill="#d9f4ff"/><polygon points="${cx - 18},${cy - 6} ${cx + 18},${cy - 6} ${cx},${cy + 19}" fill="#8fd8ff"/><polygon points="${cx - 7},${cy - 6} ${cx + 7},${cy - 6} ${cx},${cy + 19}" fill="#bfeaff"/><polygon points="${cx - 10},${cy - 16} ${cx},${cy - 6} ${cx + 10},${cy - 16}" fill="#ffffff"/><line x1="${cx - 10}" y1="${cy - 16}" x2="${cx - 7}" y2="${cy - 6}"/><line x1="${cx + 10}" y1="${cy - 16}" x2="${cx + 7}" y2="${cy - 6}"/></g>` + sparkle(cx + 13, cy - 13, 4.5);
    if (tier === 4) emb = `<polygon points="${starPts(cx, cy, 24, 7, 8, -90)}" fill="#e9d2ff" opacity=".55"/><polygon points="${starPts(cx, cy, 20, 7.5, 4, -90)}" fill="#ffffff"/><polygon points="${starPts(cx, cy, 13, 5, 4, -45)}" fill="#f3e3ff"/><circle cx="${cx}" cy="${cy}" r="4" fill="#c18cff"/>`;
    if (tier === 5) emb = laurel(cx, cy + 4, 25, 25, 150, 6, '#ffe27a', '#d9a21b') + `<g stroke="#7a4b00" stroke-width="1.1" stroke-linejoin="round"><path d="M${cx - 16} ${cy + 8}L${cx - 18} ${cy - 10}L${cx - 8} ${cy - 2}L${cx} ${cy - 15}L${cx + 8} ${cy - 2}L${cx + 18} ${cy - 10}L${cx + 16} ${cy + 8}Z" fill="url(#${k}a)"/><rect x="${cx - 16}" y="${cy + 9}" width="32" height="5.5" rx="1.5" fill="url(#${k}a)"/></g><circle cx="${cx - 18}" cy="${cy - 11}" r="2.4" fill="#fff6c2"/><circle cx="${cx}" cy="${cy - 16}" r="2.6" fill="#fff6c2"/><circle cx="${cx + 18}" cy="${cy - 11}" r="2.4" fill="#fff6c2"/><circle cx="${cx}" cy="${cy + 3}" r="3" fill="#3ec1f0" stroke="#0b4a85" stroke-width=".8"/><circle cx="${cx - 9}" cy="${cy + 4}" r="2" fill="#ef3e4a"/><circle cx="${cx + 9}" cy="${cy + 4}" r="2" fill="#ef3e4a"/>`;
    const sp = tier >= 3 ? sparkle(20, 66, 5) + sparkle(102, 118, 4) + sparkle(98, 58, 3) : '';
    return `<svg class="medal" viewBox="0 0 120 145" width="${size || 56}" height="${(size || 56) * 145 / 120}" role="img" aria-label="${T.name}勋章"><defs>
${g('m', T.m)}${g('r', [T.m[2], T.m[1], T.m[0], T.m[1]], 1, 0)}${g('a', [light, T.m[1], T.m[3]], 0, 1)}
<radialGradient id="${k}c" cx=".4" cy=".35" r=".75"><stop offset="0" stop-color="${T.core[0]}"/><stop offset="1" stop-color="${T.core[1]}"/></radialGradient>
<linearGradient id="${k}gl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>
<path d="M30 0H54L68 58L50 66Z" fill="${T.rib[0]}"/><path d="M38 0H46L60 60L54 62Z" fill="${T.rib[1]}"/>
<path d="M90 0H66L52 58L70 66Z" fill="${T.rib[0]}"/><path d="M82 0H74L60 60L66 62Z" fill="${T.rib[1]}"/>
<rect x="44" y="50" width="32" height="10" rx="3" fill="url(#${k}r)"/>
<polygon points="${gear(cx, cy, 47, 43.5, 28)}" fill="url(#${k}m)"/>
<circle cx="${cx}" cy="${cy}" r="39" fill="url(#${k}r)"/>
<circle cx="${cx}" cy="${cy}" r="35" fill="url(#${k}c)"/>
<circle cx="${cx}" cy="${cy}" r="31.5" fill="none" stroke="${light}" stroke-opacity=".45" stroke-width="1" stroke-dasharray="2 2.6"/>
${emb}
<path d="M${cx - 33} ${cy - 6}A35 35 0 0 1 ${cx + 30} ${cy - 18}Q${cx} ${cy - 24} ${cx - 33} ${cy - 6}Z" fill="url(#${k}gl)"/>
${sp}</svg>`;
  }

  /* ---------- collectible badges ---------- */
  const PAL = {
    coral: ['#ff9a7a', '#e5484d', '#8c1d22'], orange: ['#ffc36b', '#f76b15', '#8a3305'], green: ['#7ae3a1', '#1f9d55', '#0c4d27'],
    teal: ['#6fe3d6', '#0f9a94', '#064744'], sky: ['#7cc8ff', '#1f6fe5', '#0b3477'], indigo: ['#a3b0ff', '#4450e0', '#1c2170'],
    purple: ['#d2a6ff', '#7a3ee0', '#36126f'], pink: ['#ffa6d2', '#d6337a', '#6e0f3b'], navy: ['#6f8fc4', '#24407a', '#0d1a38'],
    night: ['#8b84ff', '#2c2470', '#0f0b30'], gold: ['#fff1a8', '#f2b705', '#7a4b00'],
  };
  const I = {
    star: () => `<polygon points="${starPts(50, 51, 20, 8.5, 5)}"/>`,
    bolt: () => `<path d="M56 27L35 55H49L43 74L66 44H52Z"/>`,
    flame: (c) => `<path d="M50 26C59 37 67 44 67 57A17 17 0 0 1 33 57C33 48 38 43 42 37C43 45 46 48 49 49C47 41 47 34 50 26Z"/><path d="M50 52C55 56 58 59 58 64A8 8 0 0 1 42 64C42 59 46 56 50 52Z" fill="${c[0]}"/>`,
    crown: (c) => `<path d="M31 63L29 37L41 48L50 31L59 48L71 37L69 63Z"/><rect x="31" y="65" width="38" height="6" rx="2"/><circle cx="50" cy="55" r="3.5" fill="${c[1]}"/>`,
    book: (c) => `<path d="M48 38C42 33 35 32 28 34V67C35 65 42 66 48 70Z"/><path d="M52 38C58 33 65 32 72 34V67C65 65 58 66 52 70Z"/><path d="M33 42Q38 41 43 43M33 49Q38 48 43 50M33 56Q38 55 43 57M57 43Q62 41 67 42M57 50Q62 48 67 49M57 57Q62 55 67 56" fill="none" stroke="${c[1]}" stroke-width="1.6" opacity=".7"/>`,
    phones: () => `<path d="M33 57V50A17 17 0 0 1 67 50V57" fill="none" stroke-width="5"/><rect x="28" y="51" width="11" height="18" rx="5"/><rect x="61" y="51" width="11" height="18" rx="5"/>`,
    quill: (c) => `<path d="M68 28C50 30 37 45 35 67L39 67C43 56 50 49 59 45C53 46 48 48 45 50C51 41 59 35 68 28Z"/><path d="M35 67L31 74" stroke-width="3" fill="none"/><path d="M41 60L58 38" stroke="${c[1]}" stroke-width="1.4" fill="none" opacity=".6"/>`,
    rocket: (c) => `<path d="M50 25C59 33 61 44 59 58H41C39 44 41 33 50 25Z"/><circle cx="50" cy="42" r="4.5" fill="${c[1]}"/><path d="M41 49L33 61H41Z"/><path d="M59 49L67 61H59Z"/><path d="M45 61L50 74L55 61Z" fill="#ffd36b"/>`,
    summit: () => `<path d="M27 71L45 42L53 54L58 47L73 71Z"/><path d="M45 42V27" stroke-width="2.6" fill="none"/><path d="M45 27L57 31.5L45 36Z"/>`,
    target: () => `<circle cx="48" cy="52" r="19" fill="none" stroke-width="4"/><circle cx="48" cy="52" r="11" fill="none" stroke-width="4"/><circle cx="48" cy="52" r="4"/><path d="M48 52L69 31" stroke-width="3" fill="none"/><path d="M64 30L70 30L70 36L74 32L74 26L68 26Z"/>`,
    gem: (c) => `<path d="M34 41L42 31H58L66 41L50 70Z"/><path d="M34 41H66M42 31L46 41L50 70L54 41L58 31" fill="none" stroke="${c[1]}" stroke-width="1.6"/>`,
    key: () => `<circle cx="39" cy="41" r="10" fill="none" stroke-width="5"/><path d="M46 48L69 71M60 62L66 56M65 67L71 61" fill="none" stroke-width="5"/>`,
    compass: () => `<circle cx="50" cy="50" r="21" fill="none" stroke-width="4"/><path d="M50 33L57 50H43Z"/><path d="M43 50H57L50 67Z" opacity=".5"/>`,
    moon: () => `<path d="M55 28A22 22 0 1 0 71 60A17 17 0 1 1 55 28Z"/>` + sparkle(66, 35, 4.5) + sparkle(72, 46, 2.8),
    sun: () => `<circle cx="50" cy="50" r="10"/>` + [0, 45, 90, 135, 180, 225, 270, 315].map(a => { const r = a * Math.PI / 180; return `<path d="M${P(50 + 15 * Math.cos(r))} ${P(50 + 15 * Math.sin(r))}L${P(50 + 22 * Math.cos(r))} ${P(50 + 22 * Math.sin(r))}" stroke-width="4" fill="none"/>`; }).join(''),
    leaf: (c) => `<path d="M31 69C31 45 46 32 69 30C69 55 56 69 31 69Z"/><path d="M33 67L60 40" stroke="${c[1]}" stroke-width="2" fill="none"/>`,
    anchor: () => `<circle cx="50" cy="31" r="4.5" fill="none" stroke-width="3.5"/><path d="M50 36V70M41 43H59M33 55C34 66 42 70 50 70C58 70 66 66 67 55" fill="none" stroke-width="4"/><path d="M29 57L33 51L37 57Z"/><path d="M63 57L67 51L71 57Z"/>`,
    trophy: () => `<path d="M38 30H62V43A12 12 0 0 1 38 43Z"/><path d="M38 34H32A7 7 0 0 0 39 48M62 34H68A7 7 0 0 1 61 48" fill="none" stroke-width="3"/><rect x="47" y="54" width="6" height="8"/><rect x="39" y="62" width="22" height="7" rx="2"/>`,
    shield: (c) => `<path d="M50 27L69 34V48C69 60 61 68 50 73C39 68 31 60 31 48V34Z"/><path d="M41 50L48 57L60 43" fill="none" stroke="${c[1]}" stroke-width="5"/>`,
    bulb: (c) => `<path d="M50 27A16 16 0 0 1 59 56V61H41V56A16 16 0 0 1 50 27Z"/><rect x="42" y="63" width="16" height="4" rx="1.5"/><rect x="44.5" y="68.5" width="11" height="4" rx="1.5"/><path d="M46 52L50 44L54 52" fill="none" stroke="${c[1]}" stroke-width="2"/>`,
    hourglass: (c) => `<path d="M35 27H65V32C65 42 55 46 55 50C55 54 65 58 65 68V73H35V68C35 58 45 54 45 50C45 46 35 42 35 32Z"/><path d="M42 68C42 62 50 58 50 58C50 58 58 62 58 68Z M44 36H56C54 41 50 44 50 44C50 44 46 41 44 36Z" fill="${c[1]}"/>`,
    globe: () => `<circle cx="50" cy="50" r="21" fill="none" stroke-width="3.5"/><ellipse cx="50" cy="50" rx="9" ry="21" fill="none" stroke-width="3"/><path d="M29 50H71M32 39H68M32 61H68" fill="none" stroke-width="3"/>`,
    note: () => `<circle cx="39" cy="64" r="7"/><circle cx="63" cy="58" r="7"/><path d="M44.5 64V35M68.5 58V29" stroke-width="4" fill="none"/><path d="M43 33L70 26V34L43 41Z"/>`,
    lens: () => `<circle cx="45" cy="45" r="14" fill="none" stroke-width="5.5"/><path d="M55 55L69 69" stroke-width="8" fill="none"/>`,
    plane: () => `<path d="M27 49L73 30L61 71L49 57Z"/><path d="M49 57L73 30L46 53Z" opacity=".6"/>`,
    castle: () => `<path d="M33 71V41H39V46H45V41H55V46H61V41H67V71H57V61A7 7 0 0 0 43 61V71Z"/><path d="M50 41V27" stroke-width="2.4" fill="none"/><path d="M50 27L59 30.5L50 34Z"/>`,
    snow: () => [0, 60, 120].map(a => `<g transform="rotate(${a} 50 50)"><path d="M50 28V72M44 33L50 39L56 33M44 67L50 61L56 67" fill="none" stroke-width="3.6"/></g>`).join(''),
    clover: () => `<circle cx="50" cy="39" r="9"/><circle cx="61" cy="50" r="9"/><circle cx="50" cy="61" r="9"/><circle cx="39" cy="50" r="9"/><path d="M53 57Q56 68 64 73" fill="none" stroke-width="3.2"/>`,
    wings: () => `<path d="M48 60C37 60 27 52 25 37C32 42 38 43 43 41C36 39 32 35 31 30C38 34 45 36 48 41Z"/><path d="M52 60C63 60 73 52 75 37C68 42 62 43 57 41C64 39 68 35 69 30C62 34 55 36 52 41Z"/><circle cx="50" cy="64" r="4.5"/>`,
    planet: () => `<circle cx="50" cy="50" r="13"/><ellipse cx="50" cy="50" rx="25" ry="7.5" transform="rotate(-20 50 50)" fill="none" stroke-width="3.2"/>` + sparkle(28, 31, 3.5) + sparkle(72, 70, 2.8),
  };
  // [name, icon, shape, palette, rarity 0 普通 / 1 稀有 / 2 传说]
  const LIST = [
    ['星光初现', 'star', 'disc', 'sky', 0], ['闪电速度', 'bolt', 'hex', 'orange', 0], ['燃烧斗志', 'flame', 'shield', 'coral', 1], ['王者之冠', 'crown', 'burst', 'purple', 2],
    ['博览群书', 'book', 'disc', 'teal', 0], ['顺风耳', 'phones', 'hex', 'indigo', 0], ['妙笔生花', 'quill', 'shield', 'pink', 1], ['火箭冲刺', 'rocket', 'oct', 'navy', 1],
    ['登顶之旗', 'summit', 'disc', 'green', 0], ['百发百中', 'target', 'hex', 'coral', 0], ['稀世宝石', 'gem', 'burst', 'sky', 2], ['解锁密钥', 'key', 'oct', 'orange', 0],
    ['方向感', 'compass', 'disc', 'navy', 0], ['夜猫学霸', 'moon', 'shield', 'night', 1], ['晨光早鸟', 'sun', 'hex', 'orange', 0], ['新芽成长', 'leaf', 'disc', 'green', 0],
    ['稳如船锚', 'anchor', 'oct', 'teal', 0], ['冠军奖杯', 'trophy', 'burst', 'coral', 2], ['铜墙铁壁', 'shield', 'hex', 'indigo', 1], ['灵光一闪', 'bulb', 'disc', 'purple', 0],
    ['时间大师', 'hourglass', 'oct', 'pink', 1], ['环游世界', 'globe', 'disc', 'sky', 0], ['语感节奏', 'note', 'hex', 'pink', 0], ['火眼金睛', 'lens', 'shield', 'orange', 1],
    ['一飞冲天', 'plane', 'oct', 'teal', 1], ['坚固城堡', 'castle', 'shield', 'navy', 0], ['冷静头脑', 'snow', 'hex', 'sky', 1], ['幸运四叶草', 'clover', 'disc', 'green', 1],
    ['展翅高飞', 'wings', 'burst', 'indigo', 2], ['星际旅人', 'planet', 'burst', 'night', 2],
  ];
  const RARITY = [['普通', '#5b8def'], ['稀有', '#a855f7'], ['传说', '#f2a900']];
  const shapePath = (s, sc) => {
    const R = 46 * sc;
    if (s === 'disc') return `<polygon points="${gear(50, 50, R, R - 3.2 * sc, 24)}"/>`;
    if (s === 'hex') return `<polygon points="${polyPts(50, 50, R, 6, -90)}" stroke-linejoin="round" stroke-width="${7 * sc}"/>`;
    if (s === 'oct') return `<polygon points="${polyPts(50, 50, R, 8, -112.5)}" stroke-linejoin="round" stroke-width="${6 * sc}"/>`;
    if (s === 'burst') return `<polygon points="${starPts(50, 50, R, R * .86, 16)}" stroke-linejoin="round" stroke-width="${3 * sc}"/>`;
    const t = 50 - R, b = 50 + R, l = 50 - R * .86, r = 50 + R * .86;  // shield
    return `<path d="M50 ${t}L${r} ${t + R * .22}V${50 + R * .05}C${r} ${50 + R * .55} ${50 + R * .4} ${b - R * .12} 50 ${b}C${50 - R * .4} ${b - R * .12} ${l} ${50 + R * .55} ${l} ${50 + R * .05}V${t + R * .22}Z" stroke-linejoin="round" stroke-width="${3 * sc}"/>`;
  };
  function badge(i, size, locked) {
    const L = LIST[((i % LIST.length) + LIST.length) % LIST.length], k = 'bb' + (++uid), sz = size || 48;
    const [name, icon, shape, pal, rar] = L, c = PAL[pal];
    if (locked) {
      return `<svg class="badge-svg lock" viewBox="0 0 100 100" width="${sz}" height="${sz}" role="img" aria-label="未解锁"><g fill="currentColor" stroke="currentColor" opacity=".16">${shapePath(shape, .98)}</g><g fill="currentColor" stroke="currentColor" opacity=".3">${shapePath(shape, .8)}</g><text x="50" y="62" text-anchor="middle" font-size="34" font-weight="800" fill="currentColor" opacity=".45">?</text></svg>`;
    }
    const rim = rar === 2 ? PAL.gold : rar === 1 ? ['#ffffff', '#c9d1dc', '#6b7686'] : [c[0], c[1], c[2]];
    const sp = rar === 2 ? sparkle(84, 18, 6) + sparkle(14, 80, 4.5) + sparkle(88, 76, 3) : rar === 1 ? sparkle(82, 20, 4.5) : '';
    return `<svg class="badge-svg" viewBox="0 0 100 100" width="${sz}" height="${sz}" role="img" aria-label="${name}"><defs>
<linearGradient id="${k}r" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${rim[0]}"/><stop offset=".45" stop-color="${rim[1]}"/><stop offset=".7" stop-color="${rim[2]}"/><stop offset="1" stop-color="${rim[1]}"/></linearGradient>
<radialGradient id="${k}f" cx=".38" cy=".3" r=".85"><stop offset="0" stop-color="${c[0]}"/><stop offset=".55" stop-color="${c[1]}"/><stop offset="1" stop-color="${c[2]}"/></radialGradient>
<linearGradient id="${k}g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".5"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>
<g fill="${c[2]}" stroke="${c[2]}" opacity=".35" transform="translate(0 2.5)">${shapePath(shape, .98)}</g>
<g fill="url(#${k}r)" stroke="url(#${k}r)">${shapePath(shape, .98)}</g>
<g fill="url(#${k}f)" stroke="url(#${k}f)">${shapePath(shape, .82)}</g>
<g fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="1" stroke-dasharray="2.2 2.4">${shapePath(shape, .74).replace(/stroke-width="[^"]*"/, '')}</g>
<g fill="${c[2]}" stroke="${c[2]}" opacity=".35" stroke-linecap="round" stroke-linejoin="round" transform="translate(0 2)">${I[icon](c)}</g>
<g fill="#fff" stroke="#fff" stroke-width="0" stroke-linecap="round" stroke-linejoin="round">${I[icon](c)}</g>
<ellipse cx="44" cy="30" rx="26" ry="13" fill="url(#${k}g)"/>${sp}</svg>`;
  }
  window.BADGES = {
    medal, badge, N: LIST.length,
    name: (i) => LIST[i % LIST.length][0],
    rarity: (i) => LIST[i % LIST.length][4],
    rarityTag: (i) => { const r = RARITY[LIST[i % LIST.length][4]]; return `<span class="rar" style="background:${r[1]}">${r[0]}</span>`; },
    TIER_NAMES: METAL.map(m => m.name),
  };
})();

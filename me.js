/* 学生档案（入学小测生成）· 所有练习页共用
   - 老学员：专属链接 #rebecca 等照旧，STUDENTS 里写死的设置优先。
   - 新学员：在 start/ 做入学小测 → 档案存在这台手机的 localStorage('me1')，
     之后打开任何页面（不带 #名字）都会自动认出是谁、按级别配好。
   - 换手机 / 换浏览器：在 start/ 粘贴恢复码，或打开 start/#r=恢复码。 */
(function () {
  var K = 'me1';
  var GOALS = { ielts: '雅思 IELTS', dse: 'HKDSE', exam: '中考 / 高考', school: '学校考试 / 毕业要求', life: '日常交流 / 工作' };
  var TIERS = { A: '基础', B: '中级', C: '进阶' };
  function today() { var d = new Date(Date.now() + 8 * 3600e3); return d.toISOString().slice(0, 10); }
  function get() { try { var p = JSON.parse(localStorage.getItem(K)); return p && p.id ? p : null; } catch (e) { return null; } }
  function save(p) { try { localStorage.setItem(K, JSON.stringify(p)); } catch (e) {} return p; }
  function b64(s) { var u = new TextEncoder().encode(s), b = ''; for (var i = 0; i < u.length; i++) b += String.fromCharCode(u[i]); return btoa(b).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
  function unb64(s) { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; var b = atob(s), u = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new TextDecoder().decode(u); }
  function code(p) {
    var s = p.s || {};
    return 'TE1-' + b64(JSON.stringify([p.id, p.n, p.g, p.m, p.l, p.vb, p.ls, p.rs, p.d, s.v, s.g, s.l, s.r]));
  }
  function parse(c) {
    try {
      c = String(c).trim().replace(/^[\s\S]*?(TE1-[A-Za-z0-9_-]+)[\s\S]*$/, '$1');
      if (c.indexOf('TE1-') !== 0) return null;
      var a = JSON.parse(unb64(c.slice(4)));
      if (!a[0] || !/^[A-C]$/.test(a[4])) return null;
      return { v: 1, id: a[0], n: a[1], g: a[2], m: a[3], l: a[4], vb: a[5], ls: a[6], rs: a[7], d: a[8], s: { v: a[9], g: a[10], l: a[11], r: a[12] } };
    } catch (e) { return null; }
  }
  // 每个页面按级别的默认设置（新学员用；老学员仍用各页 STUDENTS 里的设置）
  function cfg(p) {
    if (!p || p.legacy) return null;
    var L = p.l, m = +p.m || 40;
    return {
      id: p.id, name: p.n, lv: L, since: p.d || today(),
      vocab: { bank: '_' + (p.vb || L).toLowerCase(), count: 50, minutes: L === 'C' ? 15 : 12, pass: 95 },
      listen: { name: p.n, goal: m >= 45 ? 4 : 3, start: p.ls || 'instr' },
      read: { name: p.n, tier: L, goal: m >= 45 ? 4 : 3, start: p.rs || (L === 'A' ? 'para' : 'tfng') },
      speak: { name: p.n, lv: L },
      write: L === 'A' ? { name: p.n, lv: 'A', words: 60, min: 15 } : L === 'B' ? { name: p.n, lv: 'B', words: 120, min: 20 } : { name: p.n, lv: 'C', words: 150, min: 25 }
    };
  }
  // 当前学生 id：#后面的名字优先，否则用这台手机上的档案
  function cur() {
    var h = decodeURIComponent((location.hash || '').slice(1)).toLowerCase().split(/[?&]/)[0].trim();
    if (h && h.indexOf('r=') !== 0) return h;
    var p = get(); return p ? p.id : '';
  }
  // 只在 id 正好是这台手机上的新学员档案时，返回该页的设置
  function forPage(id, page) { var p = get(); if (!p || p.legacy || p.id !== id) return null; var c = cfg(p); return c && c[page]; }
  // 老学员用专属链接打开过 → 记住，之后打开统一链接也能认出来
  function remember(id, name) { var p = get(); if (!p || p.legacy) save({ v: 1, id: id, n: name || id, legacy: 1 }); }
  window.MEP = { get: get, save: save, code: code, parse: parse, cfg: cfg, cur: cur, forPage: forPage, remember: remember, today: today, GOALS: GOALS, TIERS: TIERS, START: 'start/' };
})();

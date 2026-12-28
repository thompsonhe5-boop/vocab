/* 约课平台 · 共用小工具 */
(function () {
  var C = window.BOOK_API || {};
  function call(fn, args) {
    var ctl = typeof AbortController === 'function' ? new AbortController() : null;
    var timer = ctl && setTimeout(function () { ctl.abort(); }, 20000);
    return fetch(C.rpc + fn, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'apikey': C.key },
      body: JSON.stringify(args || {}),
      signal: ctl ? ctl.signal : undefined
    }).then(function (r) {
      return r.text().then(function (t) {
        var d = null; try { d = t ? JSON.parse(t) : null; } catch (e) {}
        if (!r.ok) throw new Error((d && d.message) || ('网络出错了（' + r.status + '），稍后再试'));
        return d;
      });
    }, function () {
      throw new Error('连不上服务器，检查一下网络再试');
    }).finally(function () { if (timer) clearTimeout(timer); });
  }
  var esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  // 日期/时间按指定时区（默认这台设备的时区）显示
  function parts(d, tz) {
    var f = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', weekday: 'short', hour12: false });
    var o = {}; f.formatToParts(new Date(d)).forEach(function (p) { o[p.type] = p.value; });
    if (o.hour === '24') o.hour = '00';
    return o;
  }
  var WD = { Mon: '周一', Tue: '周二', Wed: '周三', Thu: '周四', Fri: '周五', Sat: '周六', Sun: '周日' };
  function dayKey(d, tz) { var o = parts(d, tz); return o.year + '-' + o.month + '-' + o.day; }
  function hm(d, tz) { var o = parts(d, tz); return o.hour + ':' + o.minute; }
  function md(d, tz) { var o = parts(d, tz); return (+o.month) + '月' + (+o.day) + '日'; }
  function wd(d, tz) { return WD[parts(d, tz).weekday] || ''; }
  function full(d, tz) { return md(d, tz) + ' ' + wd(d, tz) + ' ' + hm(d, tz); }
  function tzName() {
    var z = ''; try { z = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) {}
    var N = { 'Asia/Shanghai': '北京时间', 'Asia/Chongqing': '北京时间', 'Asia/Urumqi': '北京时间', 'Asia/Harbin': '北京时间', 'Asia/Hong_Kong': '香港时间', 'Asia/Macau': '澳门时间', 'Asia/Taipei': '台北时间', 'Asia/Seoul': '首尔时间', 'Asia/Tokyo': '东京时间', 'Asia/Singapore': '新加坡时间', 'America/New_York': '美东时间', 'America/Chicago': '美中时间', 'America/Los_Angeles': '美西时间', 'Europe/London': '伦敦时间', 'Australia/Sydney': '悉尼时间' };
    return N[z] || z || '本地时间';
  }
  window.BK = { call: call, esc: esc, dayKey: dayKey, hm: hm, md: md, wd: wd, full: full, tzName: tzName };
})();

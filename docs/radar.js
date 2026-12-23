// The page: the box, the radar, the list and the sum of renewals. The reading itself is in cert.js.
(function () {
  'use strict';
  var $ = function (s) { return document.querySelector(s); }, NS = 'http://www.w3.org/2000/svg', DAY = 86400000;
  var now = new Date(), items = [], only = '', timer = 0;
  var box = $('#box'), svg = $('#radar svg'), cap = $('#cap');
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

  // invented names, with ends counted from today so that the sample never goes stale
  var SAMPLE = [['old.bank.example', -3, 1], ['vpn.bank.example', 5, 1], ['api.bank.example', 12, 1], ['mail.school.example', 21, 1], ['www.clinic.example', 27, 1], ['sso.bank.example', 41, 1], ['pay.shop.example', 55, 1],
    ['*.apps.bank.example', 72, 1], ['www.school.example', 86, 1], ['booking.clinic.example', 104, 1], ['www.bank.example', 133, 1], ['www.shop.example', 168, 1], ['hr.bank.example', 214, 0], ['db1.clinic.example', 290, 0], ['ldap.bank.example', 377, 0]];
  function sampleText() {
    return SAMPLE.map(function (r) { return [r[0], new Date(+now + r[1] * DAY).toISOString().slice(0, 10), r[2] ? 'Example Public CA' : 'Example Internal CA'].join(', '); }).join('\n');
  }

  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function shape(tag, at, cls) { var e = document.createElementNS(NS, tag); for (var k in at) e.setAttribute(k, at[k]); if (cls) e.setAttribute('class', cls); return e; }
  function date(d) { return d.getUTCDate() + ' ' + MONTHS[d.getUTCMonth()] + ' ' + d.getUTCFullYear(); }
  function limits() { var u = Math.max(1, Math.round(+$('#urgent').value) || 30), s = Math.max(u + 1, Math.round(+$('#soon').value) || 60); return [u, s]; }
  function of(c) { var l = limits(); return Cert.state(c, now, l[0], l[1]); }
  function wanted(c) {
    var q = $('#q').value.trim().toLowerCase();
    return (!only || of(c) === only) && (!q || (c.name + ' ' + c.others.join(' ') + ' ' + c.issuer).toLowerCase().indexOf(q) > -1);
  }
  function count(n, one, many) { return n + ' ' + (n === 1 ? one : many); }

  // ---- the radar: distance from the centre is time, the angle only keeps the order
  function draw() {
    svg.textContent = '';
    var w = Math.round($('#radar').clientWidth), wide = w > 440, mid = w / 2, R = mid - 14, l = limits();
    var edges = [0, l[0], l[1]].concat([90, 180, 398].filter(function (d) { return d > l[1]; })), n = edges.length - 1, core = wide ? 0.17 : 0.21;
    var rad = edges.map(function (d, i) { return R * (core + (1 - core) * Math.pow(i / n, 0.75)); });
    function far(d) {
      for (var i = 0; i < n; i++) if (d < edges[i + 1]) return rad[i] + (rad[i + 1] - rad[i]) * (d - edges[i]) / (edges[i + 1] - edges[i]);
      return R;
    }
    svg.setAttribute('viewBox', '0 0 ' + w + ' ' + w);
    svg.appendChild(shape('circle', { cx: mid, cy: mid, r: R }, 'disc'));
    svg.appendChild(shape('circle', { cx: mid, cy: mid, r: rad[1] }, 'near'));
    for (var i = 1; i <= n; i++) svg.appendChild(shape('circle', { cx: mid, cy: mid, r: rad[i] }, i === n ? 'ring edge' : 'ring'));

    var live = items.filter(function (c) { return c.until >= now; }), dead = items.length - live.length;
    var at = live.map(function (c) { return Math.max(far(Cert.days(c, now)), rad[0] + (wide ? 18 : 14)); }), sum = at.reduce(function (a, r) { return a + 1 / r; }, 0);
    var gap = 0.42, room = live.length ? (Math.PI * 2 - gap) / sum : 0, size = Math.max(3, Math.min(wide ? 14 : 11, room * 0.44)), turn = gap / 2;

    svg.appendChild(shape('circle', { cx: mid, cy: mid, r: rad[0] }, dead ? 'core late' : 'core'));
    (dead ? [[String(dead), -8, 'core-n late'], ['expired', 13, 'core-w late']] : [['today', 0, 'core-w']]).forEach(function (t) {
      var s = shape('text', { x: mid, y: mid + t[1] }, t[2]); s.textContent = t[0]; svg.appendChild(s);
    });
    for (i = 1; i <= n; i++) {
      var name = shape('text', { x: mid, y: mid - rad[i] + 13 }, i === 1 ? 'ring-name in' : 'ring-name');
      name.textContent = edges[i] + (i === n && wide ? ' or more' : i === 1 ? ' days' : ''); svg.appendChild(name);
    }
    live.forEach(function (c, k) {
      turn += room / at[k] / 2;
      svg.appendChild(shape('path', { d: 'M' + (mid + Math.sin(turn) * rad[0]).toFixed(1) + ' ' + (mid - Math.cos(turn) * rad[0]).toFixed(1) + 'L' + (mid + Math.sin(turn) * at[k]).toFixed(1) + ' ' + (mid - Math.cos(turn) * at[k]).toFixed(1) }, 'ray ' + of(c)));
      var g = shape('g', { transform: 'translate(' + (mid + Math.sin(turn) * at[k]).toFixed(1) + ' ' + (mid - Math.cos(turn) * at[k]).toFixed(1) + ')' }, 'spot ' + of(c) + (wanted(c) ? '' : ' off'));
      turn += room / at[k] / 2;
      g.appendChild(shape('circle', { r: size.toFixed(1) }));
      if (size >= 9) { var t = shape('text', { 'font-size': size > 12 ? 14 : 12 }); t.textContent = c.no; g.appendChild(t); }
      g.addEventListener('mouseenter', function () { point(c); }); g.addEventListener('mouseleave', function () { point(null); });
      g.addEventListener('click', function () { point(c); if (c.row) c.row.scrollIntoView({ block: 'center' }); });
      c.spot = g; svg.appendChild(g);
    });
  }

  function point(c) {
    items.forEach(function (x) { if (x.spot) x.spot.classList.toggle('on', x === c); if (x.row) x.row.classList.toggle('on', x === c); });
    cap.textContent = '';
    if (c) { cap.appendChild(el('b', '', c.name)); cap.appendChild(document.createTextNode(', ' + (c.until < now ? '' : 'until ' + date(c.until) + ', ') + Cert.left(c, now))); }
    else cap.textContent = items.length ? 'The centre is today and every ring is further off. Clockwise from the top, the order is that of the list below.' : 'The centre is today and every ring is further off.';
  }

  // ---- the list
  function list() {
    var rows = $('#rows'), n = { expired: 0, urgent: 0, soon: 0, later: 0 }, l = limits(), seen = 0;
    rows.textContent = '';
    items.forEach(function (c) {
      var s = of(c), tr = el('tr', s), who = el('th', 'who'), num = el('td', 'num');
      n[s]++; c.row = null;
      if (!wanted(c)) return;
      seen++; who.scope = 'row'; num.appendChild(el('span', '', c.no)); who.appendChild(el('b', '', c.name));
      var more = c.others.length ? 'also ' + c.others.slice(0, 3).join(', ') + (c.others.length > 3 ? ' and ' + (c.others.length - 3) + ' more' : '') : c.ca ? 'certificate of an authority' : '';
      if (more) who.appendChild(document.createTextNode(more));
      [num, who, el('td', '', c.issuer), el('td', '', c.key), el('td', 'when', date(c.until)), el('td', 'left', Cert.left(c, now))].forEach(function (x) { tr.appendChild(x); });
      tr.addEventListener('mouseenter', function () { point(c); }); tr.addEventListener('mouseleave', function () { point(null); });
      c.row = tr; rows.appendChild(tr);
    });
    var names = { expired: 'expired', urgent: 'under ' + l[0] + ' days', soon: 'under ' + l[1] + ' days', later: 'later' };
    [].forEach.call($('#states').children, function (b) { var k = b.dataset.k; b.firstChild.textContent = n[k]; b.lastChild.textContent = names[k]; b.setAttribute('aria-pressed', String(only === k)); });
    svg.setAttribute('aria-label', items.length ? 'The certificates by the time they have left: ' + ['expired', 'urgent', 'soon', 'later'].map(function (k) { return n[k] + ' ' + names[k]; }).join(', ') : 'An empty radar');
    $('table').classList.toggle('no-key', !items.some(function (c) { return c.key; })); $('table').classList.toggle('no-issuer', !items.some(function (c) { return c.issuer; }));
    $('table').hidden = !seen; $('#none').hidden = !!seen;
    $('#none').textContent = items.length ? 'No certificate matches. Clear the search or press the chosen group again.' : 'Nothing to show yet. Paste a certificate or a list in the box above.';
    $('#csv').disabled = $('#ics').disabled = !items.length;
  }

  function show() { draw(); list(); point(null); }

  function readBox() {
    var r = Cert.read(box.value), said = $('#said'), isSample = box.value === sampleText();
    now = new Date();
    items = r.items.sort(function (a, b) { return a.until - b.until; }); items.forEach(function (c, i) { c.no = i + 1; });
    said.textContent = '';
    said.appendChild(el('p', '', isSample ? 'This is a sample with invented names. Paste your own over it.' : !box.value.trim() ? 'The box is empty.' : count(items.length, 'certificate read.', 'certificates read.')));
    r.problems.forEach(function (p) { said.appendChild(el('p', 'bad', p)); });
    show();
  }

  // ---- files: a certificate in DER becomes PEM in the box, and the rest is text already
  function pem(b) { var s = ''; for (var i = 0; i < b.length; i++) s += String.fromCharCode(b[i]); return '-----BEGIN CERTIFICATE-----\n' + btoa(s).replace(/.{64}/g, '$&\n') + '\n-----END CERTIFICATE-----'; }
  $('#files').addEventListener('change', function () {
    var files = [].slice.call(this.files), out = [], start = box.value === sampleText() ? '' : box.value.trim();
    this.value = '';
    Promise.all(files.map(function (f) { return f.arrayBuffer().then(function (a) { var b = new Uint8Array(a); out.push(b[0] === 0x30 ? pem(b) : new TextDecoder().decode(b)); }); })).then(function () {
      box.value = [start].concat(out).filter(Boolean).join('\n'); readBox();
    });
  });

  function save(name, type, text) {
    var a = el('a'); a.href = URL.createObjectURL(new Blob([text], { type: type })); a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  }

  function steps() {
    var held = Math.max(1, Math.round(+$('#count').value) || 1), rows = $('#stepRows'), today = now.toISOString().slice(0, 10), S = Cert.STEPS;
    rows.textContent = '';
    S.forEach(function (s, i) {
      var next = S[i + 1], live = (!s.from || s.from <= today) && (!next || next.from > today), tr = el('tr', live ? 'now' : ''), h = el('th', '', s.from ? 'From ' + date(new Date(s.from)) + (live ? ', in force now' : '') : 'Before ' + date(new Date(next.from)));
      var year = Cert.renewals(held, s.life), week = year / 52;
      h.scope = 'row'; tr.appendChild(h);
      [s.life + ' days', year.toLocaleString('en-US'), week < 10 ? week.toFixed(1) : Math.round(week).toLocaleString('en-US')].forEach(function (t) { tr.appendChild(el('td', '', t)); });
      rows.appendChild(tr);
    });
  }

  ['expired', 'urgent', 'soon', 'later'].forEach(function (k) {
    var b = el('button', k); b.type = 'button'; b.dataset.k = k; b.appendChild(el('b')); b.appendChild(el('span'));
    b.addEventListener('click', function () { only = only === k ? '' : k; show(); }); $('#states').appendChild(b);
  });
  box.addEventListener('input', function () { clearTimeout(timer); timer = setTimeout(readBox, 150); });
  box.addEventListener('focus', function () { if (box.value === sampleText()) box.select(); });
  $('#open').addEventListener('click', function () { $('#files').click(); });
  $('#clear').addEventListener('click', function () { box.value = ''; readBox(); box.focus(); });
  $('#sample').addEventListener('click', function () { box.value = sampleText(); readBox(); });
  ['#q', '#urgent', '#soon'].forEach(function (s) { $(s).addEventListener('input', show); });
  $('#count').addEventListener('input', steps);
  $('#csv').addEventListener('click', function () { var l = limits(); save('certificates.csv', 'text/csv', '\ufeff' + Cert.csv(items.filter(wanted), now, l[0], l[1])); });
  $('#ics').addEventListener('click', function () { save('certificates.ics', 'text/calendar', Cert.calendar(items.filter(wanted), now, limits()[0])); });
  var width = 0; new ResizeObserver(function () { var w = $('#radar').clientWidth; if (w !== width) { width = w; draw(); } }).observe($('#radar'));

  box.value = sampleText(); readBox(); steps();
})();

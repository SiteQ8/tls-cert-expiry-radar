// Reads certificates out of a text: PEM blocks, wherever they stand in it, and lines such as
// "www.bank.example, 2027-03-01, Example CA". It runs in the page and in the tests, and asks the network for nothing.
(function (root) {
  'use strict';

  // ---- DER: a tag, a length and a value, and values inside values
  function node(b, i) {
    var len = b[i + 1], p = i + 2;
    if (len & 0x80) { var n = len & 0x7f; len = 0; while (n--) len = len * 256 + b[p++]; }
    if (!(p + len <= b.length)) throw new Error('the certificate is cut short');
    return { tag: b[i], start: p, end: p + len };
  }
  function inside(b, n) { var out = [], i = n.start; while (i < n.end) { var c = node(b, i); out.push(c); i = c.end; } return out; }
  function hex(b, n) { var s = ''; for (var i = n.start; i < n.end; i++) s += (b[i] < 16 ? '0' : '') + b[i].toString(16); return s; }
  function text(b, n) {
    var part = b.slice(n.start, n.end), s = '';
    if (n.tag === 0x1e) { for (var i = 0; i + 1 < part.length; i += 2) s += String.fromCharCode(part[i] * 256 + part[i + 1]); return s; }
    return new TextDecoder(n.tag === 0x14 ? 'latin1' : 'utf-8').decode(part);
  }
  // two digits of a year mean 1950 to 2049
  function time(b, n) {
    var s = text(b, n), y = n.tag === 0x17 ? +s.slice(0, 2) : +s.slice(0, 4), r = n.tag === 0x17 ? s.slice(2) : s.slice(4);
    if (n.tag === 0x17) y += y < 50 ? 2000 : 1900;
    return new Date(Date.UTC(y, +r.slice(0, 2) - 1, +r.slice(2, 4), +r.slice(4, 6), +r.slice(6, 8), +r.slice(8, 10) || 0));
  }
  function names(b, n) {
    var o = {};
    inside(b, n).forEach(function (set) {
      inside(b, set).forEach(function (pair) { var k = inside(b, pair); o[hex(b, k[0])] = text(b, k[1]); });
    });
    return { cn: o['550403'] || '', org: o['55040a'] || '' };
  }

  var CURVES = { '2a8648ce3d030107': 'ECDSA P-256', '2b81040022': 'ECDSA P-384', '2b81040023': 'ECDSA P-521' };
  function key(b, n) {
    var k = inside(b, n), alg = inside(b, k[0]), oid = hex(b, alg[0]);
    if (oid === '2a864886f70d010101') {
      var mod = inside(b, node(b, k[1].start + 1))[0], i = mod.start;
      while (b[i] === 0) i++;
      return 'RSA ' + ((mod.end - i) * 8 - Math.clz32(b[i]) + 24);
    }
    if (oid === '2a8648ce3d0201') return CURVES[hex(b, alg[1])] || 'ECDSA';
    if (oid === '2b6570') return 'Ed25519';
    return 'Other';
  }

  function certificate(b) {
    var t = inside(b, inside(b, node(b, 0))[0]), i = t[0].tag === 0xa0 ? 1 : 0;
    var issuer = names(b, t[i + 2]), life = inside(b, t[i + 3]), subject = names(b, t[i + 4]), san = [], ca = false;
    t.filter(function (x) { return x.tag === 0xa3; }).forEach(function (x) {
      inside(b, inside(b, x)[0]).forEach(function (ext) {
        var e = inside(b, ext), id = hex(b, e[0]), value = node(b, e[e.length - 1].start);
        if (id === '551d11') inside(b, value).forEach(function (g) {
          if (g.tag === 0x82) san.push(text(b, g));
          if (g.tag === 0x87 && g.end - g.start === 4) san.push([].join.call(b.slice(g.start, g.end), '.'));
        });
        if (id === '551d13') ca = inside(b, value).some(function (v) { return v.tag === 0x01 && b[v.start] !== 0; });
      });
    });
    return {
      name: san[0] || subject.cn || subject.org || 'No name', others: san.slice(1), issuer: issuer.org || issuer.cn,
      from: time(b, life[0]), until: time(b, life[1]), key: key(b, t[i + 5]), ca: ca, serial: hex(b, t[i])
    };
  }

  function bytes(base64) {
    var s = atob(base64.replace(/[^A-Za-z0-9+/=]/g, '')), b = new Uint8Array(s.length);
    for (var i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
    return b;
  }

  // a date on its own ends with the day it names
  function date(s) {
    var m = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}:\d{2}(?::\d{2})?)Z?)?$/.exec(s);
    var d = m ? new Date(m[1] + '-' + m[2] + '-' + m[3] + 'T' + (m[4] || '23:59:59') + 'Z') : /^[A-Z][a-z]{2} +\d{1,2} [\d:]{8} \d{4} GMT$/.test(s) ? new Date(s) : null;
    return d && !isNaN(d) ? d : null;
  }

  // returns { items, problems }: what was read, and in plain words what was not
  function read(input) {
    var items = [], problems = [], seen = {};
    function add(c) { var k = c.name + '|' + c.until.getTime() + '|' + (c.serial || ''); if (!seen[k]) { seen[k] = true; items.push(c); } }
    if (/-----BEGIN [A-Z ]*PRIVATE KEY-----/.test(input)) problems.push('There is a private key in this text. It was not read, and it should never leave its server.');
    var rest = input.replace(/-----BEGIN (TRUSTED |X509 )?CERTIFICATE-----([\s\S]*?)-----END (?:TRUSTED |X509 )?CERTIFICATE-----/g, function (all, kind, body) {
      try { add(certificate(bytes(body))); } catch (e) { problems.push('One certificate could not be read: ' + (e.message || 'it is damaged') + '.'); }
      return '\n';
    }).replace(/-----BEGIN ([A-Z0-9 ]+)-----[\s\S]*?(-----END \1-----|$)/g, '\n');
    var lines = rest.split(/\r?\n/), bad = 0;
    lines.forEach(function (line) {
      var l = line.trim();
      if (!l || l[0] === '#') return;
      var p = l.split(/\s*[,;\t]\s*/).map(function (x) { return x.replace(/^"|"$/g, ''); }), d = p.length > 1 && date(p[1]);
      if (d && p[0]) add({ name: p[0], others: [], issuer: p[2] || '', from: null, until: d, key: '', ca: false });
      else if (p.length > 1 && /\d{4}/.test(p[1]) && /^[\w*.-]+$/.test(p[0])) bad++;
    });
    if (bad) problems.push(bad + (bad === 1 ? ' line has' : ' lines have') + ' a date that could not be read. Write it as 2027-03-01.');
    return { items: items, problems: problems };
  }

  // days on the calendar, in UTC: today is 0, tomorrow 1
  function days(c, now) { return Math.floor(c.until / 86400000) - Math.floor(now / 86400000); }
  function state(c, now, urgent, soon) {
    var d = days(c, now);
    return c.until < now ? 'expired' : d < urgent ? 'urgent' : d < soon ? 'soon' : 'later';
  }
  function left(c, now) {
    var d = days(c, now);
    if (c.until < now) return d === 0 ? 'expired today' : d === -1 ? 'expired yesterday' : 'expired ' + -d + ' days ago';
    return d === 0 ? 'expires today' : d === 1 ? '1 day' : d + ' days';
  }

  function day(d) { return d.toISOString().slice(0, 10); }

  // a cell that begins like a formula is given a quote, so that a spreadsheet does not run it
  function csv(items, now, urgent, soon) {
    var rows = [['name', 'other names', 'issuer', 'key', 'expires', 'days left', 'state']].concat(items.map(function (c) {
      return [c.name, c.others.join(' '), c.issuer, c.key, day(c.until), days(c, now), state(c, now, urgent, soon)];
    }));
    return rows.map(function (r) {
      return r.map(function (v) {
        var t = String(v);
        if (typeof v === 'string' && /^[=+\-@\t\r]/.test(t)) t = "'" + t;
        return /[",\n\r]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t;
      }).join(',');
    }).join('\r\n') + '\r\n';
  }

  // one reminder for each certificate that is still valid, the given number of days before it ends and never in the past
  function calendar(items, now, before) {
    function esc(t) { return t.replace(/[\\;,]/g, '\\$&').replace(/\s+/g, ' '); }
    function fold(l) { var out = []; while (l.length > 70) { out.push(l.slice(0, 70)); l = ' ' + l.slice(70); } out.push(l); return out.join('\r\n'); }
    function plain(d) { return day(d).replace(/-/g, ''); }
    var out = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//SiteQ8//TLS Cert Expiry Radar//EN'];
    items.forEach(function (c, i) {
      if (c.until < now) return;
      var at = new Date(Math.max(c.until - before * 86400000, now));
      out.push('BEGIN:VEVENT', 'UID:' + plain(c.until) + '-' + (c.serial || i) + '-' + c.name.replace(/[^\w.-]/g, '_') + '@tls-cert-expiry-radar',
        'DTSTAMP:' + now.toISOString().replace(/[-:]|\.\d+/g, ''), 'DTSTART;VALUE=DATE:' + plain(at),
        'SUMMARY:' + esc('Renew the certificate of ' + c.name), 'DESCRIPTION:' + esc('It expires on ' + day(c.until) + (c.issuer ? '. Issuer: ' + c.issuer : '') + '.'), 'END:VEVENT');
    });
    out.push('END:VCALENDAR');
    return out.map(fold).join('\r\n') + '\r\n';
  }

  // Ballot SC-081v3 of the CA/Browser Forum: the longest life of a public certificate, by the day it is issued
  var STEPS = [{ from: null, life: 398 }, { from: '2026-03-15', life: 200 }, { from: '2027-03-15', life: 100 }, { from: '2029-03-15', life: 47 }];
  function renewals(count, life) { return Math.ceil(count * 365 / life); }

  var api = { read: read, certificate: certificate, days: days, state: state, left: left, csv: csv, calendar: calendar, renewals: renewals, STEPS: STEPS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Cert = api;
})(this);

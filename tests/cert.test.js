// The reader is held against certificates that OpenSSL makes for the test, and against what Node reads in them.
const test = require('node:test'), assert = require('node:assert/strict'), { execFileSync } = require('node:child_process'), { X509Certificate } = require('node:crypto');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), Cert = require('../docs/cert.js');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'radar-'));
test.after(() => fs.rmSync(dir, { recursive: true, force: true }));
function make(n, alg, days, more = []) {
  const f = path.join(dir, n + '.pem');
  execFileSync('openssl', ['req', '-x509', '-nodes', ...alg, '-keyout', f + '.key', '-out', f, '-days', String(days), '-subj', `/O=Example Bank/CN=${n}`, ...more], { stdio: 'ignore' });
  return fs.readFileSync(f, 'utf8');
}
const same = (c, pem) => { const x = new X509Certificate(pem); assert.equal(c.until.getTime(), new Date(x.validTo).getTime()); assert.equal(c.from.getTime(), new Date(x.validFrom).getTime()); assert.equal(c.serial.replace(/^0+/, ''), x.serialNumber.toLowerCase().replace(/^0+/, '')); };

for (const [n, alg, key] of [['rsa.example', ['-newkey', 'rsa:2048'], 'RSA 2048'], ['rsa3.example', ['-newkey', 'rsa:3072'], 'RSA 3072'], ['ec.example', ['-newkey', 'ec', '-pkeyopt', 'ec_paramgen_curve:prime256v1'], 'ECDSA P-256'],
  ['ec384.example', ['-newkey', 'ec', '-pkeyopt', 'ec_paramgen_curve:secp384r1'], 'ECDSA P-384'], ['ed.example', ['-newkey', 'ed25519'], 'Ed25519']]) {
  test(`reads an end date, a serial number and a key of ${key} as Node does`, () => {
    const pem = make(n, alg, 90), { items, problems } = Cert.read(pem);
    assert.equal(items.length, 1); assert.deepEqual(problems, []);
    assert.equal(items[0].name, n); assert.equal(items[0].issuer, 'Example Bank'); assert.equal(items[0].key, key); same(items[0], pem);
  });
}

test('takes the names it covers, and an end after 2050', () => {
  const pem = make('www.bank.example', ['-newkey', 'ed25519'], 12000, ['-addext', 'subjectAltName=DNS:www.bank.example,DNS:bank.example,IP:203.0.113.7']);
  const c = Cert.read(pem).items[0];
  assert.deepEqual([c.name, ...c.others], ['www.bank.example', 'bank.example', '203.0.113.7']); assert.ok(c.until.getUTCFullYear() >= 2059); same(c, pem);
});

test('finds certificates in the middle of other output, once each', () => {
  const a = make('a.example', ['-newkey', 'ed25519'], 30), b = make('b.example', ['-newkey', 'ed25519'], 60);
  const r = Cert.read(`CONNECTED(00000003)\ndepth=1 O = Example\n---\n 0 s:CN = a.example\n${a}\nServer certificate\n${a}${b}\nSSL-Session:\n    Protocol  : TLSv1.3\n`);
  assert.deepEqual(r.items.map((c) => c.name), ['a.example', 'b.example']); assert.deepEqual(r.problems, []);
});

test('says so when a private key was pasted, and does not read it', () => {
  const pem = make('k.example', ['-newkey', 'ed25519'], 30), r = Cert.read(fs.readFileSync(path.join(dir, 'k.example.pem.key'), 'utf8') + pem);
  assert.equal(r.items.length, 1); assert.match(r.problems.join(' '), /private key/);
});

test('a damaged certificate is reported and the rest is read', () => {
  const pem = make('ok.example', ['-newkey', 'ed25519'], 30), r = Cert.read('-----BEGIN CERTIFICATE-----\nMIIBszCCAVmg\n-----END CERTIFICATE-----\n' + pem);
  assert.equal(r.items.length, 1); assert.equal(r.problems.length, 1);
});

test('reads a list of names and dates', () => {
  const r = Cert.read('# a comment\nName, Expires, Issuer\nwww.bank.example, 2027-03-01, Example CA\n"vpn.bank.example"\t2027-04-02\ndb.example; Mar  1 12:00:00 2027 GMT\nbad.example, 01/03/2027\n');
  assert.deepEqual(r.items.map((c) => [c.name, c.until.toISOString().slice(0, 16), c.issuer]), [['www.bank.example', '2027-03-01T23:59', 'Example CA'], ['vpn.bank.example', '2027-04-02T23:59', ''], ['db.example', '2027-03-01T12:00', '']]);
  assert.match(r.problems.join(), /1 line has a date/);
});

test('counts days by the calendar and names the state', () => {
  const now = new Date('2027-01-01T08:00:00Z'), c = (d) => ({ until: new Date(d) });
  const rows = [['2026-12-29T23:59:59Z', -3, 'expired', 'expired 3 days ago'], ['2026-12-31T23:59:59Z', -1, 'expired', 'expired yesterday'], ['2027-01-01T06:00:00Z', 0, 'expired', 'expired today'],
    ['2027-01-01T23:59:59Z', 0, 'urgent', 'expires today'], ['2027-01-02T01:00:00Z', 1, 'urgent', '1 day'], ['2027-01-30T23:59:59Z', 29, 'urgent', '29 days'], ['2027-01-31T00:00:00Z', 30, 'soon', '30 days'],
    ['2027-03-01T23:59:59Z', 59, 'soon', '59 days'], ['2027-03-02T00:00:00Z', 60, 'later', '60 days']];
  for (const [d, n, state, words] of rows) assert.deepEqual([Cert.days(c(d), now), Cert.state(c(d), now, 30, 60), Cert.left(c(d), now)], [n, state, words], d);
});

test('writes a CSV that a spreadsheet opens and does not run', () => {
  const now = new Date('2027-01-01T08:00:00Z');
  const csv = Cert.csv([{ name: '=cmd()', others: ['a.example', 'b.example'], issuer: 'Example, Inc', key: 'RSA 2048', until: new Date('2027-01-11T00:00:00Z') }], now, 30, 60);
  assert.equal(csv, 'name,other names,issuer,key,expires,days left,state\r\n\'=cmd(),a.example b.example,"Example, Inc",RSA 2048,2027-01-11,10,urgent\r\n');
});

test('writes one reminder for each valid certificate and none in the past', () => {
  const now = new Date('2027-01-01T08:00:00Z'), c = (name, d) => ({ name, others: [], issuer: 'Example, Inc', until: new Date(d) });
  const ics = Cert.calendar([c('old.example', '2026-12-01T00:00:00Z'), c('near.example', '2027-01-10T00:00:00Z'), c('a-very-long-name-that-goes-on-and-on-past-the-line.bank.example', '2027-06-30T00:00:00Z')], now, 30);
  assert.equal(ics.match(/BEGIN:VEVENT/g).length, 2); assert.doesNotMatch(ics, /old\.example/);
  assert.deepEqual(ics.match(/DTSTART;VALUE=DATE:\d+/g), ['DTSTART;VALUE=DATE:20270101', 'DTSTART;VALUE=DATE:20270531']);
  assert.match(ics, /Issuer: Example\\, Inc/); assert.ok(ics.split('\r\n').every((l) => l.length <= 75));
});

test('renewals a year for five hundred certificates at each step of the ballot', () => {
  assert.deepEqual(Cert.STEPS.map((s) => Cert.renewals(500, s.life)), [459, 913, 1825, 3883]);
});

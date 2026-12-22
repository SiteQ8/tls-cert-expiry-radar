# Contributing

The page is three files in `docs`, with no build and no dependencies:

| File | What it holds |
| --- | --- |
| `cert.js` | Reads certificates and lists, counts days, writes the CSV and calendar files. Runs in the browser and in Node.js |
| `radar.js` | The box, the radar, the list and the sum of renewals |
| `index.html` | The page and its style |

1. Put anything that reads or counts in `cert.js`, with a test in `tests/cert.test.js`.
2. Run `node --test`. It needs Node.js 20 or newer and OpenSSL.
3. Open `docs/index.html` and look at it on a desk and on a phone.

Use `.example` names in samples and tests, never the certificate of a real organisation.
Add no outside scripts and no requests: people paste the inventory of their company here.

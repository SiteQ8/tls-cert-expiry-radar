# <img src="docs/about/mark.svg" width="36" height="36" alt="" align="center"> TLS Cert Expiry Radar

<!-- film -->
![Ten seconds of TLS Cert Expiry Radar: eight certificates are pasted, then the three that end within a month](docs/about/flow.gif)

Which of your certificates expires first, and how long it has.

**[Open it](https://siteq8.github.io/tls-cert-expiry-radar/)** | [How it works](https://siteq8.github.io/tls-cert-expiry-radar/about/) | [بالعربية](#بالعربية)
<!-- /film -->

It puts each certificate on a radar by the days it has left, and in a list in the order
they expire. The reading is done in your browser and nothing is sent anywhere. To grade how
the TLS of one server is set, use [TLSGuard](https://github.com/SiteQ8/TLSGuard) instead.

## What it reads

| Given to it | How |
| --- | --- |
| Certificates in PEM | Paste one or many. Text around them, such as the output of `openssl s_client`, is passed over |
| Certificate files | `Open files` takes `.pem`, `.crt`, `.cer`, `.der`, `.txt` and `.csv`, several at a time |
| A list | One line for each: `www.bank.example, 2027-03-01, Example CA`. The issuer may be left out |

From a certificate it takes the names it covers, the issuer, the kind and size of its
key and the day it ends. A private key pasted by mistake is not read, and the page says
that it is there.

## What it gives back

- The radar: the centre is today, and the rings stand at 30, 60, 90, 180 and 398 days.
- The list, which can be searched or narrowed to what is expired, urgent or soon. You
  set how many days count as urgent and as soon.
- A CSV file of what the list shows.
- A calendar file with one reminder for each valid certificate, 30 days before it ends or
  as many days as you set.
- The number of renewals a year for the certificates you hold, at each step of Ballot
  SC-081v3 of the CA/Browser Forum, which brings the longest life of a public certificate
  from 398 days to 47 by 15 March 2029.

## Taking the certificates from your own servers

Run these only on servers you own or have written permission to test.

```bash
# a running server
openssl s_client -connect www.bank.example:443 -servername www.bank.example </dev/null | openssl x509

# a P12 or PFX file
openssl pkcs12 -in store.p12 -nokeys

# a Java key store
keytool -list -rfc -keystore store.jks

# every TLS secret of a Kubernetes cluster
kubectl get secrets -A --field-selector type=kubernetes.io/tls \
  -o jsonpath='{range .items[*]}{.data.tls\.crt}{"\n"}{end}' |
  while read -r c; do echo "$c" | base64 -d; done
```

```powershell
# the certificates of a Windows server, as a list
Get-ChildItem Cert:\LocalMachine\My | ForEach-Object { '{0}, {1:yyyy-MM-dd}' -f $_.GetNameInfo('SimpleName', $false), $_.NotAfter }
```

## Run it on your own machine

There is nothing to install and nothing to build. Open `docs/index.html` in a browser, or
put the `docs` folder on any web server inside your network.

The reader is tested against certificates that OpenSSL makes and against what Node.js
reads in them:

```bash
node --test
```

## Limits

- It connects to no server and finds no certificate by itself. What you do not give it,
  it does not know about.
- It watches nothing while it is closed and sends no alerts. The calendar file is the
  reminder.
- It reads dates and names. It does not check the chain, the signature or whether a
  certificate was revoked.
- Nothing is kept: the box is empty of your certificates after a reload.

<!-- about -->
## In my textbook

<a href="https://cyberingulf.3li.info/"><img src="docs/about/books-en.webp" width="280" align="right" alt="The two books standing side by side, the English textbook in front and the Arabic reference behind it"></a>

Exercise 7.3 of my textbook, [Cybersecurity in the Gulf](https://cyberingulf.3li.info/), asks how many renewals an organisation with 500 certificates faces at each step of Ballot SC-081v3. The last table of the tool holds the answer.

TLS Cert Expiry Radar is the work of [Ali AlEnezi](https://3li.info), a senior security architect in Kuwait. [My other tools](https://github.3li.info/)

<br clear="both">

<div dir="rtl">

## بالعربية

<!-- film-ar -->
أي شهاداتك تنتهي أولا وكم بقي لها.

**[افتحها](https://siteq8.github.io/tls-cert-expiry-radar/)** | [شرحها](https://siteq8.github.io/tls-cert-expiry-radar/about/ar/)
<!-- /film-ar -->

<a href="https://gulfcyber.3li.info/"><img src="docs/about/books-ar.webp" width="280" align="left" alt="الكتابان واقفان جنبا إلى جنب، المرجع العربي في الأمام والكتاب الإنجليزي خلفه"></a>

في فصل التشفير من كتابي [«المرجع الخليجي الشامل في الأمن السيبراني»](https://gulfcyber.3li.info/) أن شهادة تنتهي في نظام حرج ولا ينتبه إليها أحد توقف الخدمة فجأة، وأن كل مؤسسة تحتاج إلى جرد شهاداتها ومواعيدها، وهذا الجرد هو ما تخرج به من الأداة.

&rlm;TLS Cert Expiry Radar من عمل [علي العنزي](https://3li.info)، وهو مهندس وقيادي في أمن المعلومات في الكويت، و[هذه بقية أدواتي](https://github.3li.info/ar/).

<br clear="both">

</div>
<!-- /about -->

## Licence

MIT, see [LICENSE.md](LICENSE.md).

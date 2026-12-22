<!-- logo -->
<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/about/logo-dark.svg">
    <img src="docs/about/logo.svg" height="84" alt="TLS Cert Expiry Radar">
  </picture>
</p>
<!-- /logo -->

# TLS Cert Expiry Radar

TLS Cert Expiry Radar shows which certificate expires next. Paste certificates, or a list
of names and dates, and the page puts each one on a radar by the days it has left, and in
a list in the order they expire. It reads them in the browser and sends nothing anywhere.

**Open it with a sample inside: https://siteq8.github.io/tls-cert-expiry-radar/**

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

- The radar: the centre is today, and the rings stand at 30, 60, 90, 180 and 398 days
- The list, which can be searched or narrowed to what is expired, urgent or soon. You
  set how many days count as urgent and as soon
- A CSV file of what the list shows
- A calendar file with one reminder for each valid certificate, 30 days before it ends or
  as many days as you set
- The number of renewals a year for the certificates you hold, at each step of Ballot
  SC-081v3 of the CA/Browser Forum, which brings the longest life of a public certificate
  from 398 days to 47 by 15 March 2029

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
  it does not know about
- It watches nothing while it is closed and sends no alerts. The calendar file is the
  reminder
- It reads dates and names. It does not check the chain, the signature or whether a
  certificate was revoked
- Nothing is kept: the box is empty of your certificates after a reload

<!-- about -->
## The author and the book

<a href="https://cyberingulf.3li.info/"><img src="docs/about/books-en.webp" width="360" align="right" alt="The two books standing side by side, the English textbook in front and the Arabic reference behind it"></a>

TLS Cert Expiry Radar is by [Ali AlEnezi](https://3li.info), a senior security architect in Kuwait who leads security architecture at one of the largest financial institutions in the country and chairs cybersecurity risk committees in the financial sector in Kuwait and the Arabian Gulf.

Its information is used to update his textbook, [Cybersecurity in the Gulf](https://cyberingulf.3li.info/). When the CA/Browser Forum moves a date or a length, the table on the page is corrected first and the figures in the chapter on cryptography follow. It adds:

- What the cut from 398 days to 47 means for the 500 certificates of Exercise 7.3: from 459 renewals a year to 3,883 (chapter 7, Cryptography and Trust Infrastructure)
- The commands that collect certificates from a running server, a key store, a Kubernetes cluster and a Windows server, to start an inventory from (chapter 8, Network and Cloud Security, Residency and Sovereignty)
- A cause of outage whose date is known in advance, the certificate that runs out, and a calendar file that gives a month of notice (chapter 23, Cyber Resilience and National Strategy)

The [About page](https://siteq8.github.io/tls-cert-expiry-radar/about/) shows where each of these lands in the book.

<br clear="both">

<div dir="rtl">

## عن الأداة والكتاب

<a href="https://gulfcyber.3li.info/"><img src="docs/about/books-ar.webp" width="360" align="left" alt="الكتابان واقفان جنبا إلى جنب، المرجع العربي في الأمام والكتاب الإنجليزي خلفه"></a>

&rlm;TLS Cert Expiry Radar صفحة لمن يدير شهادات TLS، تلصق فيها الشهادات أو قائمة بأسمائها وتواريخها، فترى أيها ينتهي أولا وكم يوما بقي لكل واحدة.

أعدها [علي العنزي](https://3li.info)، وهو مهندس وقيادي في أمن المعلومات يقود هندسة الأمن في إحدى كبرى المؤسسات المالية في الكويت، ويرأس لجانا لمخاطر الأمن السيبراني في القطاع المالي في الكويت والخليج العربي.

تستخدم معلومات الأداة في تحديث كتابه [«المرجع الخليجي الشامل في الأمن السيبراني»](https://gulfcyber.3li.info/).

إذا غير منتدى CA/Browser موعدا أو مدة صحح الجدول في الصفحة أولا، ثم صححت بعده الأرقام في فصل التشفير.

- تقصير عمر الشهادات العامة من 398 يوما إلى 47، وما يعنيه لجهة عندها 500 شهادة: من 459 تجديدا في السنة إلى 3883 (الفصل 5، التشفير)
- أوامر تجمع الشهادات من خادم يعمل ومن مخزن مفاتيح ومن عنقود Kubernetes ومن خادم Windows، ليبدأ منها الجرد (الفصل 10، أمن الحوسبة السحابية)
- سبب للانقطاع معروف التاريخ قبل وقوعه، وهو الشهادة التي تنتهي، مع ملف تقويم يذكر بها قبل شهر (الفصل 16، استمرارية الأعمال والتعافي من الكوارث)

في [صفحة عن الأداة](https://siteq8.github.io/tls-cert-expiry-radar/about/ar/) موضع كل إضافة من فصول الكتاب.

<br clear="both">

</div>
<!-- /about -->

## Licence

MIT, see [LICENSE.md](LICENSE.md).

# Security

## Reporting a fault

Write to Site@hotmail.com and say what you gave the page and what it did. Leave out
private keys and any certificate you would not publish.

What matters most here is a certificate or a list that makes the page run code, send
something out or show a wrong date.

## What the page does with your certificates

- It reads them in the browser. It makes no request once it is loaded, and it puts none
  of them in the browser's storage
- Names taken from certificates are written to the page as text, never as HTML
- In the CSV file a cell that begins like a formula is given a quote first, so that a
  spreadsheet does not run it
- A private key in the box is not read, but it is still in your clipboard. If you pasted
  one by mistake into anything else, replace it

# TLS test fixture

**Test fixture only.** These files exist for the automated tests and must never be configured on the StarControl server or any other real server. The private keys are deliberately public — they are committed to this repository for the tests and protect nothing.

## Files

- `cert.pem` — self-signed X.509 v3 certificate, ECDSA P-256, `CN=StarControl Test`, `basicConstraints=critical,CA:TRUE`, `keyUsage=critical,digitalSignature,keyEncipherment,keyCertSign`, `extendedKeyUsage=serverAuth`, subject alternative names `DNS:localhost, DNS:deck.test, IP:127.0.0.1, IP:::1`.
- `key.pem` — its unencrypted PKCS#8 private key.
- `other-key.pem` — the private key of a second, discarded self-signed pair, used only for the mismatched-pair test. The matching certificate was never committed.

## Expiry

Generated with `-days 36500` (about 100 years). The certificate is valid from `Dec 30 17:32:30 2026 GMT` until `Dec  6 17:32:30 2126 GMT` (`notBefore=Dec 30 17:32:30 2026 GMT`, `notAfter=Dec  6 17:32:30 2126 GMT`).

## Who uses it

- `src/Infrastructure/Deck/NodeWebServer/TlsCredentials.test.ts` reads `cert.pem`, `key.pem` and `other-key.pem`.
- The HTTPS server integration tests and the Playwright HTTPS spec in later tasks use `cert.pem` and `key.pem`, with `deck.test` as the non-loopback host name (covered by the SAN list).

## Generation

Generated once with OpenSSL 3.2.1 on Windows (`C:\Program Files\Git\usr\bin\openssl.exe`), in PowerShell at the repository root, in `test/fixtures/tls/`:

```powershell
$openssl = 'C:\Program Files\Git\usr\bin\openssl.exe'
New-Item -ItemType Directory -Force test/fixtures/tls | Out-Null
Push-Location test/fixtures/tls
& $openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:prime256v1 -nodes -keyout key.pem -out cert.pem -days 36500 -subj "/CN=StarControl Test" -addext "basicConstraints=critical,CA:TRUE" -addext "keyUsage=critical,digitalSignature,keyEncipherment,keyCertSign" -addext "extendedKeyUsage=serverAuth" -addext "subjectAltName=DNS:localhost,DNS:deck.test,IP:127.0.0.1,IP:::1"
Pop-Location
```

`other-key.pem` comes from an unrelated pair generated in a scratch directory outside the repository, so its certificate never lands in the tree:

```powershell
$scratch = Join-Path $env:TEMP ("starcontrol-other-pair-" + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $scratch | Out-Null
& $openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:prime256v1 -nodes -keyout "$scratch/other-key.pem" -out "$scratch/other-cert.pem" -days 1 -subj "/CN=StarControl Other"
Copy-Item "$scratch/other-key.pem" test/fixtures/tls/other-key.pem
Remove-Item -Recurse -Force $scratch
```

The PEM files are committed exactly as OpenSSL wrote them; never edit or re-save them by hand (line endings or whitespace changes would change the fixture). `.gitattributes` marks `test/fixtures/tls/*.pem -text` so the bytes stay unchanged.

## Verification

```powershell
& 'C:\Program Files\Git\usr\bin\openssl.exe' x509 -in test/fixtures/tls/cert.pem -noout -subject -dates -ext basicConstraints,keyUsage,extendedKeyUsage,subjectAltName
```

Expected output:

```text
subject=CN=StarControl Test
notBefore=Dec 30 17:32:30 2026 GMT
notAfter=Dec  6 17:32:30 2126 GMT
X509v3 Basic Constraints: critical
    CA:TRUE
X509v3 Key Usage: critical
    Digital Signature, Key Encipherment, Certificate Sign
X509v3 Extended Key Usage: 
    TLS Web Server Authentication
X509v3 Subject Alternative Name: 
    DNS:localhost, DNS:deck.test, IP Address:127.0.0.1, IP Address:0:0:0:0:0:0:0:1
```

Each key can be checked with:

```powershell
& 'C:\Program Files\Git\usr\bin\openssl.exe' pkey -in test/fixtures/tls/key.pem -noout -check
& 'C:\Program Files\Git\usr\bin\openssl.exe' pkey -in test/fixtures/tls/other-key.pem -noout -check
```

Both print `Key is valid`.

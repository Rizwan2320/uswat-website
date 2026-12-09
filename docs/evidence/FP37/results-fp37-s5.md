# FP-37 slice 5 results: threat model and ASVS 5.0 Level 1 and 2 (2026-12-09)

## Result in one paragraph
Nothing in this slice lets one person reach another's records (slices 1 to 3 stand), but the check against the official ASVS 5.0.0 text found gaps that earlier slices did not look for. Of 253 Level 1 and 2 requirements: 78 pass, 35 look right from reading only (CODE READ), 35 are partial, 13 fail (9 separate gaps), 17 were not run (mostly hosting), 75 do not apply. The two that matter most are outside my lane: Next.js 16.3.3 is behind fixes for 3 critical and 2 high advisories, and no Content-Security-Policy is sent. Both are in the hand-off for the lead below. The credential gaps (no change-password, no breached-password check, recovery codes stored with a fast hash) are mine and need your decision.

Files: `threat-model.md` (STRIDE), `asvs-5.0-l2-portal.md` and `.json` (every row), `results/headers-run1.json`, `results/audit-run1.json`, `scripts/headers.mjs`.

## 5a What the portal sends: `scripts/headers.mjs`, `results/headers-run1.json`
Production build, scratch database. Fifteen answers measured (six pages, nine error answers: `get-session` signed in and out, an unknown auth endpoint, bad JSON to sign-in, a missing article, a non-UUID article, an unknown page, a bad server-action id, a NUL in the query).

| Header or check | Result |
| --- | --- |
| `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` | 15 of 15 (also on the proxy's 400 and the plain-text 404) |
| `Cache-Control` | `no-store` or `no-cache, no-store` on 14 of 15; bad JSON to the auth API has none (the answer holds no data) |
| `Content-Security-Policy` | 0 of 15 |
| `Strict-Transport-Security` | 0 of 15 on http://localhost (the live host was not read) |
| `X-Powered-By` | 0 of 15 (`poweredByHeader: false`) |
| `Access-Control-Allow-Origin` | 0 of 15 |
| Stack, SQL, file path, secret in any error body | 0 leak matches in 9 error answers |
| Signed-in `get-session` body | includes the raw session token, stored address and browser (owner's own; the cookie is signed so the bare token is refused) |

## 5b ASVS 5.0.0, 253 requirements
| Mark | Rows |
| --- | --- |
| PASS (exercised) | 78 |
| CODE READ (looks right, not exercised) | 35 |
| PARTIAL | 35 |
| FAIL | 13 |
| NOT RUN | 17 |
| N/A | 75 |

N/A is large because V10 (OAuth, 29 rows) and V17 (WebRTC, 7) do not apply at all, with GraphQL, WebSocket, SAML, XML, LDAP and similar in V1, V4, V6 and V9. Each row has its mark, how it was shown, and a note in `asvs-5.0-l2-portal.md`.

The 13 FAIL rows are 9 gaps:
1. No Content-Security-Policy, so no `frame-ancestors` (3.4.3, 3.4.6). Lead.
2. No change-password (6.2.2, 6.2.3). Mine, a feature.
3. No common or breached password check (6.2.4, 6.2.12). Mine, a feature.
4. No context-word list (6.1.2, 6.2.11). Mine, a feature.
5. Recovery codes: 50 bits stored as salted SHA-256 (6.5.2). Mine, small.
6. No dependency remediation policy or audit step in CI (15.1.1). Lead.
7. Next.js 16.3.3 behind critical and high fixes (15.2.1). Lead.
8. Refused requests are not logged (16.3.2). Mine, small.
9. Security events share the data's database (16.4.3). Lead.

## 5c Dependency audit (not planned; found while marking V15)
`pnpm audit --prod` on 2026-12-08, saved trimmed in `results/audit-run1.json` (registry data, treated as data): 32 advisories, 4 critical, 9 high, 13 moderate, 6 low. For `next` 16.3.3, which `apps/web/package.json` pins and only one copy is installed:

| Severity | Advisory | Fixed from |
| --- | --- | --- |
| critical | unauthenticated remote code execution in the image optimizer when SVG files are used (GHSA-2464-fhr4-w9xw) | 16.4.1 |
| critical | unauthenticated remote code execution in `use cache` functions returning typed arrays (GHSA-673q-mjm6-r5xr) | 16.4.1 |
| critical | remote code execution in `next/og` `ImageResponse` (GHSA-vcvr-r3jv-pc5j) | 16.3.6 |
| high | denial of service in the App Router using server actions (GHSA-p3m5-59mp-jv5r) | 16.4.1 |
| high | server-side request forgery in image optimization (GHSA-cjq9-62q9-8jv4) | 16.3.8 |

What I checked: source search finds no `use cache`, `cacheComponents`, `next/og` or `ImageResponse`; `next/image` is used (portal header, public components) and server actions are used by all 39 portal actions. What I did not check: whether the image optimizer on this deployment accepts SVG, whether each advisory applies to the configuration, or the advisory text (the audit gave no overview). Also reported: `cross-spawn` (via `cross-env`, Windows only), `dompurify`, `happy-dom`, `sharp`, `ws` and `esbuild`, all through Payload or dev tooling. I did not change `package.json` (lead's file) and did not upgrade anything.

## Hand-off for the lead (not applied; I may not edit `next.config.ts`, `proxy.ts` or `package.json`)
1. **Next.js** to 16.4.1 or later, then run the unit, e2e and the FP-37 scripts. Add `pnpm audit --prod --audit-level=high` to CI and write the time frames (ASVS 15.1.1).
2. **Headers**, scoped to `/portal/:path*` and `/portal-api/:path*` so the public site is untouched. Untested:
   - `Content-Security-Policy: frame-ancestors 'self'; base-uri 'self'; form-action 'self'; object-src 'none'`. These four directives need no script handling. A full `script-src` with nonces needs its own trial with Next's inline scripts and was not tried.
   - `Strict-Transport-Security: max-age=31536000` on the portal host if the platform does not already send it (check live first); `includeSubDomains` is a decision for the lead.
3. **Log drain** to a separate store for the platform log (16.4.3), if the university wants it.

## Observations (in my lane, none a data leak)
1. The sign-up password field uses `autoComplete="current-password"`; `new-password` helps password managers (6.2.7). Small.
2. `get-session` returns the session token in its body. The cookie value is `token.signature`; the bare token was refused (S3), so it is not enough alone. Could be trimmed in a wrapper.
3. Bad JSON to the auth API has no `Cache-Control`.
4. Two parallel uses of one recovery code were not tried (2.3.4).
5. The two live accounts with passwords of 11 and 12 characters are below the portal's own sign-up rule of 15 (owner's choice).

## Crypto inventory (11.1.2, one time)
Password hashing: scrypt `salt:hash` (Better Auth). Recovery codes: salted SHA-256, constant-time compare. Invitation tokens: 32 random bytes, SHA-256 stored. Session token: opaque, library generated, cookie signed (HMAC). Bridge: HMAC-SHA256 over timestamp and body, shared key. Passkeys: WebAuthn (SimpleWebAuthn), user verification required. Authenticator codes: TOTP, 6 digits, 30 s, HMAC-SHA1 per the standard; replay refused. Transport: TLS by the host (not measured). Randomness: `randomBytes`, `randomUUID`; no `Math.random` in identity or portal code.

## Follow-up (2026-12-09): ASVS 6.5.2 fixed
Owner said "go ahead" and I took the small credential fix first. New recovery codes are stored with scrypt (N 16384, r 8, p 1, per-code salt, written `scrypt1:<hex>`); codes issued before are still accepted until the person regenerates. The check is async. Measured: one check 33 ms, ten together 161 ms, wrong and right code within 1 ms (`docs/predictions.md` FP37-6a). 696 unit and 313 identity integration tests pass. Rows 6.5.2 and 11.2.2 are now PASS: totals PASS 80, CODE READ 35, PARTIAL 34, FAIL 12, NOT RUN 17, N/A 75. Eight gaps remain, in the table above. Live accounts keep old-form codes until they regenerate; nothing was changed on live.

## What this does not show (not run)
- The live site's headers, TLS settings, HSTS, `.git` and TRACE answers, address headers behind the real proxy (the sandbox cannot reach the host).
- Whether the Next.js advisories are reachable in this deployment.
- Secret scan of git history; the platform log; `__proto__` input; a 64-character password; the back button after sign-out; parallel recovery-code use; real email.
- Rows marked CODE READ: they rest on reading and should not be counted as passes.

## Corrections to what I expected (kept so the next table is better)
See `docs/predictions.md` row FP37-5. In short: `X-Powered-By` was absent (I had said 55% present, and wrote that line after reading the config); fails were 13 rows (9 gaps) against 2 to 8 expected; four fails touch credentials, which I had put at 25%; N/A was 75 against 40 to 50.

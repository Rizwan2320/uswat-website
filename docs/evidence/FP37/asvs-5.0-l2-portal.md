# ASVS 5.0.0 Level 1 and 2 against the faculty portal (FP-37 slice 5, 2026-12-09)

Source: OWASP ASVS tag `v5.0.0` (commit `c0930bf`), requirement text taken from the official repository; 253 of its 345 requirements are Level 1 or 2 (70 at Level 1, 183 at Level 2). Scope: the portal as built in this repo (`modules/identity`, `modules/portal`, `app/(portal)`), measured on a production build with scratch databases. Data is Sample. The live host was not reachable from this machine, so host-level rows are NOT RUN, not guessed.

Marks: **PASS** a run, unit test or measurement exercised it. **CODE READ** the code looks right, nothing exercised it (kept apart so it is not mistaken for a pass). **PARTIAL** met in part. **FAIL** not met. **NOT RUN** not tested, and why. **N/A** the portal has no such feature.

Evidence keys: S1 to S4 = `results-fp37-s1.md` to `results-fp37-s4.md`; H = `results/headers-run1.json`; A = `results/audit-run1.json`; FP38 = the live-account work of 2026-12-07/08 (`docs/STATUS.md`).

## Totals

| Mark | Rows |
| --- | --- |
| PASS | 80 |
| CODE READ | 35 |
| PARTIAL | 34 |
| FAIL | 12 |
| NOT RUN | 17 |
| N/A | 75 |
| Total | 253 |

## The 13 FAIL rows (9 separate gaps)

| Gap | Rows | Whose lane | Proposal |
| --- | --- | --- | --- |
| No Content-Security-Policy, so no `frame-ancestors` | 3.4.3, 3.4.6 | Lead (`next.config.ts`, proxy) | Ready patch in `results-fp37-s5.md`; not applied |
| No change-password page | 6.2.2, 6.2.3 | Mine, but a feature: needs owner decision (three-in two-out) | Ask owner; see slice 5 results |
| No common or breached password check | 6.2.4, 6.2.12 | Mine, a feature (list or service) | Ask owner |
| No context-word list | 6.1.2, 6.2.11 | Mine, a feature | Ask owner |
| ~~Recovery codes stored as salted SHA-256 (50 bits)~~ fixed | 6.5.2 | Mine, small | Done 2026-12-09: scrypt for new codes, old hash still accepted (FP37-6a) |
| No dependency remediation policy or audit step in CI | 15.1.1 | Lead (CI, governance) | Add `pnpm audit` to CI; written time frames |
| Next.js 16.3.3 behind critical and high fixes | 15.2.1 | Lead (`package.json`) | Move to 16.4.1 or later and run the suites |
| Refused requests are not logged | 16.3.2 | Mine, small | Log a refusal count by kind (no victim data) |
| Security events in the same database | 16.4.3 | Lead (log drain) | Vercel log drain or a separate store |


## V1 Encoding and sanitization

| Id | L | Requirement (start) | Mark | How shown | Note |
| --- | --- | --- | --- | --- | --- |
| 1.1.1 | 2 | Verify that input is decoded or unescaped into a canonical form only once, it is only decoded when encoded dat… | CODE READ | code read | The framework decodes the request once; slice 2 sent hostile text, but no test sends double-encoded input. |
| 1.1.2 | 2 | Verify that the application performs output encoding and escaping either as a final step before being used by … | PASS | S2 group C | Markup typed into 10 fields is shown as text on nine pages: 0 dialogs, scripts, frames, handlers. |
| 1.2.1 | 1 | Verify that output encoding for an HTTP response, HTML document, or XML document is relevant for the context r… | PASS | S2 group C | Markup typed into 10 fields is shown as text on nine pages: 0 dialogs, scripts, frames, handlers. |
| 1.2.2 | 1 | Verify that when dynamically building URLs, untrusted data is encoded according to its context (e.g., URL enco… | CODE READ | S2 group B, code read | Links with unsafe schemes are refused (S2 B). Encoding of values placed into URLs was read, not tested. |
| 1.2.3 | 1 | Verify that output encoding or escaping is used when dynamically building JavaScript content (including JSON),… | PASS | S2 group C, code search | No `dangerouslySetInnerHTML` in portal code; S2 C found no script from typed text. |
| 1.2.4 | 1 | Verify that data selection or database queries (e.g., SQL, HQL, NoSQL, Cypher) use parameterized queries, ORMs… | CODE READ | S1, S2, code read | Queries use `$1` parameters; the places that put text into SQL (`purge.ts`, registrar delete, activation fragments) use fixed table names and constants. 179 hostile action calls and 12 hostile works changed no table. |
| 1.2.5 | 1 | Verify that the application protects against OS command injection and that operating system calls use paramete… | PASS | code search | No `child_process`, `exec` or `spawn` in `modules` or `app`. |
| 1.2.6 | 2 | Verify that the application protects against LDAP injection vulnerabilities, or that specific security control… | N/A | n/a | No LDAP, XPath, LaTeX, template language, JNDI, memcache, format-string use or XML parsing in the portal. |
| 1.2.7 | 2 | Verify that the application is protected against XPath injection attacks by using query parameterization or pr… | N/A | n/a | No LDAP, XPath, LaTeX, template language, JNDI, memcache, format-string use or XML parsing in the portal. |
| 1.2.8 | 2 | Verify that LaTeX processors are configured securely (such as not using the "--shell-escape" flag) and an allo… | N/A | n/a | No LDAP, XPath, LaTeX, template language, JNDI, memcache, format-string use or XML parsing in the portal. |
| 1.2.9 | 2 | Verify that the application escapes special characters in regular expressions (typically using a backslash) to… | CODE READ | code read | The only `new RegExp` builds from constants (`clientAddress.ts`). |
| 1.3.1 | 1 | Verify that all untrusted HTML input from WYSIWYG editors or similar is sanitized using a well-known and secur… | N/A | n/a, S2 group C | There is no WYSIWYG editor: article text is a small markup parsed by `markup.ts` and drawn as React blocks. The equivalent check (markup as text) is S2 C. |
| 1.3.2 | 1 | Verify that the application avoids the use of eval() or other dynamic code execution features such as Spring E… | PASS | code search | No `eval` or `new Function` in portal, identity or app code. |
| 1.3.3 | 2 | Verify that data being passed to a potentially dangerous context is sanitized beforehand to enforce safety mea… | PASS | S2 groups B and C |  |
| 1.3.4 | 2 | Verify that user-supplied Scalable Vector Graphics (SVG) scriptable content is validated or sanitized to conta… | N/A | n/a | No SVG upload. The only files are BibTeX, RIS and CSV text, parsed in the browser. |
| 1.3.5 | 2 | Verify that the application sanitizes or disables user-supplied scriptable or expression template language con… | N/A | n/a | No LDAP, XPath, LaTeX, template language, JNDI, memcache, format-string use or XML parsing in the portal. |
| 1.3.6 | 2 | Verify that the application protects against Server-side Request Forgery (SSRF) attacks, by validating untrust… | PASS | unit test, code read | Outbound lookups: https only, host allow-list (`api.crossref.org`, `api.openalex.org`), no port or credentials, `redirect: error`, timeout, size cap (`publications/http.ts`, unit tests). Not exercised against real servers (no internet here). |
| 1.3.7 | 2 | Verify that the application protects against template injection attacks by not allowing templates to be built … | N/A | n/a | No LDAP, XPath, LaTeX, template language, JNDI, memcache, format-string use or XML parsing in the portal. |
| 1.3.8 | 2 | Verify that the application appropriately sanitizes untrusted input before use in Java Naming and Directory In… | N/A | n/a | No LDAP, XPath, LaTeX, template language, JNDI, memcache, format-string use or XML parsing in the portal. |
| 1.3.9 | 2 | Verify that the application sanitizes content before it is sent to memcache to prevent injection attacks.… | N/A | n/a | No LDAP, XPath, LaTeX, template language, JNDI, memcache, format-string use or XML parsing in the portal. |
| 1.3.10 | 2 | Verify that format strings which might resolve in an unexpected or malicious way when used are sanitized befor… | N/A | n/a | No LDAP, XPath, LaTeX, template language, JNDI, memcache, format-string use or XML parsing in the portal. |
| 1.3.11 | 2 | Verify that the application sanitizes user input before passing to mail systems to protect against SMTP or IMA… | CODE READ | code read | Mail goes through the Resend API, not SMTP; the sender address pattern refuses CR and LF. The mailer is off on live. |
| 1.4.1 | 2 | Verify that the application uses memory-safe string, safer memory copy and pointer arithmetic to detect or pre… | N/A | n/a | Managed language, no manual memory. |
| 1.4.2 | 2 | Verify that sign, range, and input validation techniques are used to prevent integer overflows.… | PASS | S2 group D | Ranges are enforced on the server (99,999-day grant refused, text limits). |
| 1.4.3 | 2 | Verify that dynamically allocated memory and resources are released, and that references or pointers to freed … | N/A | n/a | Managed language, no manual memory. |
| 1.5.1 | 1 | Verify that the application configures XML parsers to use a restrictive configuration and that unsafe features… | N/A | n/a | No LDAP, XPath, LaTeX, template language, JNDI, memcache, format-string use or XML parsing in the portal. |
| 1.5.2 | 2 | Verify that deserialization of untrusted data enforces safe input handling, such as using an allowlist of obje… | PASS | S2 group E | Only `JSON.parse` and hand-written text parsers; 50,000 nested braces, 150 KB lines, 20,000 RIS lines stored nothing and answered in under 160 ms. |

## V2 Validation and business logic

| Id | L | Requirement (start) | Mark | How shown | Note |
| --- | --- | --- | --- | --- | --- |
| 2.1.1 | 1 | Verify that the application's documentation defines input validation rules for how to check the validity of da… | PARTIAL | docs | The rules are in code (`rules.ts`, limits in each service) and tabled in S2; no single document lists them. |
| 2.1.2 | 2 | Verify that the application's documentation defines how to validate the logical and contextual consistency of … | PARTIAL | docs | Limits are in the briefs and S3 follow-up (10 s gap, 30 lookups a minute, 90-day grants); contextual rules are not collected in one place. |
| 2.1.3 | 2 | Verify that expectations for business logic limits and validations are documented, including both per-user and… | PARTIAL | docs | Limits are in the briefs and S3 follow-up (10 s gap, 30 lookups a minute, 90-day grants); contextual rules are not collected in one place. |
| 2.2.1 | 1 | Verify that input is validated to enforce business or functional expectations for that input. This should eith… | PASS | S2 group D | Checked on the server by sending past the limits directly. |
| 2.2.2 | 1 | Verify that the application is designed to enforce input validation at a trusted service layer. While client-s… | PASS | S2 group D | Checked on the server by sending past the limits directly. |
| 2.2.3 | 2 | Verify that the application ensures that combinations of related data items are reasonable according to the pr… | PASS | S3 group 3c1 | Grant to oneself, to an unknown address and for 91 days all refused. |
| 2.3.1 | 1 | Verify that the application will only process business logic flows for the same user in the expected sequentia… | PASS | S1 1b, S3 | Self-approval of an article or a profile, review of one's own change, and a password-only session are all refused. |
| 2.3.2 | 2 | Verify that business logic limits are implemented per the application's documentation to avoid business logic … | PASS | S3 follow-up | Limits are enforced as written (unit tests and run 3). |
| 2.3.3 | 2 | Verify that transactions are being used at the business logic level such that either a business logic operatio… | CODE READ | code read | Stores use transactions for multi-row changes (`for update` in activation); no test breaks one half-way. |
| 2.3.4 | 2 | Verify that business logic level locking mechanisms are used to ensure that limited quantity resources (such a… | PARTIAL | S3 group 3a6 | A recovery code is refused the second time (one after the other). Two parallel uses of one code were not run. |
| 2.4.1 | 2 | Verify that anti-automation controls are in place to protect against excessive calls to application functions … | PASS | S3 groups 3a, 3c2 | Sign-in delay, recovery lock, lookup and send limits. |

## V3 Web frontend security

| Id | L | Requirement (start) | Mark | How shown | Note |
| --- | --- | --- | --- | --- | --- |
| 3.2.1 | 1 | Verify that security controls are in place to prevent browsers from rendering content or functionality in HTTP… | PASS | H | `X-Frame-Options: SAMEORIGIN` on all 6 pages and 9 error answers measured. No CSP `frame-ancestors` (see 3.4.6). |
| 3.2.2 | 1 | Verify that content intended to be displayed as text, rather than rendered as HTML, is handled using safe rend… | PASS | S2 group C |  |
| 3.3.1 | 1 | Verify that cookies have the 'Secure' attribute set, and if the '\__Host-' prefix is not used for the cookie n… | PASS | S3 group 3b1 | `__Host-portal.session_token`, Secure, HttpOnly, SameSite=Lax, Path=/, no Domain. |
| 3.3.2 | 2 | Verify that each cookie's 'SameSite' attribute value is set according to the purpose of the cookie, to limit e… | PASS | S3 group 3b1 | `__Host-portal.session_token`, Secure, HttpOnly, SameSite=Lax, Path=/, no Domain. |
| 3.3.3 | 2 | Verify that cookies have the '__Host-' prefix for the cookie name unless they are explicitly designed to be sh… | PASS | S3 group 3b1 | `__Host-portal.session_token`, Secure, HttpOnly, SameSite=Lax, Path=/, no Domain. |
| 3.3.4 | 2 | Verify that if the value of a cookie is not meant to be accessible to client-side scripts (such as a session t… | PASS | S3 group 3b1 | `__Host-portal.session_token`, Secure, HttpOnly, SameSite=Lax, Path=/, no Domain. |
| 3.4.1 | 1 | Verify that a Strict-Transport-Security header field is included on all responses to enforce an HTTP Strict Tr… | NOT RUN | H (local http), code read | The app sets no `Strict-Transport-Security`. The hosting platform may add it; the live headers could not be read from this machine. Ready patch for the lead in the hand-off. |
| 3.4.2 | 1 | Verify that the Cross-Origin Resource Sharing (CORS) Access-Control-Allow-Origin header field is a fixed value… | PASS | S3 group 3b2 | No `Access-Control-Allow-Origin` on `get-session`, a preflight or a page. |
| 3.4.3 | 2 | Verify that HTTP responses include a Content-Security-Policy response header field which defines directives to… | FAIL | H | No `Content-Security-Policy` on any response (0 of 15 measured). `next.config.ts` is the lead's file; a ready patch is in the hand-off. |
| 3.4.4 | 2 | Verify that all HTTP responses contain an 'X-Content-Type-Options: nosniff' header field. This instructs brows… | PASS | H | `nosniff` on 15 of 15, including the 400 from the proxy and the plain-text 404. |
| 3.4.5 | 2 | Verify that the application sets a referrer policy to prevent leakage of technically sensitive data to third-p… | PASS | H | `Referrer-Policy: strict-origin-when-cross-origin` on 15 of 15. |
| 3.4.6 | 2 | Verify that the web application uses the frame-ancestors directive of the Content-Security-Policy header field… | FAIL | H | No CSP, so no `frame-ancestors`. `X-Frame-Options` covers browsers that read it. |
| 3.5.1 | 1 | Verify that, if the application does not rely on the CORS preflight mechanism to prevent disallowed cross-orig… | PASS | S3 group 3b2 | A foreign or `null` origin changes nothing on server actions or the auth API (403 `INVALID_ORIGIN` or Next's own refusal); SameSite=Lax; custom `Next-Action` header. No CSRF token on top (S3 observation 4); a request with no Origin is accepted. |
| 3.5.2 | 1 | Verify that, if the application relies on the CORS preflight mechanism to prevent disallowed cross-origin use … | PASS | S3 group 3b2 | A foreign or `null` origin changes nothing on server actions or the auth API (403 `INVALID_ORIGIN` or Next's own refusal); SameSite=Lax; custom `Next-Action` header. No CSRF token on top (S3 observation 4); a request with no Origin is accepted. |
| 3.5.3 | 1 | Verify that HTTP requests to sensitive functionality use appropriate HTTP methods such as POST, PUT, PATCH, or… | PASS | S1 1b, S3 | Every change is a POST (server action or auth API); pages and `get-session` only read. |
| 3.5.4 | 2 | Verify that separate applications are hosted on different hostnames to leverage the restrictions provided by s… | CODE READ | code read | The portal is its own Vercel project; the public site is another. Hostnames on live were not read here. |
| 3.5.5 | 2 | Verify that messages received by the postMessage interface are discarded if the origin of the message is not t… | N/A | code search | No `postMessage` use. |
| 3.7.1 | 2 | Verify that the application only uses client-side technologies which are still supported and considered secure… | CODE READ | code read | React 19 and Next 16; no plugins or legacy technology. |
| 3.7.2 | 2 | Verify that the application will only automatically redirect the user to a different hostname or domain (which… | CODE READ | code read | Redirects go to fixed paths or to a path chosen by `pageGuard`; no address taken from the query string. |

## V4 API and web service

| Id | L | Requirement (start) | Mark | How shown | Note |
| --- | --- | --- | --- | --- | --- |
| 4.1.1 | 1 | Verify that every HTTP response with a message body contains a Content-Type header field that matches the actu… | PASS | H | Every answer with a body carries a `Content-Type` that matches (HTML, JSON, plain text). |
| 4.1.2 | 2 | Verify that only user-facing endpoints (intended for manual web-browser access) automatically redirect from HT… | NOT RUN | host | HTTP to HTTPS redirects belong to the host; local build is http. |
| 4.1.3 | 2 | Verify that any HTTP header field used by the application and set by an intermediary layer, such as a load bal… | NOT RUN | S3 not-run list | `x-real-ip` and `x-forwarded-for` spoofing on the real proxy was not tried. |
| 4.2.1 | 2 | Verify that all application components (including load balancers, firewalls, and application servers) determin… | NOT RUN | host | Request smuggling between host layers is not testable from a local build. |
| 4.3.1 | 2 | Verify that a query allowlist, depth limiting, amount limiting, or query cost analysis is used to prevent Grap… | N/A | n/a | No GraphQL, no WebSocket in the portal. |
| 4.3.2 | 2 | Verify that GraphQL introspection queries are disabled in the production environment unless the GraphQL API is… | N/A | n/a | No GraphQL, no WebSocket in the portal. |
| 4.4.1 | 1 | Verify that WebSocket over TLS (WSS) is used for all WebSocket connections.… | N/A | n/a | No GraphQL, no WebSocket in the portal. |
| 4.4.2 | 2 | Verify that, during the initial HTTP WebSocket handshake, the Origin header field is checked against a list of… | N/A | n/a | No GraphQL, no WebSocket in the portal. |
| 4.4.3 | 2 | Verify that, if the application's standard session management cannot be used, dedicated tokens are being used … | N/A | n/a | No GraphQL, no WebSocket in the portal. |
| 4.4.4 | 2 | Verify that dedicated WebSocket session management tokens are initially obtained or validated through the prev… | N/A | n/a | No GraphQL, no WebSocket in the portal. |

## V5 File handling

| Id | L | Requirement (start) | Mark | How shown | Note |
| --- | --- | --- | --- | --- | --- |
| 5.1.1 | 2 | Verify that the documentation defines the permitted file types, expected file extensions, and maximum size (in… | PARTIAL | docs | Types and the 200 KB limit are in the importer header and the page text; the page says KB but the code counts characters (S2 observation 4). |
| 5.2.1 | 1 | Verify that the application will only accept files of a size which it can process without causing a loss of pe… | PASS | S2 group E | Over 200,000 characters answers `size`; binary and a 10,000-column header answer `format`. |
| 5.2.2 | 1 | Verify that when the application accepts a file, either on its own or within an archive such as a zip file, it… | PASS | S2 group E | Over 200,000 characters answers `size`; binary and a 10,000-column header answer `format`. |
| 5.2.3 | 2 | Verify that the application checks compressed files (e.g., zip, gz, docx, odt) against maximum allowed uncompr… | N/A | n/a | No archives are accepted and no file is stored, so nothing to scan. |
| 5.3.1 | 1 | Verify that files uploaded or generated by untrusted input and stored in a public folder, are not executed as … | PASS | S2 group E, observation 3 | The file is read as text in the browser and sent as text; its name is never used. |
| 5.3.2 | 1 | Verify that when the application creates file paths for file operations, instead of user-submitted filenames, … | PASS | S2 group E, observation 3 | The file is read as text in the browser and sent as text; its name is never used. |
| 5.4.1 | 2 | Verify that the application validates or ignores user-submitted filenames, including in a JSON, JSONP, or URL … | PASS | S2 group E, observation 3 | The file is read as text in the browser and sent as text; its name is never used. |
| 5.4.2 | 2 | Verify that file names served (e.g., in HTTP response header fields or email attachments) are encoded or sanit… | CODE READ | code read | The CV download uses a fixed name from a template list (`cv-<template>.doc`). |
| 5.4.3 | 2 | Verify that files obtained from untrusted sources are scanned by antivirus scanners to prevent serving of know… | N/A | n/a | No archives are accepted and no file is stored, so nothing to scan. |

## V6 Authentication

| Id | L | Requirement (start) | Mark | How shown | Note |
| --- | --- | --- | --- | --- | --- |
| 6.1.1 | 1 | Verify that application documentation defines how controls such as rate limiting, anti-automation, and adaptiv… | PARTIAL | docs | Throttles and limits are written in the briefs and in S3; there is no single page. |
| 6.1.2 | 2 | Verify that a list of context-specific words is documented in order to prevent their use in passwords. The lis… | FAIL | code search | No list of context-specific words (university, portal, department names, the person's name or address) and nothing checks a password against one. |
| 6.1.3 | 2 | Verify that, if the application includes multiple authentication pathways, these are all documented together w… | PARTIAL | docs, S3 | Three ways in (password then authenticator code, passkey, recovery code) are described in several briefs; not in one list. |
| 6.2.1 | 1 | Verify that user set passwords are at least 8 characters in length although a minimum of 15 characters is stro… | PASS | unit, FP38 | Sign-up enforces 15 (`minPasswordLength`), above ASVS's 8. Two live accounts the owner chose have 11 and 12 characters: an owner waiver, sign-in does not check length. |
| 6.2.2 | 1 | Verify that users can change their password.… | FAIL | code search | There is no change-password page or action. A person who wants a new password cannot set one. |
| 6.2.3 | 1 | Verify that password change functionality requires the user's current and new password.… | FAIL | code search | There is no change-password page or action. A person who wants a new password cannot set one. |
| 6.2.4 | 1 | Verify that passwords submitted during account registration or password change are checked against an availabl… | FAIL | code search | Passwords are not checked against a list of common or breached passwords (top 3,000, or a breach service) at sign-up. |
| 6.2.5 | 1 | Verify that passwords of any composition can be used, without rules limiting the type of characters permitted.… | CODE READ | code read | No composition rules and no forced rotation exist. |
| 6.2.6 | 1 | Verify that password input fields use type=password to mask the entry. Applications may allow the user to temp… | PASS | code read, S4 | Password fields are `type="password"`. |
| 6.2.7 | 1 | Verify that "paste" functionality, browser password helpers, and external password managers are permitted.… | CODE READ | code read | No `onPaste` blocking; fields carry `autoComplete`. The sign-up field says `current-password` where `new-password` would help managers (small fix, my lane). |
| 6.2.8 | 1 | Verify that the application verifies the user's password exactly as received from the user, without any modifi… | CODE READ | code read | Better Auth hashes the exact text; maximum 128. A 64-character password was not tried. |
| 6.2.9 | 2 | Verify that passwords of at least 64 characters are permitted.… | CODE READ | code read | Better Auth hashes the exact text; maximum 128. A 64-character password was not tried. |
| 6.2.10 | 2 | Verify that a user's password stays valid until it is discovered to be compromised or the user rotates it. The… | CODE READ | code read | No composition rules and no forced rotation exist. |
| 6.2.11 | 2 | Verify that the documented list of context specific words is used to prevent easy to guess passwords being cre… | FAIL | code search | No list of context-specific words (university, portal, department names, the person's name or address) and nothing checks a password against one. |
| 6.2.12 | 2 | Verify that passwords submitted during account registration or password changes are checked against a set of b… | FAIL | code search | Passwords are not checked against a list of common or breached passwords (top 3,000, or a breach service) at sign-up. |
| 6.3.1 | 1 | Verify that controls to prevent attacks such as credential stuffing and password brute force are implemented a… | PASS | S3 group 3a | Per-account delay, per-address delay, library limit, recovery lock; identical answers for known and unknown email. |
| 6.3.2 | 1 | Verify that default user accounts (e.g., "root", "admin", or "sa") are not present in the application or are d… | PASS | live database listing 2026-12-08 | Five accounts, none named root, admin or similar. |
| 6.3.3 | 2 | Verify that either a multi-factor authentication mechanism or a combination of single-factor authentication me… | PASS | unit: gate, pageGuard, sessionAssurancePlugin | A password-only session is sent to the second-factor step before any signed-in page. |
| 6.3.4 | 2 | Verify that, if the application includes multiple authentication pathways, there are no undocumented pathways … | PASS | H | The auth API answers 401 for an unknown endpoint; only the plugins in `auth.ts` are mounted. |
| 6.4.1 | 1 | Verify that system generated initial passwords or activation codes are securely randomly generated, follow the… | PASS | S3 group 3c3, code read | No initial passwords. Invitation links: 32 random bytes, only the SHA-256 stored, 72 hours; 100 random tokens refused with the same page. |
| 6.4.2 | 1 | Verify that password hints or knowledge-based authentication (so-called "secret questions") are not present.… | CODE READ | code read | No password hints or secret questions. |
| 6.4.3 | 2 | Verify that a secure process for resetting a forgotten password is implemented, that does not bypass any enabl… | PARTIAL | S3 group 3a6 | There is no forgotten-password reset at all. The recovery-code path does not skip the second factor's rules (lock, one use, ends old sessions). |
| 6.4.4 | 2 | Verify that if a multi-factor authentication factor is lost, evidence of identity proofing is performed at the… | PARTIAL | S3 group 3a6, docs | Lost authenticator: recovery codes. Lost codes as well: the Registrar re-invites the person; that identity check is a human step and is not written down as a procedure. |
| 6.5.1 | 2 | Verify that lookup secrets, out-of-band authentication requests or codes, and time-based one-time passwords (T… | PASS | S3 group 3a6, unit: totpReplay | A recovery code works once; a used authenticator code is refused. |
| 6.5.2 | 2 | Verify that, when being stored in the application's backend, lookup secrets with less than 112 bits of entropy… | PASS | unit test, integration test (FP37-6a) | New recovery codes are stored as scrypt (N 16384, r 8, p 1) with a per-code salt (`scrypt1:` form). Codes issued earlier (salted SHA-256) are still accepted until the person regenerates; their hashes stay the old form until then, so live accounts keep the old form until they regenerate. |
| 6.5.3 | 2 | Verify that lookup secrets, out-of-band authentication code, and time-based one-time password seeds, are gener… | CODE READ | code read | Recovery codes use `randomBytes`. |
| 6.5.4 | 2 | Verify that lookup secrets and out-of-band authentication codes have a minimum of 20 bits of entropy (typicall… | PASS | unit: recoveryCodes | 50 bits is above 20. |
| 6.5.5 | 2 | Verify that out-of-band authentication requests, codes, or tokens, as well as time-based one-time passwords (T… | PARTIAL | code read | Recovery codes have no expiry (they are lookup secrets). The authenticator code accepts the library's window of neighbouring periods, so a code may be valid longer than 30 seconds; not measured. |
| 6.6.1 | 2 | Verify that authentication mechanisms using the Public Switched Telephone Network (PSTN) to deliver One-time P… | N/A | n/a | No SMS, no emailed codes, no outside identity provider or SAML. |
| 6.6.2 | 2 | Verify that out-of-band authentication requests, codes, or tokens are bound to the original authentication req… | N/A | n/a | No SMS, no emailed codes, no outside identity provider or SAML. |
| 6.6.3 | 2 | Verify that a code based out-of-band authentication mechanism is protected against brute force attacks by usin… | N/A | n/a | No SMS, no emailed codes, no outside identity provider or SAML. |
| 6.8.1 | 2 | Verify that, if the application supports multiple identity providers (IdPs), the user's identity cannot be spo… | N/A | n/a | No SMS, no emailed codes, no outside identity provider or SAML. |
| 6.8.2 | 2 | Verify that the presence and integrity of digital signatures on authentication assertions (for example on JWTs… | N/A | n/a | No SMS, no emailed codes, no outside identity provider or SAML. |
| 6.8.3 | 2 | Verify that SAML assertions are uniquely processed and used only once within the validity period to prevent re… | N/A | n/a | No SMS, no emailed codes, no outside identity provider or SAML. |
| 6.8.4 | 2 | Verify that, if an application uses a separate Identity Provider (IdP) and expects specific authentication str… | N/A | n/a | No SMS, no emailed codes, no outside identity provider or SAML. |

## V7 Session management

| Id | L | Requirement (start) | Mark | How shown | Note |
| --- | --- | --- | --- | --- | --- |
| 7.1.1 | 2 | Verify that the user's session inactivity timeout and absolute maximum session lifetime are documented, are ap… | PASS | docs, S3 group 3b3 | Idle 30 minutes (15 shared computer), absolute 12 hours, written in `sessionLifetime.ts` and the brief. |
| 7.1.2 | 2 | Verify that the documentation defines how many concurrent (parallel) sessions are allowed for one account as w… | PARTIAL | docs | There is no limit on parallel sessions and none is documented; the security page lists them. |
| 7.1.3 | 2 | Verify that all systems that create and manage user sessions as part of a federated identity management ecosys… | N/A | n/a | No federation. |
| 7.2.1 | 1 | Verify that the application performs all session token verification using a trusted, backend service.… | PASS | S3 group 3b4 | Every request is checked on the server against the stored session. |
| 7.2.2 | 1 | Verify that the application uses either self-contained or reference tokens that are dynamically generated for … | PASS | S3 group 3b1 | Opaque reference token, no self-contained token. |
| 7.2.3 | 1 | Verify that if reference tokens are used to represent user sessions, they are unique and generated using a cry… | CODE READ | S3 3b1, code read | 32-character value, generated by the library; its generator was not read. |
| 7.2.4 | 1 | Verify that the application generates a new session token on user authentication, including re-authentication,… | PASS | S3 group 3a6, unit: sessionAssurancePlugin | A sign-in ends the older session. |
| 7.3.1 | 2 | Verify that there is an inactivity timeout such that re-authentication is enforced according to risk analysis … | PASS | S3 group 3b3 | Idle 29 min ok, 31 min ended; 11 h 59 ok, 12 h 01 ended (by moving stored time). |
| 7.3.2 | 2 | Verify that there is an absolute maximum session lifetime such that re-authentication is enforced according to… | PASS | S3 group 3b3 | Idle 29 min ok, 31 min ended; 11 h 59 ok, 12 h 01 ended (by moving stored time). |
| 7.4.1 | 1 | Verify that when session termination is triggered (such as logout or expiration), the application disallows an… | PASS | S3 group 3b4 | Seven ways of revoking, suspended account included, each refused on the next request. |
| 7.4.2 | 1 | Verify that the application terminates all active sessions when a user account is disabled or deleted (such as… | PASS | S3 group 3b4 | Seven ways of revoking, suspended account included, each refused on the next request. |
| 7.4.3 | 2 | Verify that the application gives the option to terminate all other active sessions after a successful change … | PASS | S3 group 3b2, 3b4 | "Sign out other devices" and "sign out everywhere" are offered on the security page. |
| 7.4.4 | 2 | Verify that all pages that require authentication have easy and visible access to logout functionality.… | CODE READ | code read, S4 | Sign out is in the shared header on every signed-in page. |
| 7.4.5 | 2 | Verify that application administrators are able to terminate active sessions for an individual user or for all… | PARTIAL | S3 group 3b4 | The Registrar can suspend an account, which ends its sessions. There is no action that ends only the sessions. |
| 7.5.1 | 2 | Verify that the application requires full re-authentication before allowing modifications to sensitive account… | CODE READ | code read, FP-8 | Step-up (`AUTH-09`) records when the second factor was last proved; no run in FP-37 exercised it. |
| 7.5.2 | 2 | Verify that users are able to view and (having authenticated again with at least one factor) terminate any or … | PASS | S3 group 3b4 | The security page lists devices; one can be ended. |
| 7.6.1 | 2 | Verify that session lifetime and termination between Relying Parties (RPs) and Identity Providers (IdPs) behav… | N/A | n/a | No federation. |
| 7.6.2 | 2 | Verify that creation of a session requires either the user's consent or an explicit action, preventing the cre… | CODE READ | code read | A session starts only after a sign-in action. |

## V8 Authorization

| Id | L | Requirement (start) | Mark | How shown | Note |
| --- | --- | --- | --- | --- | --- |
| 8.1.1 | 1 | Verify that authorization documentation defines rules for restricting function-level and data-specific access … | PASS | S1 | The table of who may open and change what was written before the run and checked against it. |
| 8.1.2 | 2 | Verify that authorization documentation defines rules for field-level access restrictions (both read and write… | PARTIAL | S1 | Fixed fields (set by the Registrar only) are tested, not listed in one document. |
| 8.2.1 | 1 | Verify that the application ensures that function-level access is restricted to consumers with explicit permis… | PASS | S1 1a and 1b | 228 page cells, 179 attacks on all 39 actions, 0 refused wrongly, 0 tables changed. Another department's head gets 404 on the first department's people. |
| 8.2.2 | 1 | Verify that the application ensures that data-specific access is restricted to consumers with explicit permiss… | PASS | S1 1a and 1b | 228 page cells, 179 attacks on all 39 actions, 0 refused wrongly, 0 tables changed. Another department's head gets 404 on the first department's people. |
| 8.2.3 | 2 | Verify that the application ensures that field-level access is restricted to consumers with explicit permissio… | PASS | S1 1b | Fixed fields, leaving, department roles refused for everyone but the Registrar. |
| 8.3.1 | 1 | Verify that the application enforces authorization rules at a trusted service layer and doesn't rely on contro… | PASS | S1 1a and 1b | 228 page cells, 179 attacks on all 39 actions, 0 refused wrongly, 0 tables changed. Another department's head gets 404 on the first department's people. |
| 8.4.1 | 2 | Verify that multi-tenant applications use cross-tenant controls to ensure consumer operations will never affec… | PASS | S1 1a and 1b | 228 page cells, 179 attacks on all 39 actions, 0 refused wrongly, 0 tables changed. Another department's head gets 404 on the first department's people. |

## V9 Self-contained tokens

| Id | L | Requirement (start) | Mark | How shown | Note |
| --- | --- | --- | --- | --- | --- |
| 9.1.1 | 1 | Verify that self-contained tokens are validated using their digital signature or MAC to protect against tamper… | PASS | S2 group F, S3 group 3b1 | Bridge messages: tampered or foreign signature answer the same empty 404. The session cookie is signed; a bare token is refused. |
| 9.1.2 | 1 | Verify that only algorithms on an allowlist can be used to create and verify self-contained tokens, for a give… | CODE READ | code read | HMAC-SHA256 only, key from the environment (`bridge/signing.ts`). |
| 9.1.3 | 1 | Verify that key material that is used to validate self-contained tokens is from trusted pre-configured sources… | CODE READ | code read | HMAC-SHA256 only, key from the environment (`bridge/signing.ts`). |
| 9.2.1 | 1 | Verify that, if a validity time span is present in the token data, the token and its content are accepted only… | PASS | S2 group F | Stale and future timestamps refused. Replay inside five minutes is accepted (S2 observation 1). |
| 9.2.2 | 2 | Verify that the service receiving a token validates the token to be the correct type and is meant for the inte… | N/A | n/a | No JWT or OAuth tokens; one signing key for one receiver. |
| 9.2.3 | 2 | Verify that the service only accepts tokens which are intended for use with that service (audience). For JWTs,… | N/A | n/a | No JWT or OAuth tokens; one signing key for one receiver. |
| 9.2.4 | 2 | Verify that, if a token issuer uses the same private key for issuing tokens to different audiences, the issued… | N/A | n/a | No JWT or OAuth tokens; one signing key for one receiver. |

## V10 OAuth and OpenID Connect

| Id | L | Requirement (start) | Mark | How shown | Note |
| --- | --- | --- | --- | --- | --- |
| 10.1.1 | 2 | Verify that tokens are only sent to components that strictly need them. For example, when using a backend-for-… | N/A | n/a | The portal is not an OAuth or OpenID client, server or resource server (`auth.ts` mounts passkey, two-factor and our own plugins only). |
| 10.1.2 | 2 | Verify that the client only accepts values from the authorization server (such as the authorization code or ID… | N/A | n/a | The portal is not an OAuth or OpenID client, server or resource server (`auth.ts` mounts passkey, two-factor and our own plugins only). |
| 10.2.1 | 2 | Verify that, if the code flow is used, the OAuth client has protection against browser-based request forgery a… | N/A | n/a | The portal is not an OAuth or OpenID client, server or resource server (`auth.ts` mounts passkey, two-factor and our own plugins only). |
| 10.2.2 | 2 | Verify that, if the OAuth client can interact with more than one authorization server, it has a defense agains… | N/A | n/a | The portal is not an OAuth or OpenID client, server or resource server (`auth.ts` mounts passkey, two-factor and our own plugins only). |
| 10.3.1 | 2 | Verify that the resource server only accepts access tokens that are intended for use with that service (audien… | N/A | n/a | The portal is not an OAuth or OpenID client, server or resource server (`auth.ts` mounts passkey, two-factor and our own plugins only). |
| 10.3.2 | 2 | Verify that the resource server enforces authorization decisions based on claims from the access token that de… | N/A | n/a | The portal is not an OAuth or OpenID client, server or resource server (`auth.ts` mounts passkey, two-factor and our own plugins only). |
| 10.3.3 | 2 | Verify that if an access control decision requires identifying a unique user from an access token (JWT or rela… | N/A | n/a | The portal is not an OAuth or OpenID client, server or resource server (`auth.ts` mounts passkey, two-factor and our own plugins only). |
| 10.3.4 | 2 | Verify that, if the resource server requires specific authentication strength, methods, or recentness, it veri… | N/A | n/a | The portal is not an OAuth or OpenID client, server or resource server (`auth.ts` mounts passkey, two-factor and our own plugins only). |
| 10.4.1 | 1 | Verify that the authorization server validates redirect URIs based on a client-specific allowlist of pre-regis… | N/A | n/a | The portal is not an OAuth or OpenID client, server or resource server (`auth.ts` mounts passkey, two-factor and our own plugins only). |
| 10.4.2 | 1 | Verify that, if the authorization server returns the authorization code in the authorization response, it can … | N/A | n/a | The portal is not an OAuth or OpenID client, server or resource server (`auth.ts` mounts passkey, two-factor and our own plugins only). |
| 10.4.3 | 1 | Verify that the authorization code is short-lived. The maximum lifetime can be up to 10 minutes for L1 and L2 … | N/A | n/a | The portal is not an OAuth or OpenID client, server or resource server (`auth.ts` mounts passkey, two-factor and our own plugins only). |
| 10.4.4 | 1 | Verify that for a given client, the authorization server only allows the usage of grants that this client need… | N/A | n/a | The portal is not an OAuth or OpenID client, server or resource server (`auth.ts` mounts passkey, two-factor and our own plugins only). |
| 10.4.5 | 1 | Verify that the authorization server mitigates refresh token replay attacks for public clients, preferably usi… | N/A | n/a | The portal is not an OAuth or OpenID client, server or resource server (`auth.ts` mounts passkey, two-factor and our own plugins only). |
| 10.4.6 | 2 | Verify that, if the code grant is used, the authorization server mitigates authorization code interception att… | N/A | n/a | The portal is not an OAuth or OpenID client, server or resource server (`auth.ts` mounts passkey, two-factor and our own plugins only). |
| 10.4.7 | 2 | Verify that if the authorization server supports unauthenticated dynamic client registration, it mitigates the… | N/A | n/a | The portal is not an OAuth or OpenID client, server or resource server (`auth.ts` mounts passkey, two-factor and our own plugins only). |
| 10.4.8 | 2 | Verify that refresh tokens have an absolute expiration, including if sliding refresh token expiration is appli… | N/A | n/a | The portal is not an OAuth or OpenID client, server or resource server (`auth.ts` mounts passkey, two-factor and our own plugins only). |
| 10.4.9 | 2 | Verify that refresh tokens and reference access tokens can be revoked by an authorized user using the authoriz… | N/A | n/a | The portal is not an OAuth or OpenID client, server or resource server (`auth.ts` mounts passkey, two-factor and our own plugins only). |
| 10.4.10 | 2 | Verify that confidential client is authenticated for client-to-authorized server backchannel requests such as … | N/A | n/a | The portal is not an OAuth or OpenID client, server or resource server (`auth.ts` mounts passkey, two-factor and our own plugins only). |
| 10.4.11 | 2 | Verify that the authorization server configuration only assigns the required scopes to the OAuth client.… | N/A | n/a | The portal is not an OAuth or OpenID client, server or resource server (`auth.ts` mounts passkey, two-factor and our own plugins only). |
| 10.5.1 | 2 | Verify that the client (as the relying party) mitigates ID Token replay attacks. For example, by ensuring that… | N/A | n/a | The portal is not an OAuth or OpenID client, server or resource server (`auth.ts` mounts passkey, two-factor and our own plugins only). |
| 10.5.2 | 2 | Verify that the client uniquely identifies the user from ID Token claims, usually the 'sub' claim, which canno… | N/A | n/a | The portal is not an OAuth or OpenID client, server or resource server (`auth.ts` mounts passkey, two-factor and our own plugins only). |
| 10.5.3 | 2 | Verify that the client rejects attempts by a malicious authorization server to impersonate another authorizati… | N/A | n/a | The portal is not an OAuth or OpenID client, server or resource server (`auth.ts` mounts passkey, two-factor and our own plugins only). |
| 10.5.4 | 2 | Verify that the client validates that the ID Token is intended to be used for that client (audience) by checki… | N/A | n/a | The portal is not an OAuth or OpenID client, server or resource server (`auth.ts` mounts passkey, two-factor and our own plugins only). |
| 10.5.5 | 2 | Verify that, when using OIDC back-channel logout, the relying party mitigates denial of service through forced… | N/A | n/a | The portal is not an OAuth or OpenID client, server or resource server (`auth.ts` mounts passkey, two-factor and our own plugins only). |
| 10.6.1 | 2 | Verify that the OpenID Provider only allows values 'code', 'ciba', 'id_token', or 'id_token code' for response… | N/A | n/a | The portal is not an OAuth or OpenID client, server or resource server (`auth.ts` mounts passkey, two-factor and our own plugins only). |
| 10.6.2 | 2 | Verify that the OpenID Provider mitigates denial of service through forced logout. By obtaining explicit confi… | N/A | n/a | The portal is not an OAuth or OpenID client, server or resource server (`auth.ts` mounts passkey, two-factor and our own plugins only). |
| 10.7.1 | 2 | Verify that the authorization server ensures that the user consents to each authorization request. If the iden… | N/A | n/a | The portal is not an OAuth or OpenID client, server or resource server (`auth.ts` mounts passkey, two-factor and our own plugins only). |
| 10.7.2 | 2 | Verify that when the authorization server prompts for user consent, it presents sufficient and clear informati… | N/A | n/a | The portal is not an OAuth or OpenID client, server or resource server (`auth.ts` mounts passkey, two-factor and our own plugins only). |
| 10.7.3 | 2 | Verify that the user can review, modify, and revoke consents which the user has granted through the authorizat… | N/A | n/a | The portal is not an OAuth or OpenID client, server or resource server (`auth.ts` mounts passkey, two-factor and our own plugins only). |

## V11 Cryptography

| Id | L | Requirement (start) | Mark | How shown | Note |
| --- | --- | --- | --- | --- | --- |
| 11.1.1 | 2 | Verify that there is a documented policy for management of cryptographic keys and a cryptographic key lifecycl… | PARTIAL | docs | Two secrets (auth secret, bridge signing key) are held by the lead as Vercel variables; rotation is in the go-live checklist but there is no key policy. |
| 11.1.2 | 2 | Verify that a cryptographic inventory is performed, maintained, regularly updated, and includes all cryptograp… | PARTIAL | this slice | Inventory in the results file; not maintained after this slice. |
| 11.2.1 | 2 | Verify that industry-validated implementations (including libraries and hardware-accelerated implementations) … | CODE READ | code read | `node:crypto`, Better Auth, SimpleWebAuthn; nothing hand-made. |
| 11.2.2 | 2 | Verify that the application is designed with crypto agility such that random number, authenticated encryption,… | PASS | unit test | Hash form is now tagged (`scrypt1:`), so a later change needs no guess; the check reads the tag. |
| 11.2.3 | 2 | Verify that all cryptographic primitives utilize a minimum of 128-bits of security based on the algorithm, key… | CODE READ | code read | SHA-256, HMAC-SHA256, scrypt, WebAuthn; the authenticator code uses HMAC-SHA1 as the standard defines. |
| 11.3.1 | 1 | Verify that insecure block modes (e.g., ECB) and weak padding schemes (e.g., PKCS#1 v1.5) are not used.… | N/A | code search | No application-level encryption of stored data in the portal. |
| 11.3.2 | 1 | Verify that only approved ciphers and modes such as AES with GCM are used.… | N/A | code search | No application-level encryption of stored data in the portal. |
| 11.3.3 | 2 | Verify that encrypted data is protected against unauthorized modification preferably by using an approved auth… | N/A | code search | No application-level encryption of stored data in the portal. |
| 11.4.1 | 1 | Verify that only approved hash functions are used for general cryptographic use cases, including digital signa… | CODE READ | code read | Only SHA-256 and HMAC-SHA256. |
| 11.4.2 | 2 | Verify that passwords are stored using an approved, computationally intensive, key derivation function (also k… | PASS | FP38 run | Passwords are scrypt `salt:hash` (hashed with the library function when the two live accounts were made, and read back). |
| 11.4.3 | 2 | Verify that hash functions used in digital signatures, as part of data authentication or data integrity are co… | CODE READ | code read | Only SHA-256 and HMAC-SHA256. |
| 11.4.4 | 2 | Verify that the application uses approved key derivation functions with key stretching parameters when derivin… | PASS | FP38 run | Passwords are scrypt `salt:hash` (hashed with the library function when the two live accounts were made, and read back). |
| 11.5.1 | 2 | Verify that all random numbers and strings which are intended to be non-guessable must be generated using a cr… | PASS | code search | `randomBytes` and `randomUUID`; no `Math.random` in identity or portal code. |
| 11.6.1 | 2 | Verify that only approved cryptographic algorithms and modes of operation are used for key generation and seed… | CODE READ | code read | Keys for passkeys are generated by the authenticator. |

## V12 Secure communication

| Id | L | Requirement (start) | Mark | How shown | Note |
| --- | --- | --- | --- | --- | --- |
| 12.1.1 | 1 | Verify that only the latest recommended versions of the TLS protocol are enabled, such as TLS 1.2 and TLS 1.3.… | NOT RUN | host | TLS is ended by the hosting platform; the build runs on http://localhost and the live host cannot be reached from this machine. |
| 12.1.2 | 2 | Verify that only recommended cipher suites are enabled, with the strongest cipher suites set as preferred. L3 … | NOT RUN | host | TLS is ended by the hosting platform; the build runs on http://localhost and the live host cannot be reached from this machine. |
| 12.1.3 | 2 | Verify that the application validates that mTLS client certificates are trusted before using the certificate i… | N/A | n/a | No mutual TLS and no internal services between servers. |
| 12.2.1 | 1 | Verify that TLS is used for all connectivity between a client and external facing, HTTP-based services, and do… | NOT RUN | host | TLS is ended by the hosting platform; the build runs on http://localhost and the live host cannot be reached from this machine. |
| 12.2.2 | 1 | Verify that external facing services use publicly trusted TLS certificates.… | NOT RUN | host | TLS is ended by the hosting platform; the build runs on http://localhost and the live host cannot be reached from this machine. |
| 12.3.1 | 2 | Verify that an encrypted protocol such as TLS is used for all inbound and outbound connections to and from the… | PARTIAL | code read | Database, Crossref, OpenAlex and the public-site bridge are reached over TLS by their addresses; the database string is set by the lead. |
| 12.3.2 | 2 | Verify that TLS clients validate certificates received before communicating with a TLS server.… | NOT RUN | host | Certificate checking by the Node client was not tested. |
| 12.3.3 | 2 | Verify that TLS or another appropriate transport encryption mechanism used for all connectivity between intern… | NOT RUN | host | Certificate checking by the Node client was not tested. |
| 12.3.4 | 2 | Verify that TLS connections between internal services use trusted certificates. Where internally generated or … | N/A | n/a | No mutual TLS and no internal services between servers. |

## V13 Configuration

| Id | L | Requirement (start) | Mark | How shown | Note |
| --- | --- | --- | --- | --- | --- |
| 13.1.1 | 2 | Verify that all communication needs for the application are documented. This must include external services wh… | PARTIAL | docs | Outside calls (database, bridge, Crossref, OpenAlex, Resend) are listed in the threat model of this slice; no earlier list. |
| 13.2.1 | 2 | Verify that communications between backend application components that don't support the application's standar… | PASS | S2 group F | The bridge to the public site is signed with a shared key and refuses everything else. |
| 13.2.2 | 2 | Verify that communications between backend application components, including local or operating system service… | PARTIAL | code read | The portal connects to its database as the owner role (it also migrates). Least privilege and row-level security are not built (tier P). |
| 13.2.3 | 2 | Verify that if a credential has to be used for service authentication, the credential being used by the consum… | CODE READ | code read | No default credentials in code; secrets come from the environment. |
| 13.2.4 | 2 | Verify that an allowlist is used to define the external resources or systems with which the application is per… | PASS | unit test, code read | Outbound allow-list in `publications/http.ts`; bridge address is fixed. |
| 13.2.5 | 2 | Verify that the web or application server is configured with an allowlist of resources or systems to which the… | NOT RUN | host | No egress policy on the host was read. |
| 13.3.1 | 2 | Verify that a secrets management solution, such as a key vault, is used to securely create, store, control acc… | PARTIAL | docs | Secrets sit in Vercel environment variables (a managed store, not a vault) and not in the repo (repo rule 6). A secret scan of history was not run. |
| 13.3.2 | 2 | Verify that access to secret assets adheres to the principle of least privilege.… | NOT RUN | host | Who can read the Vercel variables is the lead's and owner's setting. |
| 13.4.1 | 1 | Verify that the application is deployed either without any source control metadata, including the .git or .svn… | NOT RUN | live | `/.git` on the live host was not requested. |
| 13.4.2 | 2 | Verify that debug modes are disabled for all components in production environments to prevent exposure of debu… | PASS | H | Production build: no stack, path or SQL in any of 9 error answers; 0 leak matches. |
| 13.4.3 | 2 | Verify that web servers do not expose directory listings to clients unless explicitly intended.… | CODE READ | code read | Next does not list directories. |
| 13.4.4 | 2 | Verify that using the HTTP TRACE method is not supported in production environments, to avoid potential inform… | NOT RUN | live | TRACE was not sent. |
| 13.4.5 | 2 | Verify that documentation (such as for internal APIs) and monitoring endpoints are not exposed unless explicit… | PASS | H, code read | An unknown path under the auth API answers 401; no OpenAPI or docs plugin is mounted. |

## V14 Data protection

| Id | L | Requirement (start) | Mark | How shown | Note |
| --- | --- | --- | --- | --- | --- |
| 14.1.1 | 2 | Verify that all sensitive data created and processed by the application has been identified and classified int… | PARTIAL | docs | What the portal holds (names, emails, department, works, CV text, security events) is known; there is no classification table with protection levels. |
| 14.1.2 | 2 | Verify that all sensitive data protection levels have a documented set of protection requirements. This must i… | PARTIAL | docs | What the portal holds (names, emails, department, works, CV text, security events) is known; there is no classification table with protection levels. |
| 14.2.1 | 1 | Verify that sensitive data is only sent to the server in the HTTP message body or header fields, and that the … | PARTIAL | code read | No password, token or personal text in a query string; the invitation link carries its single-use token in the path (`/portal/claim/<token>`, 72 hours). The referrer policy strips the path for other sites, and the page loads nothing from them. |
| 14.2.2 | 2 | Verify that the application prevents sensitive data from being cached in server components, such as load balan… | PASS | H | Signed-in pages, `get-session` and the auth API answer `no-store`; one gap: bad JSON to the auth API has no `Cache-Control` (the answer holds no data). |
| 14.2.3 | 2 | Verify that defined sensitive data is not sent to untrusted parties (e.g., user trackers) to prevent unwanted … | CODE READ | code search | No third-party scripts, analytics or trackers in portal code. |
| 14.2.4 | 2 | Verify that controls around sensitive data related to encryption, integrity verification, retention, how the d… | PARTIAL | code read | Security events: no secrets, coarse network prefix only, failures coalesced, purge after 180 days (a demo choice). |
| 14.3.1 | 1 | Verify that authenticated data is cleared from client storage, such as the browser DOM, after the client or se… | PARTIAL | code search, H | Portal code uses no local, session or IndexedDB storage and pages are `no-store`; `Clear-Site-Data` is not sent and the back button after sign-out was not tried. |
| 14.3.2 | 2 | Verify that the application sets sufficient anti-caching HTTP response header fields (i.e., Cache-Control: no-… | PASS | H | Signed-in pages, `get-session` and the auth API answer `no-store`; one gap: bad JSON to the auth API has no `Cache-Control` (the answer holds no data). |
| 14.3.3 | 2 | Verify that data stored in browser storage (such as localStorage, sessionStorage, IndexedDB, or cookies) does … | PASS | code search | No `localStorage`, `sessionStorage` or `indexedDB` in portal or identity code; the only cookie is the session. |

## V15 Secure coding and architecture

| Id | L | Requirement (start) | Mark | How shown | Note |
| --- | --- | --- | --- | --- | --- |
| 15.1.1 | 1 | Verify that application documentation defines risk based remediation time frames for 3rd party component versi… | FAIL | code search | No written remediation time frames for dependencies and no Dependabot, Renovate or audit step in the CI files. |
| 15.1.2 | 2 | Verify that an inventory catalog, such as software bill of materials (SBOM), is maintained of all third-party … | PARTIAL | lockfile | `pnpm-lock.yaml` lists every package; no SBOM is produced. |
| 15.1.3 | 2 | Verify that the application documentation identifies functionality which is time-consuming or resource-demandi… | PASS | S3 follow-up, brief | Harvest, lookup and send are documented with their limits. |
| 15.2.1 | 1 | Verify that the application only contains components which have not breached the documented update and remedia… | FAIL | A | `pnpm audit --prod` on 2026-12-08 reports 32 advisories (4 critical, 9 high). Next.js 16.3.3, pinned by `apps/web/package.json`, is behind fixes for 3 critical and 2 high (fixed from 16.4.1). Whether each can be reached here is not checked. Lead's file. |
| 15.2.2 | 2 | Verify that the application has implemented defenses against loss of availability due to functionality which i… | PASS | S2 group E, S3 follow-up | Hostile files answered in under 160 ms; lookup and send limits. |
| 15.2.3 | 2 | Verify that the production environment only includes functionality that is required for the application to fun… | PARTIAL | code read | The demo module and demo mailer are in the build and switched by environment settings; the settings on live were not read. |
| 15.3.1 | 1 | Verify that the application only returns the required subset of fields from a data object. For example, it sho… | PARTIAL | H, S1 | Refusals give a short code only. `get-session` returns the raw session token and the stored address and browser to its owner; the cookie is signed so the bare token alone is refused (low). |
| 15.3.2 | 2 | Verify that where the application backend makes calls to external URLs, it is configured to not follow redirec… | PASS | unit test, code read | `redirect: error` on the lookup, the person lookup and the bridge sender. |
| 15.3.3 | 2 | Verify that the application has countermeasures to protect against mass assignment attacks by limiting allowed… | PASS | S1 group 1b | Actions take named fields; fixed fields cannot be set by others. |
| 15.3.4 | 2 | Verify that all proxying and middleware components transfer the user's original IP address correctly using tru… | NOT RUN | S3 not-run list | Address headers behind the real proxy. |
| 15.3.5 | 2 | Verify that the application explicitly ensures that variables are of the correct type and performs strict equa… | PASS | S2 groups D and F | Wrong types, arrays and unknown fields refused or ignored. |
| 15.3.6 | 2 | Verify that JavaScript code is written in a way that prevents prototype pollution, for example, by using Set()… | NOT RUN | not run | No input with `__proto__` or `constructor` keys was sent. |
| 15.3.7 | 2 | Verify that the application has defenses against HTTP parameter pollution attacks, particularly if the applica… | CODE READ | code read | Actions read named body fields, not repeated query parameters. |

## V16 Logging and error handling

| Id | L | Requirement (start) | Mark | How shown | Note |
| --- | --- | --- | --- | --- | --- |
| 16.1.1 | 2 | Verify that an inventory exists documenting the logging performed at each layer of the application's technolog… | PARTIAL | docs | The security log is described in `securityEvents.ts`; there is no list of what each layer logs. |
| 16.2.1 | 2 | Verify that each log entry includes necessary metadata (such as when, where, who, what) that would allow for a… | PARTIAL | code read | Security events have who, what, outcome, coarse where, when. Application errors are only in the platform log. |
| 16.2.2 | 2 | Verify that time sources for all logging components are synchronized, and that timestamps in security event me… | CODE READ | code read | Times are stored as timestamps (UTC). |
| 16.2.3 | 2 | Verify that the application only stores or broadcasts logs to the files and services that are documented in th… | PARTIAL | code read | Logs go to the database table and the platform log; neither is in a written inventory. |
| 16.2.4 | 2 | Verify that logs can be read and correlated by the log processor that is in use, preferably by using a common … | NOT RUN | host | The platform's log format and processor were not examined. |
| 16.2.5 | 2 | Verify that when logging sensitive data, the application enforces logging based on the data's protection level… | CODE READ | code read | The security log never holds a password, code, token or full address. |
| 16.3.1 | 2 | Verify that all authentication operations are logged, including successful and unsuccessful attempts. Addition… | PARTIAL | code read, S3 3b4 | Ten event types cover sign-ins by every method and failures; repeated failures are recorded once per 10 minutes per account (by design). |
| 16.3.2 | 2 | Verify that failed authorization attempts are logged. For L3, this must include logging all authorization deci… | FAIL | S1 1b | 179 refused attacks changed no table, so no refusal was recorded in the database. The platform log was not read. |
| 16.3.3 | 2 | Verify that the application logs the security events that are defined in the documentation and also logs attem… | PARTIAL | S3, code read | Credential events are logged; foreign-origin posts, unknown action ids and hostile input are not. |
| 16.3.4 | 2 | Verify that the application logs unexpected errors and security control failures such as backend TLS failures.… | PARTIAL | code search | No portal code logs errors itself; unexpected errors reach the platform log through Next only (not read). |
| 16.4.1 | 2 | Verify that all logging components appropriately encode data to prevent log injection.… | CODE READ | code read | Log fields are fixed event names and a network prefix; no typed text. |
| 16.4.2 | 2 | Verify that logs are protected from unauthorized access and cannot be modified.… | PARTIAL | code read | The log table is not append-only and the portal's database role can change it. |
| 16.4.3 | 2 | Verify that logs are securely transmitted to a logically separate system for analysis, detection, alerting, an… | FAIL | code read | Security events stay in the same database as the data they protect; nothing is sent to a separate system. |
| 16.5.1 | 2 | Verify that a generic message is returned to the consumer when an unexpected or security-sensitive error occur… | PASS | H | No answer contains a stack, SQL, path or secret; 9 error answers measured. |
| 16.5.2 | 2 | Verify that the application continues to operate securely when external resource access fails, for example, by… | PASS | unit test, S3 | A failed or slow lookup answers a short code; the public-site send records its error and retries later. |
| 16.5.3 | 2 | Verify that the application fails gracefully and securely, including when an exception occurs, preventing fail… | PASS | S1, S3 | Unknown, expired and revoked sessions are refused (never treated as signed in); logging failure never stops a sign-in (by design). |

## V17 WebRTC

| Id | L | Requirement (start) | Mark | How shown | Note |
| --- | --- | --- | --- | --- | --- |
| 17.1.1 | 2 | Verify that the Traversal Using Relays around NAT (TURN) service only allows access to IP addresses that are n… | N/A | n/a | No WebRTC. |
| 17.2.1 | 2 | Verify that the key for the Datagram Transport Layer Security (DTLS) certificate is managed and protected base… | N/A | n/a | No WebRTC. |
| 17.2.2 | 2 | Verify that the media server is configured to use and support approved Datagram Transport Layer Security (DTLS… | N/A | n/a | No WebRTC. |
| 17.2.3 | 2 | Verify that Secure Real-time Transport Protocol (SRTP) authentication is checked at the media server to preven… | N/A | n/a | No WebRTC. |
| 17.2.4 | 2 | Verify that the media server is able to continue processing incoming media traffic when encountering malformed… | N/A | n/a | No WebRTC. |
| 17.3.1 | 2 | Verify that the signaling server is able to continue processing legitimate incoming signaling messages during … | N/A | n/a | No WebRTC. |
| 17.3.2 | 2 | Verify that the signaling server is able to continue processing legitimate signaling messages when encounterin… | N/A | n/a | No WebRTC. |

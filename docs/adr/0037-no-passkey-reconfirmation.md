# ADR-0037 Remove the 10-minute passkey re-confirmation (step-up) by default

- Status: Accepted 2026-12-05 (owner instruction in chat: "remove the 10 min of confirm passkey as login session running there should be no need ... that is too much security").
- Context: AUTH-09 asked for a passkey proof from the last 10 minutes before anything that changes how someone signs in (add, rename or remove a passkey, authenticator app, recovery codes) and before portal actions that affect other people (invite, confirm or change a role, decide on a profile or article, give access). In the live walk the owner was stopped by it several times, and a person who had just signed in with a passkey was asked to do it again.
- Decision: A signed-in strong session (signed in with a passkey, authenticator app or recovery code) is enough. The re-confirmation is off by default. The one switch is the setting `PORTAL_STEP_UP`: `on` brings the 10-minute rule back everywhere, with no code change. Both places that enforced it (the page guard's `fresh` flag and the sign-in-change gate in `identity/gate.ts`) read the same setting.
- What does not change: a password-only session is still not strong and still cannot reach the portal; passkey sign-in, idle and absolute session limits, sign-out everywhere, security notifications and the "this was not me" link, the head cannot confirm themselves, the Registrar sees every invitation.
- Alternatives considered: Keep it only for sign-in changes (adding or removing passkeys, recovery codes) and drop it for portal actions (a middle path; the owner asked for it to go, so it is not taken, but it is one setting away if wanted). Lengthen the window to hours (still asks, just less often).
- Consequences: Anyone at an unlocked, signed-in browser can now add their own passkey, remove passkeys, issue new recovery codes and act as a head or the Registrar until the session ends, with no second question. The session limits and the "sign out everywhere" button are the remaining protection. This is a weaker position than ADR-0033 and ADR-0034 assumed; it should be said plainly to reviewers and to the university.
- Cost of reversal: Low. Set `PORTAL_STEP_UP=on` in Vercel and redeploy. No data change.
- Reversal trigger: A session is misused, a reviewer or the university asks for it, or the portal is used for real records.
- Owner: Rizwan Khan.
- Review date: before any real data enters the portal.
- Prediction: FP36-a, FP36-b in `docs/predictions.md`.

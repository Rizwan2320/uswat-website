# FP-23 Registrar invites a person, and the email seam

Date 2026-11-28. FP agent, owner "yes go ahead" to the next step after FP-22. Spec: Addendum C FP-01 and section 5.6 (invitation: single use, 72 hours, bound to one record).

## Objective
The Registrar can invite a person from the portal, see who has been invited and what became of each invitation, and cancel an open one. Before this the link was made by an operator command and passed on by hand. The message the person receives is written once, in plain words, and goes through one `Mailer` seam so real sending can be switched on later without touching the screen.

## Design
- **Screen.** `/portal/registrar/invite` (linked from the Registrar search page): record address (the last part of the person's public page address, for example `sample-person-02`), email, name, department. Then the invitations list: person, record, status (open, used, cancelled, expired), how it was delivered, and Cancel for open ones.
- **Rules.** Registrar role with a passkey, fresh passkey check, input checked by the existing `checkInvite`. Refused with plain reasons: the email already has an account; the record is already claimed. Inviting a record again cancels the earlier open link (existing behaviour).
- **The link is a secret.** Only its hash is stored, as before. It is shown on the screen once, in the message text, with a Copy button; it is never in a URL, a log row or the list. The database never holds the message.
- **Mailer seam.** `Mailer.send({to, subject, text})` returns sent or not. This build has only the demonstration mailer, which sends nothing and says so, so the Registrar copies the message. Real sending needs a provider and a sender address, which is the owner's decision; nothing here picks one. If a mailer does send, the link is not shown to the Registrar at all.
- **Record of what happened.** Migration 0020 adds `invitedBy` and `delivery` (shown once, sent) to `invitation`. No new table.
- **Not changed.** Claim, activation and the operator command work as before (the command stays as a fallback).

## Paths touched
Portal lane only: `identity/invitations.ts`, `identity/sql/0020_*`, `identity/migrate.ts`, `portal/registrar/**`, `portal/mail/**` (new), `portal/copy.ts`, `app/(portal)/portal/registrar/invite/page.tsx` (new), `registrar/page.tsx` (one link), tests, docs.

## Risks
A secret link shown on screen (shown once, client state only, tested not to be stored or listed); inviting the wrong email (Cancel, 72 hours); a record address typed wrongly links a person to the wrong public page (the Registrar sees the address back in the list; the department head still confirms the account).

## Tests
Unit: message text. Integration on a clean portal database: invite, refusals, re-invite revokes, cancel, list statuses, a sending mailer hides the link, the stored row never holds the token. Browser: Registrar invites, the person opens the link and claims, the head of department confirms, the account is active; the Registrar's list shows Used.

## Gate
Local run green; PR open for the lead (portal lane, may be merged by the FP agent per ADR-0027 after CI, fast-forward only); nothing applied to the live portal database. Prediction rows FP23-a to FP23-d.

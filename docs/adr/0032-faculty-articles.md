# ADR-0032 Faculty articles: department review, plain text, published through the bridge

- Status: Proposed (owner idea 2026-11-29; approver rule and scope are defaults for the owner to change)
- Context: The owner wants faculty to write articles for the university. Articles are public writing under the university's name, unlike profile fields. The portal already has department review, a publish bridge to the public site, and a Registrar fallback pattern.
- Decision: (1) Articles live in the portal database (`article`, `article_published`, `article_review`, `article_sync`; migration 0022). (2) Department reviewers approve; the Registrar's office decides where a department has no active reviewer, logged as fallback. (3) Plain text only, English or Urdu, so nothing needs sanitising for markup. (4) Authors need an active account, a department and a linked public page. (5) Publish and unpublish are one signed bridge message of a new kind, `article`, over the existing endpoint and secret. (6) The public side (Articles collection, pages, receiver) is the lead's; this ADR does not touch the CMS schema.
- Three-in, two-out (rule 9): no dependency. It reuses the reviewer role, the bridge and the notification digest, and removes the need to ask the lead to hand-edit articles into the CMS.
- Alternatives: faculty write directly in the CMS (rejected: bypasses review and our access model); one university editor approves everything (kept as a later layer, not a replacement: a department head knows the topic and the person); rich text or Markdown (rejected for now: needs sanitising and a renderer).
- Consequences: Migration 0022 (four tables, notification kinds widened; reversible). Public publishing needs the lead's collection and receiver. Moderation load falls on department reviewers.
- Cost of reversal: low before the site receives anything; after that, unpublish messages can remove everything the portal published.
- Reversal trigger: reviewer load is too high, or the university wants a central editor.
- Owner: the owner (Rizwan). Review date: 2026-12-07.
- Prediction: FP27-a to FP27-d in `docs/predictions.md`.

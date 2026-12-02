# ADR-0034 Chair quarterly access review: attest, record, flag; never change access by itself

- Status: Proposed (owner "go ahead", 2026-12-02; Addendum C section 5.6 asks for it)
- Context: Departure and roles are managed by the Registrar. A chair is the person who knows who still works in the department, but the portal gave them a list and no way to say they had checked it.
- Decision: Each head answers, once per calendar quarter (Pakistan time), "still needed" or "ask the Registrar to look, with a reason" for every other person in their own department. The answer is recorded append-only with a snapshot of what the head saw. The review changes nothing: access is still changed only by the Registrar (roles, mark as left), so one control owns each change and the review cannot be used to remove a colleague. Sending it needs a fresh passkey proof. The head's own access is not in their review (nobody attests their own access); the Registrar sees heads on the Departments screen.
- Three-in, two-out (rule 9): no dependency; one migration (two tables). It lets us remove the "chair access review not built" gap listed in five STATUS entries and the need for a manual spreadsheet outside the system.
- Alternatives: let the head remove roles directly (rejected: two places can change access, and a disagreement between a head and a colleague becomes a removal); a review per person on any date (rejected: no due date, nothing to show a judge or an auditor); email reminders (later; needs the mailer and a notice kind).
- Consequences: Migration 0024 on the portal database, reversible. A department with no head cannot be reviewed; the Departments screen already shows "No active head". Heads see a line on their home page while the review is due.
- Cost of reversal: low (drop two tables, remove a page and a column).
- Reversal trigger: the university wants the head to change access directly, or a different cycle (every six months) or reviewers who are not heads.
- Owner: the owner (Rizwan). Review date: 2026-12-16.
- Prediction: FP30-a to FP30-d in `docs/predictions.md`.

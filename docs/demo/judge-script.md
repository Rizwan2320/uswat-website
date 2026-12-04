# Judge script: the faculty portal in about 12 minutes

Everything in the portal is **Sample**: invented people, invented articles, `@example.invalid` addresses. A banner on every page says so ("Sample portal for demonstration. It is not the university's system and holds no real records."). Say this first, once.

Status of this script: scenes 0 to 6 were followed in a real browser against a database made by `portal-judge-seed.ts`, with a virtual passkey, a local build and a stand-in public site (`docs/evidence/FP29/results-fp29.md`, 23 of 23 checks); scene 4b was followed in a separate browser run (`docs/evidence/FP30/results-fp30.md`, 24 of 24 checks). The **12 minutes is an estimate from the number of steps; no person has timed it**. Rehearse it once with a stopwatch and adjust.

## The accounts

| Role | Email | Used in scene |
|---|---|---|
| Faculty, Physics | `judge.faculty.physics@example.invalid` | 1, 2, 6 |
| Head of department, Physics | `judge.head.physics@example.invalid` | 3, 4b |
| Faculty, Botany | `judge.faculty.botany@example.invalid` | 4 |
| Head of department, Botany | `judge.head.botany@example.invalid` | 4 |
| Registrar | `judge.registrar@example.invalid` | 4b, 5 |

**The password is not in this repository.** The owner chose it when the accounts were made (`PORTAL_JUDGE_PASSWORD`); keep it in a password manager, not in a slide or a chat.

## Before the day

1. **Make the accounts** (owner only, and only on a demo database; the live one needs the owner's say-so, see the seed script's header):
   `PORTAL_DATABASE_URL=… PORTAL_JUDGE_PASSWORD=… PORTAL_JUDGE_CONFIRM=<database name> npx tsx scripts/portal-judge-seed.ts`
   Running it twice changes nothing the second time. It prints how many accounts and articles it made.
2. **Add the passkeys on the demo laptop**, one per account, at least a day before: sign in with the email and the password, press "Add a passkey", save the recovery codes, tick the box. A passkey lives on the device that made it, so the demo laptop must be the one used on the day. Use a separate browser profile per account, or sign out between accounts.
3. **An hour before, run the check:** `PORTAL_ORIGIN=https://<portal address> npx tsx scripts/portal-predemo.ts`. It only reads. It must print `READY`. It also wakes the database, so the first real page is not slow. If it prints `NOT READY`, use the table at the end.
4. **Five minutes before:** sign in once as the Physics head with the passkey, open the review queue, and check that two articles are waiting. Then sign out.
5. Close other tabs. Zoom the browser to 110 percent.

## One thing to know about "Confirm it is you"

Deciding on an article, creating an invitation and similar actions need a passkey proof from the last **10 minutes**. If the page says "Confirm it is you with your passkey first", it is not an error: use the link to the Security page, press "Confirm with my passkey", touch the sensor, and go back. Signing in with the passkey just before a scene also counts. Present it as a feature: a stolen session cannot approve or invite anyone.

## Scenes

### 1. The faculty member's home (1 minute) – Faculty, Physics

Sign in with "Sign in with a passkey".
- Home shows the person's name and what needs doing.
- Open **My records > Articles**. Three examples: one waiting for review, one draft, one published.

Say: "A member of faculty manages their own page here. Nothing they write is public until a colleague approves it."

### 2. Writing an article (3 minutes) – Faculty, Physics

Open the draft "Sample: a first draft about spring water". The fields are shut for a moment while the page gets ready ("Getting the editor ready…"); wait until the note goes, so nothing typed is lost.
- Under the editor a **checklist** says what is missing (title, summary, topic, enough text) and **Send for review** is off.
- Fill the summary and a topic. Type a few paragraphs (or paste the text you prepared). Select a line and press **Subheading**; select two lines and press **Bullets**; select a word and press Ctrl+B.
- Press **Preview**: heading, list and bold text appear as readers will see them. Press **Write** again.
- Point at "Saved 07:07 AM": the work saves itself.
- When the checklist says "Everything needed is here", press **Send for review**. The list shows the notice and the article waits.

Say: "The editor accepts a safe, small set of formatting. No raw HTML can be pasted in, so an article cannot carry a script to the public site."

### 3. The head reads, comments and decides (3 minutes) – Head, Physics

Sign in as the Physics head with the passkey (this also makes the passkey proof fresh). Open **Articles to review**: two are waiting.
- Open "Sample: Rainfall and terrace soils in the Swat valley". It is a first version, so the page says there is nothing to compare it with.
- Press **Comment** under the second paragraph, write "Please name the two terraces you measured." and save. The counter says "1 of 10 comments used".
- Press **Ask for changes**, write a short note, send.
- Open "Sample: a first draft about spring water" (the one just sent in scene 2) and press **Approve**.

Say: "A comment belongs to one paragraph, so the author knows exactly what is meant. Approving freezes the text; what is sent to the public site is exactly what was approved."

### 4. The author sees the comments; the head sees what changed (2 minutes) – Faculty and Head, Botany

Sign in as the Botany author. Open "Sample: Wild plants along the river path".
- The reviewer's note and two comments sit **directly under the paragraphs** they are about.
- Open **Version history**: the versions sent and the decisions.
- Add a sentence at the end, save, **Send for review**.

Sign in as the Botany head and open the review queue and the article: **What changed** shows the new words marked as added, against the version that was returned.

Say: "The head does not have to re-read the whole article. They see the difference."

### 4b. Optional: the quarterly access review (2 minutes) – Head, Physics, then Registrar

Use it if there is time; it shows a control a security judge will ask about. It needs the Physics head to have a fresh passkey proof (see above).
- Signed in as the Physics head, open **Duties > My department**, then **Do the quarterly access review** (or the **Quarterly access review** tile on the home page). The home page already says "Your access review for Q4 2026 is not done yet." until it is done.
- One person is listed (the Physics author), with account state, roles, delegations, passkeys and last sign-in. The head is not on the list: nobody answers for their own access.
- Choose **Ask the Registrar to look**, write a reason ("Please check this person still needs access."), press **Send the review**. The page then says who did it and when. It cannot be sent twice in the same quarter.
- Sign in as the Registrar. **Duties > Registrar**, then **Departments, heads and reviewers**, has an **Access review** column: Physics is done, the others say "Not done". Open Physics: the flagged person and the reason are listed.

Say: "A review changes nobody's access. The head says what they know; the Registrar acts. Each person's access is changed in one place only."

### 5. The Registrar's office (2 minutes) – Registrar

Sign in as the Registrar. Open **Duties > Registrar**, then **Departments, heads and reviewers**: 27 departments, who heads each, how many people, how many waiting. Two have a head; the rest say "No active head", and for those the Registrar confirms new accounts.
- Open **Invite someone**. Fill name, email, public page address (`sample-person-02`) and department Physics, press **Create the invitation**.
- The invitation text appears **once**, with a single-use link that lasts 72 hours. No email is sent from the demonstration; say so.

Say: "Accounts are not open to the public. Each one begins with an invitation, and the head of the department confirms the person."

### 6. Safety (1 minute) – Faculty, Physics, then a private window

- Open **Security**: passkeys, recovery codes, recent sign-in events, "Sign out of every device".
- In a private window, paste the address of the review queue or of any article: you are sent to sign-in. A visitor who is not signed in sees nothing.

### 7. Only if: the article on the public site (1 minute)

Only if the lead has deployed the public Articles pages **and** the owner has set the bridge address and secret on both sites (see `docs/handoff/articles-lead-spec.md`): open the public page for "Sample: a first draft about spring water". If any of that is not done, skip this scene and say instead: "Approval sends a signed message to the public site; I have shown it working against a test copy of the public site." Do not show an address that is not live.

## If it fails

| What you see | What it means | What to do |
|---|---|---|
| The check says `NOT READY` and names "Portal is on and reaches its database" with 404 | The portal is switched off on that address | The owner sets `PORTAL_ENABLED=true` and redeploys |
| Same check, 503 | The database did not answer (Neon may be waking) | Run the check again after a minute; if it still fails, the owner checks the database |
| First page takes 5 to 10 seconds | The database was asleep | Run the check once more before going on; it is quick afterwards |
| "Confirm it is you with your passkey first" | The 10-minute proof has run out | Security page, "Confirm with my passkey", go back |
| Passkey prompt does not appear | The passkey was made on another device or browser profile | Use the email and password ("Sign in with password"), then add a passkey on this device (it takes one minute) |
| "Too many attempts" | Sign-in limit protects the accounts | Wait a few minutes; do not try other accounts to get round it |
| "Confirm it is you" shows on the review page and Send is off | Same 10-minute proof | Security page, confirm, come back |
| The queue is empty | Scene 2 was skipped, or the seed was not run | Run scene 2, or ask the owner to run the seed again (safe to repeat) |
| The author's list says "The website did not accept it yet" after an approval | The public site did not answer | Say it will be sent again; the article is still approved. Move on |

## What not to claim

- The portal is a prototype with Sample data. Do not say it holds real records.
- Passkeys and the review flow are real working code; the email sender is not set up (no domain yet), so invitations are copied by hand.
- Do not say articles are live on the public site unless scene 7 worked.

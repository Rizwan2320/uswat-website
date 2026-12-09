# Editor guide (draft)

For staff who write and publish content in the University of Swat CMS. Plain words, no code. **Draft status:** written from how the system behaves in tests. It has **not** been tried by real non-technical staff yet (requirement CMS-15), so expect to correct it after that session.

## What you can do, by role

| Role | What you can do |
| --- | --- |
| Contributor | Start a draft. You can see and change only your own drafts. |
| Editor | Write and edit content for your office, and send it for review. You cannot publish, except as a coordinator (below). A **programme coordinator** is an Editor with programmes assigned: they edit only those programmes (not the department page, not other programmes) and send them to the head of the department. When the head has approved and verified the programme, the coordinator presses **Publish** on it themselves; that is the only thing a coordinator can publish. A coordinator also takes their own live programme page offline (a question asks first); the head of the department does not take a programme page offline, only the department page. The platform admin and site manager still can. |
| Approver | Review content for your office, approve it, mark it as verified, and publish it. Also the only role (with site manager and platform admin) who can change an image after it is uploaded and record its rights. As head of an office you also manage your own team (see below). A **head of department** (an Approver whose office is the department) reviews the department page and all its programmes, and publishes the department's pages themselves, without sending them to anyone. |
| Site manager | Everything an approver does for all offices, plus menus, redirects and forms. |
| Platform admin | Everything, plus user accounts. |
| Auditor | Read content and the audit log. Cannot change anything. |

### What you see on an item, by role (since slice 3aa)

A coloured line at the top of every item says in plain words where it stands and what happens next. Under it are only the buttons your role may use. You will not see a button that would be refused because of your role. The rules themselves have not changed.

| Role | On a draft | On an item In review | On an Approved item | On a live item |
| --- | --- | --- | --- | --- |
| Contributor | Own drafts only; they save by themselves. The line says to ask an editor to send it. | Read only | Read only | Read only |
| Editor | Drafts save by themselves. **Send for review** | Read only ("Waiting for the approver"). Changing it sends it back to Draft. | Read only | Changes save as a new draft and go through review again |
| Approver (own office) | Someone else's draft: nothing to approve yet (it appears under Waiting for review once the author sends it). Your own draft: **Send for review** only. | **Approve**, **Send back**, **Mark verified** | **Publish changes** and **Send back** | **Publish changes** |
| Site manager | As approver, for every office except High impact items | As approver | As approver | As approver |
| Platform admin | As approver, for everything | As approver | As approver | As approver |
| Auditor | Read only | Read only | Read only | Read only |

**Send back** asks the approver to type what the editor must fix; it cannot be empty. The editor sees it on the item ("Sent back: ...") and under **Sent back to me**, and it clears when the editor sends the item for review again. The note is a convenience on screen, not a rule: the system does not refuse a send-back without one if it is done by another route.

**Nobody approves their own work (since phase 3), except a platform admin.** If you created an item you cannot approve it; send it for review and another approver does it. The server refuses it too. A platform admin looks after the main pages alone, so an admin approves and publishes their own items (Mark verified, Approve, Publish); every step is in the audit log. Items brought in by the importer have no author, so an approver may approve those.

**Publish changes** now sits inside the coloured status box, next to the other steps, and only appears for roles that may publish and only once the item is Approved (or already live). There is no Publish button at the top of the screen.

**Publish changes** only appears for roles that may publish. Editors and contributors never see it. If an item belongs to another office, an editor or approver sees it read only. Nobody sees two people's work at once without warning: if a colleague had the item open a moment ago, Payload asks whether to **Take over**.

## Back and Sign out

On every screen, under the coloured bar at the top, there is a **Back** button and **Sign out** at the right. Back goes one step back, or up to the list when you opened the screen directly. They are always visible, also on a phone, where the side menu is folded away. Back is not shown on the dashboard or the sign-in screens.

## Which page is mine?

Above the coloured status box on every page there is one line saying what you are editing and why you may change it, for example "This is your department page: Department of Physics" or "You are editing a programme you coordinate: BS Physics". If the page is not yours, the box says you can look but not change it, and there is no such line.

Your bar at the very top names you: a head of department sees "You are the head of Department of Physics", a coordinator sees the programmes they look after.

## What you control on your department or programme page

Your own page is one click away: the top of the left menu says "Your department page" (head) or "Your programme page" (coordinator) and links straight to it. The same page, with all its parts, is on your dashboard as "Edit the whole page". A head's dashboard lists only the department page; programme pages belong to their coordinators and reach the head through the review tray. "Home page content" is the web team's and is not in the menu of heads or coordinators.

**Alumni.** The "Alumni" part of your page (department or programme) is where you show graduates and their work: name, year, kind of work, a one-line headline, a short summary, and optionally a photograph (only with the person's consent) and a link to the work. Add up to 6. While the part is empty the page shows example entries marked "Sample"; once you add one, only yours show.

**News, notices and events.** They stay in the left menu. Each has a Department and a Programme box in the side column. When you are a head of department, a new item gets your department filled in; when you coordinate one programme, it gets your programme and its department. Change or clear them if the item is for something else. The department page shows the items for the department and for its programmes; a programme page shows its own items and the ones for the whole department. An item with neither box set is university-wide and does not appear on these pages (unless it carries the department's tag).

A head of department's menu leaves out the lists that belong to the central offices (site pages, jobs, tenders, merit lists, colleges, contact directory, faculties, offices, campuses). They are only hidden from the menu.

Each page you look after shows, on your dashboard, a link to the live page (once it is live) and a list of its **parts**, each marked filled or empty with how many rows it has. An empty part is not an error: the page then shows the standard text the university template provides for it. Fill a part and your text replaces the standard text for that part only, so one edit never changes anything else on the page.

- **Head of department:** the introduction, about, vision, mission, highlights, labs, research areas, careers, student life, questions and the two pictures of your department page. Programme pages are looked after by their coordinators; you review them from your tray (your access to edit them is unchanged). You also add programmes and create coordinator accounts.
- **Coordinator:** the summary, about, learning outcomes, why study it, tracks, skills, curriculum by semester, careers, questions and pictures of your own programme only.
- **Page layout (yours to change):** the order of the sections on your page, which sections show, and sections of your own (text, a picture, or up to four cards). On your dashboard, the **Page layout** link takes you to it. Leave the list empty for the standard page. Once you add rows the list is the whole page below the banner: a section you do not list is hidden, so add every section you want. A change goes through the same review and publish steps as the rest of your page. The hero banner, the call to apply and the articles strip stay where they are.
- **Nobody edits in the CMS:** the headings of the standard sections, the colours, the banner artwork and the Urdu interface words. They are the same on every department so the university looks like one place.
- **Worked out for you:** programme cards, counts, the people list and news. Change the source record (a programme, a person, a news item), not the page.
- **Facts need a source:** level, duration, eligibility and similar facts must carry a source link and are checked before they go live.
- **Not shown yet:** the tagline (both pages) and the department's location and office hours can be typed in but the public page does not show them yet. The form says so.

When you fill a section the whole section is yours: if you add one lab, the page shows your one lab, not the old five plus yours. On the preview site the parts already hold the text the page shows, so you start from what is live. For the real site the lead decides when to fill them. Emptying a section brings the standard text back.

## Your dashboard

After you sign in, the first page shows what needs you. Click any title to open it.

- **Sent back to me** (editors, contributors): your approver sent these back with a reason. The reason is on the item. Fix it and press **Send for review** again.
- **My drafts:** things you started and have not sent for review.
- **I sent for review** (editors, contributors): waiting for your approver.
- **Waiting for review** (approvers, shown first): items sent for review, drafts brought in by the importer, and live items past their review date.
- **Expiring soon:** items that end within 14 days.
- **Needs a fresh check** (approvers): live items whose review date has passed. Check the facts, then set **Fact-check** to **Verified** again.
- **Images without alt text** (approvers): add a short description.

## The five everyday tasks

### 1. Write a notice
1. Open **Notices**, then **Create new**.
2. Fill in the title and the text. Open the **Ownership and approval** panel on the right. **Owner office** is filled in with your office. Fill in **Source of the facts** (the document or web page the facts come from). Both are needed before publishing.
3. Your work **saves by itself** about a second after you stop typing (the page shows when it last saved). There is no Save button for notices and pages. Nothing is public yet.

### 2. Edit an existing page
Open **Pages**, pick the page and change it; it saves by itself as a draft. The public page does not change until an approver publishes your edit. You can restore an older version from the **Versions** tab.

### 3. Add an image
1. In a page or notice, choose an image, or open **Media** and upload one (JPEG, PNG, WebP or AVIF). The rule allows up to 8 MB, but on the online demo keep images under 4 MB: the host refuses anything bigger in one go (ADR-0014).
2. **Alt text is required.** Write what the picture shows in one short sentence, for someone who cannot see it. Do not start with "image of".
3. You cannot record the image's rights yourself. An approver does that. An image with unknown rights cannot appear on a published page.
4. If the same file is already in the library, the system tells you which one to use.

### 4. Schedule a notice
1. In the **Ownership and approval** panel set **Go live on** (and **Take down on** if it should end by itself).
2. Send it for review. An approver approves it and sets **Fact-check** to **Verified**.
3. After that, the system publishes it by itself at the set time. The check runs once an hour, so it goes live within about an hour after the time you set, not to the minute.
4. Jobs, tenders and events cannot leave Draft without a **Take down on** date.

### 5. Send for review
Press **Send for review** in the coloured line at the top of the item. It saves by itself and the line changes to "Sent. Your approver sees it under Waiting for review." It appears in your approver's **Waiting for review** list. If an approver sends it back, it returns to **Draft** with your changes kept.

## If the system will not let you publish

The message names the problem. The common ones:

| Message | What to do |
| --- | --- |
| Image has no alt text | Open the image in **Media** and write it, or ask an approver. |
| Image has no recorded rights status | Ask an approver to record the rights. |
| Heading jumps from level 2 to level 4 | Use the next level down (2, then 3). The page title is level 1, so start at 2. |
| A link reads "click here" | Say where the link goes, for example "Read the fee schedule". |
| Fact-check is not Verified | Only an approver can verify it (with its source) and publish it. |
| Fill in "Check again by" | High impact items (fees, admissions, deadlines, legal notices) need a re-check date before they can be published. |
| Fill in Owner office / "Source of the facts" | These two boxes in **Ownership and approval** are needed before publishing. |
| Needs a "Take down on" date | Notices and similar items must say when they stop being shown. |

Editors and contributors do not see **Publish changes**; only roles that may publish do. If a step is refused, the message above appears next to it and the item stays where it was. Your work always saves as a draft, even with these problems. They only stop **publishing**.

## If you are the head of an office: your team

As an approver you can add and manage the **Editors and Contributors of your own office**, under **Users** in the menu. You see only your own team there, not the whole staff list.

- **Add a person:** Users, Create New. Give a name, an email and a first password, and tell the person the password yourself (there is no email invitation yet); they can change it from their own account. Leave the role as Contributor or pick Editor. If you hold one office, it is filled in for you; if you hold more than one, choose which.
- **Make a head of department (platform admin):** first create the department (Departments, Create New: its name becomes its office, nothing to type) and **publish it** (a head cannot open a draft the admin has not sent on; publishing needs the source link). Then open your dashboard: the **Heads of department** table lists every department with its head, or a red **No head yet**. Press **Create head account** on that row. The new-account form opens already filled in (role Approver, the department as office) and a box at the top says in words which page this account opens, for example "Head of Department of Physics. This account opens: Department of Physics". Add the name, email and first password, save, and tell the person the password. A department still in draft shows a warning in that box before you save. To give a department a second head, press **Add another head** on the same row.
- **Add a programme (head of a department):** Programmes, Create New, choose your department. It starts as a draft in your office; you publish it yourself. You cannot put it under another office's department.
- **Make a programme coordinator (head of a department):** open your dashboard. **Coordinators of your programmes** lists each programme of your department with its coordinator, or **No coordinator yet**. Press **Create coordinator account** on that row: the form opens already filled in (role Editor, your department's office, that programme). Add the name, email and first password and save. The person then sees and edits only that programme. You can choose only programmes of your own department; the platform admin can choose any. A coordinator's office always follows the programme, so they appear in your team list even if you leave the office empty.
- **Change a role:** open the person and switch between Editor and Contributor.
- **Take your office off a person:** remove it from their list of offices. A person must keep at least one office; to remove someone completely, delete their account. You can delete an account only if the person works for none but your offices.
- **What you cannot do:** make anyone an Approver, Site Manager or Admin; give or take an office that is not yours; touch anyone outside your office; change anyone's name, email or password (ask the IT Directorate); change your own role or offices.
- **Every dashboard says which page it is for.** A head sees "Head of department dashboard" with the department's name as the heading. A coordinator sees "Programme coordinator dashboard" with the programme's name and "Department: ..." under it, and the bar at the top says "You are the coordinator of BS Physics (Department of Physics)". An account with no department or programme linked says so and tells you who to ask. The dashboard is the first screen after signing in; its first block links to the page.
- Every one of these actions is recorded with your name.

## Who makes which account

| Account | Made by |
| --- | --- |
| Platform admin | The first account ever created; after that, another platform admin. |
| Site manager, Approver (including a head of department), Auditor | The platform admin (IT Directorate), who sets the offices. A head of department gets the department's office, as shown on the department record. |
| Editor, Contributor, programme coordinator | The head of the department or office, for their own team (see above), or the platform admin. |

Nobody can register themselves. Whoever creates an account sets the first password and tells the person; there is no invitation email yet.

## What is recorded

Every create, change, publish and delete is written to the audit log with who did it and when. Nobody can switch that off, including administrators.

## Preview a page before it goes live

On a page or post, two buttons sit beside **Publish changes**: the **eye** (Live Preview, shows the page next to the form and updates as you type) and the **arrow** (opens the draft in a new tab). You see the newest draft only for pages your office owns, or that you created. For another office's page you see the page as the public sees it. Close the preview tab when you finish on a shared computer. Notices, events, jobs and tenders cannot be previewed yet.

## "Untitled" drafts

Opening **Create New** saves an empty draft straight away. If you start something and leave without a title, it shows on your dashboard as **Untitled (started ...)**. Open it to finish it, or delete it: open the draft, use the **...** menu beside the title, and choose **Delete**.

## Archive and Restore

On a **live** page the status box has **Take offline** and **Archive**. They differ:

- **Take offline** puts the page back to a draft. It needs approval again before it returns. A programme's coordinator does this for their own programme.
- **Archive** takes the page off the website and keeps it on record, as it was. It is for a head of department (not on a programme page), a site manager (not on High impact items) and a platform admin. A coordinator does not see Archive.

An archived page shows **Restore** to the head of the office that owns it and to the platform admin only. Restore puts the page back on the website exactly as it was archived; the usual checks run again (verified, source, owner office, and a review date for High impact items), and if one fails the message says which. Both buttons ask "are you sure" first; press Escape or Cancel to leave without changing anything.

## Deleting

You can delete a **draft that was never published**, if it belongs to your office (a contributor can delete only drafts they started). Nothing public is lost, because the public never saw it.

Anything that has been sent for review, approved, published or archived cannot be deleted by editors, approvers or contributors. To remove something that was published, a head of department, site manager or platform admin presses **Archive** in the status box (see "Archive and Restore" below); an editor asks them to. (it then leaves the public pages and search), or ask a platform administrator to delete it. Site managers can delete these too, except High impact items.

Nobody can delete an item that other items still use. For example, a department that people or programmes point to cannot be deleted; the message says how many of what. Remove those links first, or archive the item instead.

Only a platform admin can create a new department; if one is missing, ask the platform admin. A **head of department** can create a new programme (Programmes, then Create New): choose the department, which must be one of your own office, and it starts as a draft you can publish yourself. Everyone else asks the head or the platform admin. Once a department or programme exists, editors and approvers of its office edit and publish its content as usual.

The **Delete** button can appear on items you are not allowed to delete. The system refuses the delete and says why; nothing is removed.

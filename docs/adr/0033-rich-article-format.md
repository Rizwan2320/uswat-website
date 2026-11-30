# ADR-0033 Articles use a safe Markdown subset that becomes a typed block tree

- Status: Accepted (owner request 2026-11-30: a richer, more robust editor). Supersedes the plain-text part of ADR-0032 (decision 3).
- Context: ADR-0032 chose plain text so nothing needed sanitising. The owner wants a feature-rich editor and the final round judges every feature. Rich writing needs headings, emphasis, links and lists. The public site is the lead's and must never receive markup it has to trust.
- Decision: (1) Authors write markup-v1, a small Markdown subset (paragraphs, `##` and `###`, bold, italic, http and https links, lists, quotes); no raw HTML, images, tables or code. (2) A pure parser turns the text into a typed block tree; the portal validates the tree with an allow-list and sends the tree (`blocks`) with the markup source (`body`). (3) The public site renders `blocks` with plain elements and never parses the markup or sets raw HTML. (4) The editor is a textarea with a toolbar and a live preview from the same renderer, not a third-party rich-text widget.
- Three-in, two-out (rule 9): no dependency. It removes the plain-text limit and the need for the lead to build a Markdown renderer or a sanitiser: the lead renders a fixed set of block types.
- Alternatives: a rich-text library such as TipTap (rejected: a large dependency, HTML output to sanitise, hard to audit); Markdown rendered to HTML on the public site (rejected: needs a sanitiser on the lead's side, and any gap is a script on a university page); keep plain text (rejected by the owner).
- Consequences: Links are the one way an author can put an outside address on a university page; they are http and https only, shown with `rel="noopener noreferrer nofollow"`, and reviewed like any other text. Old plain-text articles stay valid. The parser is a security surface and carries hostile-input tests.
- Cost of reversal: low. The source text is kept, so the format can be tightened or loosened without losing writing.
- Reversal trigger: a parser bug that lets markup through; or the owner wants images (a new decision with the lead).
- Owner: the owner (Rizwan). Review date: 2026-12-14.
- Prediction: FP28-a to FP28-c in `docs/predictions.md`.

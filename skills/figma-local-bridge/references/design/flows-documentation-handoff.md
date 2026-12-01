# Flows, documentation and handoff

How to lay out work in a Figma file so a reviewer understands it in one look and a developer can build it without asking.

## Contents
1. File and page structure
2. Flow boards
3. Screen naming and codes
4. Arrows and triggers
5. Annotations
6. States and variants of screens
7. Prototyping
8. Developer handoff
9. Versions, archives and change notes

## 1. File and page structure

- **Pages by purpose:** Cover → Foundations / Design system → Components (if local) → one page per product area or flow → Explorations / Brainstorm → Archive.
- **One page per flow family** when flows are large; otherwise sections per flow on one page.
- **Sections** (Figma's section node) group a flow; resize them to fit content; give each a title that matches the flow name.
- **Cover** (optional): product, version/date, status (Exploring / In review / Ready for dev), owner.
- **Archive, do not delete:** superseded versions move to an Archive page or an "Old" section with a date, so reviewers can compare.
- **Respect the user's work:** never move, rename or delete frames you were not asked to touch; when layers you expected are missing, ask before restoring.

## 2. Flow boards

- Screens left to right in step order, same top edge (y), even gaps (80–160 px; leave room for arrow labels).
- **Branches** (errors, alternatives) go below the step they branch from, aligned to it.
- **Rows** for separate scenarios or user types, each with a row title on the left.
- **Group header** above each flow: title, one-line goal, entry point, and a legend if arrows have colours.
- Keep a consistent device frame size across a flow (the file's standard, e.g. 375 × 812 or 390 × 844); long scroll screens extend downward, not wider.
- A screen that appears in several flows is referenced (an instance or a small "see P-04" note), not duplicated with drift.

## 3. Screen naming and codes

- Frame name = `<CODE> <Short name>` e.g. `P-01 Chọn gói`, `P-04b Lịch sử thanh toán`, `CL-03 Tải chứng từ`.
- Codes: a flow prefix (2–3 letters) + step number; variants of the same step get a letter (`P-04`, `P-04b`); error and empty states get a suffix (`P-02 / Lỗi`, `P-05 / Trống`).
- The code also appears in a small label above the frame (outside the device) for reviewers, and in comments and tickets.
- Layer names inside screens follow component roles (`Header`, `Section/Benefits`, `CTA`), not "Frame 123".

## 4. Arrows and triggers

- Arrows connect the **trigger element** (the button or row tapped) to the destination screen, not frame-to-frame centres.
- Each arrow has a short label with the trigger text or condition ("Chạm Tiếp tục", "Nếu OTP sai", "Sau 60 giây").
- One arrow style for the happy path, one (e.g. dashed or a warning colour) for errors and alternatives; explain in a legend.
- Route arrows with right angles and avoid crossing screens; when a destination is far, use a reference label instead of a long arrow.
- If the file uses FigJam-style connectors or a helper script for arrows, keep them consistent across the page.

## 5. Annotations

Annotate what the canvas cannot show:
- **Behaviour:** what happens on tap, validation rules, conditions for showing an element, default values, sorting.
- **Data:** where a value comes from (API field or business rule), formats, limits, examples of long values.
- **Business rules:** eligibility, pricing logic, status transitions, time limits.
- **Platform differences:** iOS vs Android behaviour when they differ.
- **Open questions and assumptions:** marked clearly (a distinct colour or a "Câu hỏi" tag) so they are not mistaken for decisions.

Format: Figma annotations (Dev Mode) where the team uses them, otherwise numbered note cards next to the screen with a matching number badge on the element. Keep notes short; one fact per line.

## 6. States and variants of screens

- Show each screen's states next to it (below or as a small row): default, loading, empty, error, filled, success, disabled, long content.
- When a state differs only in one component, show just that component state with a note instead of duplicating the whole screen.
- A **states matrix** for complex screens: rows = conditions (new user, has policies, expired, offline), columns = what changes.

## 7. Prototyping

- Prototype the flows that need to be felt (navigation, sheets, form progression); not every screen.
- Starting point named after the flow; interactions on the real trigger elements; transitions that match the platform (push for drill-down, slide up for sheets/modals, dissolve for state changes).
- Overlays for sheets, dialogs and menus with the correct position (bottom for sheets, centre for dialogs) and background dim.
- Keep prototype connections tidy; a broken or dead-end link is a bug.

## 8. Developer handoff

- Mark finished frames or sections **Ready for dev**; anything not marked is work in progress.
- Everything built from DS components and tokens, so Dev Mode shows variable names, not raw values. Raw values are listed in the handoff note as deliberate exceptions.
- Specify responsive behaviour: what stretches (FILL), what hugs, min/max widths, what happens on small and large phones, text wrapping and truncation rules.
- Export settings on assets that must be exported (icons as SVG, images at 1x/2x/3x or as the platform needs); illustrations and logos named clearly.
- Link components to code (dev resources / Code Connect) when the team has a component library.
- A handoff note per flow: scope, business rules, edge cases covered, open questions, changes since the last handoff.

## 9. Versions, archives and change notes

- Before a redesign, duplicate the original to the archive with a date in the name.
- After changes requested in review, add a short change note (what changed, why, date) on the flow header or in a "Changelog" section.
- Name file versions at milestones (Figma version history) e.g. "Review 1 – 01/12/2026".

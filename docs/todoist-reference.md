# Todoist UI reference

Observed in the Todoist web app on 2026-12-10. Read-only survey used to match Stash's behavior.

## Task row

- Hover icons on the right: Edit, Date, Comment, More actions (•••). A drag handle shows on the left.
- Right-click opens the same menu as •••.
- Meta line: due date (red when overdue, ↻ for recurring), sub-task count, project name with `#` on the right in cross-project views.
- Checkbox ring color follows priority.

### Task ••• / context menu

- Add task above, Add task below
- Edit (⌘E): inline edit in the list
- Date (T): Today, Tomorrow, This weekend, Next week, No date, ••• (full date picker)
- Priority (Y): P1, P2, P3, P4 flags
- Deadline (D, paid), Reminders
- Move to… (V): project picker
- Duplicate
- Copy ›: Copy link to task, Copy as text
- Task Helper › (AI)
- Delete (⌘⌫)

## Date picker

- Text field at top with the current date, accepting natural language.
- Quick options with weekday hints: Today (Thu), Tomorrow (Fri), This weekend (Sat), Next week (Mon 14 Dec), No date.
- Scrollable month calendar with prev/next month.
- Time button: Time field and Duration (paid), with Cancel/Save.
- Repeat button: Every day, Every week on <weekday>, Every weekday (Mon–Fri), Every month on the <nth>, Every year on <date>, Custom….
- Custom repeat dialog: Based on (Scheduled date / Completed date), Every <n> <Day|Week|Month|Year>, Ends (Never / On date, inclusive), Cancel/Save.

## Add task editor (inline and Quick Add)

- Task name field with inline token highlighting.
- Chips: + (more), Date, Project.
- + menu: Extract tasks…, Description, Labels, Deadline (paid), Location (paid), Reminders, Priority, Attachment, Add extension…, Customize Quick Add.
- Project chip opens a searchable picker: Inbox, then My Projects with a checkmark on the current one.
- Close (✕) and Submit buttons.

## Task view (modal, URL becomes /app/task/<slug>)

- Header: `# Project` breadcrumb, previous/next chevrons, •••, close.
- Main: checkbox and title, Description, + Add sub-task, Comment box.
- Right column: Project, Date, Deadline (paid), Priority, Labels, Reminders, Location (paid).
- ••• menu: "Added on <date · time>", Duplicate, Copy ›, Add comments via email, View activity, Print, Task Helper ›, Delete.

## Project

- Header: Share, Display, Comments, •••.
- Display menu:
  - Layout: List, Board, Calendar (paid), Table
  - Completed tasks toggle
  - Sort: Grouping (None, Date, Date added, Deadline, Priority, Label) and Sorting (Manual, Name, Date, Date added, Deadline, Priority)
  - Filter: Date (All, Today, This week, Next 7 days, This month, Next 30 days, No date), Created, Priority, Label
- ••• menu (header and sidebar hover): Add project above, Add project below, Edit, Add to favorites, Add section (S), Share, Copy link to project, Project actions › (Move, Duplicate), Save as template, Apply a template, Comments (C), View activity, Manage extensions ›, Import & export ›, Archive, Delete.
- "Add description" under the project title.
- "+ Add task" row at the bottom of the list.

## Sidebar

- Account menu, notifications, collapse toggle.
- Add task (with voice icon), Search, Inbox, Today, Upcoming, Filters & Labels, Reporting.
- Favorites section.
- My Projects heading with a "USED: 5/5" badge. Hover shows + (Add project, Browse templates) and a collapse chevron.
- Project rows show active task counts. Hover shows •••.

## Upcoming

- Month picker ("December 2026 ▾"), week strip (Mon–Sun with today highlighted), ‹ Today › navigation.
- Overdue section with a "Reschedule" link.
- Display: Layout (List, Board, Calendar, Table), Completed tasks, Sorting (Smart), Filter (Assignee, Created, Priority, Label).

## Reporting

- "Reporting: My completed tasks ▾" with filters for workspace, project, person, event type (Completed tasks), date range, and Export.

## Theme and visual details

- Settings → Theme: "Sync theme" toggle, Appearance (Light / Dark / System), and 7 colour themes that tint the accent and sidebar.
- Font: system UI stack, 13px base, task titles 14px/21px, due line 12px, view title 24px bold, sidebar headings 14px semibold.
- Sidebar 280px. Nav rows are 34px with a 6px radius, a 24px outline icon and a count on the right. The selected row uses a tinted fill and accent text.
- Task rows have a 1px divider. The 18px circle checkbox is grey for P4 and has a 2px coloured border with a light fill for P1 to P3. The due line has a calendar icon, and the project name is right-aligned with a # or inbox icon.
- Due colours: overdue red, today green, tomorrow orange, this week purple, later grey.
- Top bar: Display (with an icon and a change count) and ••• on the right. The title row below has a view icon, and Today shows an "N tasks" line.
- Colour tokens:

| Token | Light | Dark |
|---|---|---|
| Background | #fff | #1f1f1f |
| Sidebar | #fcfaf8 | #262626 |
| Raised | #fff / #fafafa | #282828 / #333 |
| Text | #202020 / #666 / #999 | #fff / #ccc / #808080 |
| Divider | #eee | #3d3d3d |
| Nav hover | #f2efed | #322f2a |
| Nav selected | #ffefe5, text #a81f00 | #472525, text #f07f75 |
| Accent | #dc4c3e | #de4c4a |

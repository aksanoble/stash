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

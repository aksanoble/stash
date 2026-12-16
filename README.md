<p align="center">
  <a href="https://github.com/aksanoble/stash/releases/latest"><img src="public/logo.svg" width="96" height="96" alt="Download Stash" /></a>
</p>

<h1 align="center">Stash</h1>

<p align="center">
  <b>An open-source Todoist alternative for the desktop.</b><br />
  Quick add from anywhere, natural-language dates, recurring tasks, projects and filters.<br />
  Your tasks live on your device and sync through your own Google Drive. No account, and no server ever holds your tasks.
</p>

<p align="center">
  <a href="https://stash.kanthi.io">Website</a> ·
  <a href="#download">Download</a> ·
  <a href="#features">Features</a> ·
  <a href="#import-from-todoist">Import from Todoist</a>
</p>

<p align="center">
  <img src="docs/images/stash-dark.png" alt="Stash Today view in dark mode" width="900" />
</p>

## Download

**[Download Stash for Mac](https://github.com/aksanoble/stash/releases/latest)**. Get the `.dmg` from the latest release. It runs on Apple silicon and Intel Macs with macOS 11 or later.

1. Open the `.dmg` and drag Stash into Applications.
2. Open Stash from Applications.

### If macOS says "Stash.app" Not Opened

The first time, macOS shows **"Stash.app" Not Opened. Apple could not verify "Stash.app" is free of malware…** To open it:

1. Click **Done**. Don't click Move to Bin.
2. Open **System Settings → Privacy & Security** and scroll to the bottom.
3. Next to **"Stash.app" was blocked to protect your Mac**, click **Open Anyway**.
4. Click **Open Anyway** again and enter your Mac password.

You only do this once, and updates install without it. If the button isn't there, open Stash again and go back to System Settings; macOS only shows it for a while after a blocked launch.

Or run this in Terminal, which removes the "downloaded from the internet" flag on Stash only:

```sh
xattr -dr com.apple.quarantine /Applications/Stash.app
```

macOS shows the warning because Stash isn't signed with a paid Apple certificate yet. Every release is built from this repository by GitHub Actions.

Stash updates itself. It checks for new versions in the background, and a **Restart to update** button appears in the sidebar when one is ready.

## Why Stash

- **Local-first.** Everything is stored on your device and works offline. Sync is optional.
- **Your Drive, not ours.** Sync uses a hidden app folder in your own Google Drive. Stash can't see your other files, and there is no Stash server holding your data.
- **Familiar.** If you know Todoist, you already know Stash: Inbox, Today, Upcoming, projects, priorities p1–p4 and filters.
- **Free and MIT licensed.**

## Features

<p align="center">
  <img src="docs/images/quick-add.gif" alt="Adding a task to Stash with quick add while in another app" width="800" />
</p>

- **Global quick add.** Press <kbd>Ctrl</kbd> <kbd>Option</kbd> <kbd>Space</kbd> in any app, type a task, press Enter.
- **Natural-language input.** `Pay rent every 1st #Home p1` sets the project, priority and a monthly due date as you type.
- **Dates the way you say them.** Today, tomorrow, next week, in 3 days, every weekday, every other Friday, every last day of the month.
- **Recurring tasks** that repeat from the due date or from when you complete them.
- **Inbox, Today, Upcoming** views, with overdue tasks grouped on top.
- **Projects** with colours, favourites, archive and delete.
- **Filters** such as `today | overdue`, `p1`, `#Work & no date` and `recurring`.
- **Display options.** Group and sort by date, priority, date added or name.
- **Search**, including completed tasks.
- **Reporting** on tasks completed over time.
- **Light and dark themes** with accent colours.
- **Sync across devices** through Google Drive, merged field by field so offline edits on two machines don't overwrite each other.
- **Import from Todoist**, including projects, tasks, recurrence and filters.

<p align="center">
  <img src="docs/images/stash-light.png" alt="Stash Today view in light mode" width="900" />
</p>

## How sync works

Each device keeps a full copy of your tasks in a local database. When sync is on, each device writes one compressed file, `device-<id>.json`, to the Google Drive app data folder and replaces it when something changes. Other devices download the files that changed and merge them field by field using hybrid logical clocks. Deleted items are kept as tombstones so deletes reach every device.

Stash only asks for the `drive.appdata` scope. It can't read or change any other file in your Drive.

## Import from Todoist

In Stash, open the menu, choose **Import from Todoist** and paste your Todoist API token (Todoist → Settings → Integrations → Developer). Stash copies your projects, active tasks, recurring dates and filters. It only reads from Todoist, and the token isn't saved.

To import from the command line instead, use the script in this repository:

1. Save a Todoist API token (Todoist → Settings → Integrations → Developer) to `~/.config/stash/todoist-token`.
2. Sign in to Google in Stash once so the app has a Drive session.
3. Run `pnpm import:todoist` to preview, then `pnpm import:todoist --upload` to write the import to your Drive. Stash picks it up on the next sync.

## Development

Stash is built with [Tauri 2](https://tauri.app), React and TypeScript. It runs on macOS. Windows and Linux builds should work but are untested.

You only need this to work on Stash itself. Requirements: Node.js 20+, pnpm and Rust (stable).

```sh
git clone https://github.com/aksanoble/stash.git
cd stash
pnpm install
pnpm tauri dev
```

The app works without any configuration. Google Drive sync needs an OAuth client of your own:

1. In the [Google Cloud console](https://console.cloud.google.com/apis/credentials), enable the Google Drive API and create an OAuth client of type **Desktop app**.
2. Copy `.env.example` to `.env.local` and fill in `VITE_GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`.
3. Run `pnpm tauri dev` or `pnpm tauri build`.

`.env.local` is ignored by git. Never commit it.

### Tests

```sh
pnpm exec vitest run
pnpm build
```

### Releasing

Bump `version` in `src-tauri/tauri.conf.json`, commit, then push a matching tag (`git tag v0.2.0 && git push origin v0.2.0`). The Release workflow builds a universal macOS app, signs the update, and publishes it with `latest.json`. Installed copies pick it up on their next check.

## Contributing

Issues and pull requests are welcome. Please open an issue before starting on a large change.

## License

[MIT](LICENSE). Icons from [Tabler Icons](https://tabler.io/icons) and [Lucide](https://lucide.dev); see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

Stash is not affiliated with Doist or Todoist.

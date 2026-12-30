# ClockWise

ClockWise is a Forge app for Jira that brings issue timing and timesheets into Jira itself. Every entry it creates is a standard Jira worklog, so the data stays fully native to Jira — readable, reportable, and exportable through Jira's own tools, with nothing locked away in a separate system.

## Features

- **Issue timer** — start and stop a timer from any ticket; the elapsed time is logged as a worklog under your name.
- **Automatic timer** — optionally start and stop timing on its own as a ticket's status changes, or as it's assigned and unassigned.
- **Timesheet** — a project-level view with date range, project, and issue-type filters, and a configurable breakdown (by user, project, epic, issue, and more), with CSV export.
- **Calendar view** — the same worklog data laid out day by day.
- **Admin settings** — configure the automatic timer's behavior for the whole site.

## Where things are

| Screen | Place in Jira |
|---|---|
| Timer | Ticket, apps menu, ClockWise |
| Timesheet, calendar | Project, ClockWise Timesheet |
| Automatic timer statuses | Jira settings, Apps, ClockWise settings |

## Getting started

Requires Node.js LTS, the Forge CLI (`npm install -g @forge/cli`), and `forge login`.

```bash
forge register
npm install
npm --prefix static/app install
npm run build
forge deploy
forge install
```

`forge register` writes a new app id into `manifest.yml`. If the app is already installed elsewhere, keep the existing app id instead, then run `forge deploy` and `forge install --upgrade`.

## Development

- `npm run typecheck` — type-checks both the backend and the frontend.
- `npm run build` — builds the frontend (`static/app`) for deployment.
- `src/` holds the backend: Forge resolvers and the Jira REST API calls behind them, declared in `manifest.yml`.
- `static/app/src/` holds the frontend: the React UI for the timer panel, timesheet, and settings pages.

## Test checklist

- [ ] Timer: start, wait over a minute, stop; the worklog is under your name.
- [ ] Timesheet: totals match a manual count for one week.
- [ ] Add, edit and delete a worklog.
- [ ] Automatic timer: tick a status, move an assigned ticket in and out; the worklog is under the assignee.
- [ ] Export CSV downloads. If not, use the copy box.
- [ ] Sign in as a non-admin: settings are not available.

## Limits

- Date range up to 31 days and 500 issues. Very large ranges may exceed Forge's time limit.
- One timer per person. An automatic timer never replaces a running one.
- Automatic entries are capped at the configured hours; working hours are not tracked.
- Not included: cost view and email.

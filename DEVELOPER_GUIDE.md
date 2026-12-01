# Tipoff developer guide

This guide is for anyone who needs to set up, change or maintain Tipoff.

## Overview

Tipoff is a static web app written in plain HTML, CSS and JavaScript. There is no build step and no framework. It uses Supabase for login and for storing data. The Supabase JavaScript client (v2) is loaded from a CDN in `index.html`.

The app runs in one of two modes, chosen when the page loads:

- **Remote mode**: `config.js` has a Supabase URL and key. Users log in with real accounts and the data is shared.
- **Local mode**: `config.js` is empty. The data is kept in the browser's localStorage and two built-in test accounts are used. This is only for development and testing.

## Files

| File | Contents |
|---|---|
| index.html | Login form, top bar with tabs, main view, dialog and toast elements |
| styles.css | Layout, tables, forms, dialogs and responsive rules |
| app.js | All logic: data access, login, rendering and forms |
| config.js | `window.CONFIG` with `SUPABASE_URL` and `SUPABASE_ANON_KEY` |
| schema.sql | Tables and row level security policies |

## Database setup

1. Create a free project at supabase.com.
2. In **SQL Editor**, run the whole of `schema.sql`.
3. In **Project Settings → API**, copy the Project URL and the **anon public** key into `config.js`. Never use the `service_role` key in this file. It bypasses all security rules.
4. In **Authentication → Users**, click **Add user** for each person, with **Auto Confirm User** checked.
5. Give each user a role in **SQL Editor**:

```sql
insert into profiles (id, name, role)
select id, 'Coach name', 'coach' from auth.users where email = 'coach@example.com';

insert into profiles (id, name, role, player_number)
select id, 'Player name', 'player', 4 from auth.users where email = 'player@example.com';
```

6. In **Authentication → Sign In / Providers**, turn off new sign-ups so only accounts created by the coach can be used.

`player_number` must match the player's jersey number in the roster. This is how the app finds a player's own attendance.

## Database design

There are two tables.

**profiles** has one row per user and links a Supabase account to a role.

| Column | Type | Notes |
|---|---|---|
| id | uuid | Same as `auth.users.id` |
| name | text | Shown in the top bar |
| role | text | `coach` or `player` |
| player_number | int | Jersey number, players only |

**app_state** has a single row (`id = 1`). Its `data` column holds all the team data as one JSON document.

Security rules (row level security):

- Users can read only their own profile.
- Any user with a profile can read `app_state`.
- Only coaches can insert or update `app_state`.

The edit buttons are hidden from players in the interface, but the real protection is these database rules.

## Data model

The JSON document in `app_state.data` looks like this:

```json
{
  "team": { "name": "Lady Hawks", "season": "2026-27", "coach": "Coach Taylor" },
  "announcements": [
    { "id": "lx3k9b7c", "date": "2026-11-30", "text": "Team photos on Wednesday." }
  ],
  "players": [
    { "id": "p4", "name": "Emma Carter", "number": 4, "position": "Point guard" }
  ],
  "events": [
    {
      "id": "lx3k9a2b",
      "type": "game",
      "title": "",
      "date": "2026-12-05",
      "time": "19:00",
      "duration": 120,
      "location": "City Sports Hall",
      "opponent": "Uptown Hawks",
      "venue": "Home",
      "departure": "",
      "notes": "Wear home whites",
      "attendance": { "p4": "present" },
      "stats": { "p4": { "pts": 12, "reb": 5, "ast": 3, "stl": 1, "blk": 0 } },
      "ourScore": 64,
      "oppScore": 58
    }
  ]
}
```

- Dates are `YYYY-MM-DD` and times are `HH:MM` (24 hours), in the browser's local time.
- `duration` is in minutes.
- `opponent`, `venue` and `departure` are used only for games. `notes` is optional for any event.
- `announcements` holds the team board. Older data without this field still works.
- `attendance` is used only for practices and games. Values are `present`, `late` or `absent`.
- `stats`, `ourScore` and `oppScore` are used only for games. A game has a result when `ourScore` is a number.

## How app.js is organized

| Section | Main functions | What it does |
|---|---|---|
| constants | `POS`, `TYPES`, `STATS`, `ATT`, `AVC` | Positions, event types with default durations, stat columns, attendance options, avatar colors |
| helpers | `esc`, `iso`, `parse`, `addDays`, `toMin`, `fmtT`, `when`, `isPast`, `av` | Escaping, date/time utilities and player avatars |
| icons and drawings | `ICONS`, `ic`, `ballSvg`, `courtSvg`, `restSvg`, `jerseySvg` | Inline SVG icons, the logo and illustrations |
| database | `load`, `save`, `getUser` | Read and write the data and get the logged-in user, in either mode |
| sample data | `sampleData` | Generates a realistic season for testing |
| stats | `agg`, `avg`, `attRate`, `attCount`, `wl`, `teamPpg` | Totals, averages, attendance, win–loss record and team points per game |
| login and tabs | `start`, `doLogin`, `nav`, `render` | Login flow and tab switching |
| form dialog | `form` | Generic form builder used by the team, player and event forms |
| dashboard | `renderDash`, `teamForm`, `postForm` | Dashboard view and team board |
| roster | `renderPlayers`, `renderProfile`, `playerForm`, `delPlayer` | Roster and player profiles |
| schedule | `renderSchedule`, `eventForm` | Day view and event form |
| attendance and results | `attForm`, `gameForm` | Attendance and game result dialogs |

The whole document is kept in the variable `db`. Every change follows the same pattern: update `db`, call `save()`, then call `render()`. In remote mode, `nav()` reloads the data from Supabase each time the user changes tab, so changes made by others appear.

All user text is passed through `esc()` before it is inserted into the page, to avoid HTML injection. Keep doing this for any new field.

## Common changes

**Add an event type**: add an entry to `TYPES` in app.js with a label and a default duration, and a color variable `--c-<type>` at the top of styles.css. To track attendance for it, add it to the `tracked()` function.

**Add a stat**: add a pair to `STATS`, for example `["tov", "TO"]`. The result form, profile and game log use this list, so they update automatically.

**Add a position**: add it to `POS`.

**Change the colors**: edit the variables at the top of styles.css. `--accent` is the main color, `--orange` the second one, and `--c-<type>` the color of each event type.

## Deployment

The app is hosted on GitHub Pages from the `main` branch, root folder. Any commit to `main` is published within a few minutes. Check the **Actions** tab for the deployment status, and reload with Cmd/Ctrl+Shift+R to skip the browser cache.

The `anon` key in `config.js` is meant to be public. It is safe in a public repository because the row level security rules decide what each user can do.

## Known limitations

- All data is saved as one JSON document. If two coaches edit at the same moment, the last save wins.
- Passwords are created and reset by the coach in Supabase. There is no sign-up or password reset screen in the app.
- Times use the local time of each browser.
- There are no automated tests. Changes should be tested by hand with a coach and a player account.

## Ideas for future work

- Players confirm whether they will attend an event.
- Monthly calendar view.
- Contact details for players.
- Live stat entry during a game.
- Export stats to CSV.
- Separate database tables for players and events instead of one document.

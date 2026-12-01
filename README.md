# Tipoff

Tipoff is a web app that helps a basketball team stay organized. Coaches manage the roster, the schedule, attendance, game results and player stats. Players can log in to see the schedule, their attendance and the team's stats.

Live site: https://2932415.github.io/tipoff-app/

## Documentation

- [Project report](REPORT.md): for the instructor
- [User manual](USER_MANUAL.md): for coaches and players
- [Developer guide](DEVELOPER_GUIDE.md): for anyone maintaining the code

## Files

| File | Purpose |
|---|---|
| index.html | Page structure: login screen, top bar and main view |
| styles.css | All styles |
| app.js | Application logic |
| config.js | Supabase URL and public key |
| schema.sql | Database tables and access rules for Supabase |

## Quick start

Open `index.html` in a browser. If `config.js` is empty, the app runs in local mode and keeps the data in that browser only. You can log in with `coach@local` / `coach` or `player@local` / `player`.

To use the shared database, follow the setup steps in the [developer guide](DEVELOPER_GUIDE.md#database-setup).

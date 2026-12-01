# Tipoff: project report

Course: COURSE NAME
Team members: NAME 1, NAME 2, NAME 3
Date: December 3, 2026

Repository: https://github.com/2932415/tipoff-app
Live site: https://2932415.github.io/tipoff-app/

## 1. Introduction

Basketball teams have a lot to organize: practices, games, lifting sessions, film, travel, attendance and stats. Much of it ends up spread across group chats and spreadsheets. Tipoff is a web app inspired by team tools like Teamworks. It brings this information into one place, so coaches can manage the team and players can always check what is coming up.

## 2. Objectives

- Let coaches manage the team, roster and schedule from any device.
- Give players a clear view of their day and of upcoming games.
- Record attendance, game results and individual stats.
- Show the most important information on a single dashboard.
- Keep coach and player permissions separate.
- Store the data in a shared database.

## 3. Features

| No. | Function | How it was implemented |
|---|---|---|
| 1 | Login / Logout | Email and password login with Supabase Auth |
| 2 | User Roles | Each account has a role (coach or player) in the `profiles` table. Players can only view. Database rules block writes from players. |
| 3 | Team Management | Coaches edit the team name, season and head coach from the dashboard |
| 4 | Player Management | Add, edit and delete players with name, jersey number and position. Numbers must be unique and between 0 and 99. |
| 5 | Player Profiles | Each player has a page with attendance rate, games played, averages and a game log |
| 6 | Practices Management | Practices, plus lift, shooting, film, meetings, recovery and meals, with date, time, duration and location |
| 7 | Games Management | Games with opponent, home or away, location, departure time and final score |
| 8 | Attendance Tracking | Present, late or absent for each player at practices and games |
| 9 | Player Statistics | Points, rebounds, assists, steals and blocks per game, with per-game averages |
| 10 | Dashboard | Summary tiles, next game with countdown, reminders, today's events, team board, team leaders, recent results and attendance |
| 11 | Schedule / Calendar | Day view with a color-coded card for each event and a week bar, plus navigation by day or week and a date picker |
| 12 | Database | Supabase (PostgreSQL), with a local mode for testing |

## 4. Technologies

- **HTML, CSS and JavaScript**, with no framework, so the app is light and easy to host.
- **Supabase** for authentication and the PostgreSQL database.
- **GitHub** for version control and **GitHub Pages** for hosting.

## 5. Design decisions

**One page, three tabs.** The app has three tabs (Dashboard, Schedule and Roster) so that the main information is always one click away.

**Day view for the schedule.** Players mostly want to know what they have today and when. The schedule opens on today's date and lists each event with its start time, end time and length. A week bar shows how busy each day is.

**Simple data structure.** All team data is stored as one JSON document in the database. This kept the code simple and let us build the features quickly. The downside is explained in section 8.

**Security in the database.** The interface hides the edit buttons from players, but the real protection is in Supabase's row level security rules: only coaches can change data, and only users with a profile can read it.

**Visual design.** The app has its own logo, simple basketball illustrations and one color per event type, so the schedule can be read at a glance. Players are shown as cards with their jersey number, and profiles include a points chart.

**Mobile friendly.** The layout adapts to small screens, since players will mostly use the app on their phones.

## 6. Development process

We worked in three phases.

1. **Phase 1, first demo (October 29).** Login, player management, event management and saving data in the browser.
2. **Phase 2.** Day view schedule with more event types, the dashboard, game results, attendance and stats.
3. **Phase 3, final version.** Coach and player roles, real accounts and a shared database with Supabase, input validation, a team board, a more visual design, and documentation.

After the first demo we simplified the interface. We removed some fields and kept the screens close to what a coach needs day to day.

## 7. Testing

We tested the app by hand with a coach account and a player account. The main test cases were:

| Test | Expected result |
|---|---|
| Log in with a wrong password | Error message, no access |
| Log in with an account with no role | Message asking the coach to set it up |
| Add a player with a number already in use | Error message, player not saved |
| Add a game with no opponent | Error message, game not saved |
| Enter only one score in a result | Error message asking for both scores |
| Add an event and reload the page | Event is still there |
| Log in as a player | No edit buttons, own attendance shown |
| Coach adds an event, player opens the app on another device | Player sees the new event |
| Use the app on a phone | Layout adapts to the screen |

## 8. Limitations

- All data is stored as one document, so if two coaches edit at exactly the same time, the last save wins.
- Accounts are created by the coach in Supabase. There is no sign-up or password reset inside the app.
- There are no automated tests.

## 9. Future work

- Players confirm in advance whether they will attend an event.
- A monthly calendar view.
- Contact details for each player.
- Live stat entry during games.
- Exporting stats to CSV.

## 10. Conclusion

Tipoff covers the twelve functions we planned. A coach can set up the team, plan the schedule, record attendance and stats, and see everything important on the dashboard. Players can check their schedule and progress from any device. Building it in phases let us show a working version early and improve it based on feedback.

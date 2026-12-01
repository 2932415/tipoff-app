const KEY = "tipoff_data_v1", SKEY = "tipoff_local_session";
const CFG = window.CONFIG || {};
const remote = !!(CFG.SUPABASE_URL && CFG.SUPABASE_ANON_KEY && window.supabase);
const sb = remote ? window.supabase.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_ANON_KEY) : null;
// local accounts, only used without a database
const LOCAL = [
  { email: "coach@local", pass: "coach", name: "Coach", role: "coach" },
  { email: "player@local", pass: "player", name: "Player", role: "player", num: 4 }];
const POS = ["Point guard", "Shooting guard", "Small forward", "Power forward", "Center"];
const TYPES = { practice: { label: "Practice", dur: 120 }, game: { label: "Game", dur: 120 }, shooting: { label: "Shooting", dur: 45 }, lift: { label: "Lift", dur: 60 }, film: { label: "Film", dur: 45 }, meeting: { label: "Meeting", dur: 30 }, recovery: { label: "Recovery", dur: 30 }, meal: { label: "Meal", dur: 45 } };
const STATS = [["pts", "Pts"], ["reb", "Reb"], ["ast", "Ast"], ["stl", "Stl"], ["blk", "Blk"]];
const ATT = [["", "Not recorded"], ["present", "Present"], ["late", "Late"], ["absent", "Absent"]];
let db, user, tab = "dash", sel, prof = null, memSes = null;

// helpers
const $ = s => document.querySelector(s);
const esc = t => String(t ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const pad = n => String(n).padStart(2, "0");
const iso = d => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
const parse = s => { const [a, b, c] = s.split("-").map(Number); return new Date(a, b - 1, c); };
const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); };
const today = () => iso(new Date());
const toMin = t => { const [h, m] = t.split(":").map(Number); return h * 60 + m; };
const fmtT = m => { m = ((m % 1440) + 1440) % 1440; return pad(Math.floor(m / 60)) + ":" + pad(m % 60); };
const fmtDur = m => m < 60 ? m + " min" : Math.floor(m / 60) + " h" + (m % 60 ? " " + (m % 60) + " min" : "");
const fmtD = s => parse(s).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
const tz = d => { try { return new Intl.DateTimeFormat("en-US", { timeZoneName: "short" }).formatToParts(parse(d)).find(p => p.type === "timeZoneName").value; } catch (e) { return ""; } };
const isCoach = () => !!user && user.role === "coach";
const myId = () => { const p = db.players.find(x => x.number === user.num); return p ? p.id : null; };
const when = e => parse(e.date).getTime() + toMin(e.time) * 6e4;
const isPast = e => when(e) + e.duration * 6e4 < Date.now();
const hasRes = e => typeof e.ourScore === "number";
const tracked = e => e.type === "game" || e.type === "practice";
const eventTitle = e => e.type === "game" ? "Game " + (e.venue === "Away" ? "@ " : "vs ") + e.opponent : (e.title || TYPES[e.type].label);

// database
const empty = () => ({ team: { name: "My team", season: "", coach: "" }, players: [], events: [] });
async function load() {
  if (!remote) { try { const r = localStorage.getItem(KEY); if (r) return JSON.parse(r); } catch (e) {} return empty(); }
  const { data, error } = await sb.from("app_state").select("data").eq("id", 1).maybeSingle();
  if (error) throw error;
  return data ? data.data : empty();
}
async function save() {
  if (!isCoach()) return;
  if (!remote) { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) {} return; }
  const { error } = await sb.from("app_state").upsert({ id: 1, data: db });
  if (error) toast("Could not save: " + error.message);
}
async function getUser() {
  if (!remote) { const e = getSes(); const u = LOCAL.find(x => x.email === e); return u ? { ...u } : null; }
  const { data } = await sb.auth.getSession();
  if (!data.session) return null;
  const { data: p } = await sb.from("profiles").select("name,role,player_number").eq("id", data.session.user.id).maybeSingle();
  return p ? { email: data.session.user.email, name: p.name, role: p.role, num: p.player_number } : null;
}
function getSes() { try { const r = localStorage.getItem(SKEY); if (r) return r; } catch (e) {} return memSes; }
function setSes(v) { memSes = v; try { v ? localStorage.setItem(SKEY, v) : localStorage.removeItem(SKEY); } catch (e) {} }
function toast(t) { const e = $("#toast"); e.textContent = t; e.classList.remove("hide"); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.add("hide"), 2500); }

// sample data
function sampleData() {
  let r = 11; const rnd = () => (r = (r * 9301 + 49297) % 233280) / 233280, ri = n => Math.floor(rnd() * n);
  const P = [["Emma Carter", 4, "Point guard"], ["Olivia Brooks", 7, "Shooting guard"], ["Sophia Reyes", 9, "Small forward"], ["Ava Mitchell", 11, "Small forward"], ["Mia Johnson", 13, "Power forward"], ["Chloe Adams", 15, "Center"], ["Lily Foster", 21, "Point guard"], ["Grace Turner", 23, "Shooting guard"]];
  const players = P.map(p => ({ id: "p" + p[1], name: p[0], number: p[1], position: p[2] }));
  const W = {
    1: [["lift", "", "11:00", 60, "Weight room"], ["practice", "", "13:50", 130, "City Sports Hall"], ["film", "Film: practice review", "16:15", 45, "Video room"]],
    2: [["shooting", "Shooting group", "08:30", 45, "Practice gym"], ["meeting", "Team meeting", "12:30", 30, "Conference room"], ["practice", "", "14:00", 120, "City Sports Hall"]],
    3: [["lift", "", "11:00", 60, "Weight room"], ["practice", "", "13:50", 130, "City Sports Hall"], ["meal", "Team dinner", "18:00", 60, "Dining hall"]],
    4: [["shooting", "Shooting group", "08:30", 45, "Practice gym"], ["film", "Film: scouting report", "12:30", 45, "Video room"], ["practice", "", "14:00", 120, "City Sports Hall"]],
    5: [["lift", "", "11:00", 60, "Weight room"], ["practice", "", "13:50", 130, "City Sports Hall"], ["recovery", "Recovery: stretch and ice", "16:15", 30, "Training room"]],
    6: [["lift", "", "10:00", 60, "Weight room"], ["recovery", "Recovery", "11:15", 30, "Training room"]]};
  const OPP = ["Uptown Hawks", "Delta Academy", "Lakeview Lions", "Northside Storm"];
  const events = []; let sat = 0;
  const add = (date, type, title, time, duration, location, x) => events.push({ id: uid(), type, title, date, time, duration, location, opponent: "", venue: "", departure: "", ...x });
  for (let o = -42; o <= 35; o++) {
    const date = addDays(today(), o), wd = parse(date).getDay();
    if (wd === 6) sat++;
    if (wd === 6 && sat % 2 === 0) {
      const home = sat % 4 === 0, opp = OPP[(sat / 2 - 1) % 4];
      add(date, "meeting", "Pregame meeting", "11:30", 30, "Conference room");
      add(date, "game", "", home ? "19:00" : "18:00", 120, home ? "City Sports Hall" : opp + " Arena", { opponent: opp, venue: home ? "Home" : "Away", departure: home ? "" : "14:30" });
    } else (W[wd] || []).forEach(t => add(date, t[0], t[1], t[2], t[3], t[4]));
  }
  let gi = 0;
  events.filter(e => isPast(e) && tracked(e)).forEach(e => {
    e.attendance = {}; players.forEach(p => { const x = rnd(); e.attendance[p.id] = x < .82 ? "present" : x < .9 ? "late" : "absent"; });
    if (e.type === "game") {
      e.stats = {}; let tot = 0;
      players.forEach(p => { if (e.attendance[p.id] === "absent") return; const s = { pts: ri(17), reb: ri(9), ast: ri(7), stl: ri(4), blk: ri(3) }; e.stats[p.id] = s; tot += s.pts; });
      e.ourScore = tot; e.oppScore = gi++ % 3 === 1 ? tot + 2 + ri(6) : Math.max(30, tot - 3 - ri(9));
    }
  });
  return { team: { name: "Lady Hawks", season: "2026-27", coach: "Coach Taylor" }, players, events };
}

// stats
function agg(pid) { const t = { gp: 0, pts: 0, reb: 0, ast: 0, stl: 0, blk: 0 }; db.events.forEach(e => { const s = e.stats && e.stats[pid]; if (s) { t.gp++; STATS.forEach(([k]) => t[k] += +s[k] || 0); } }); return t; }
const avg = (t, k) => t.gp ? (t[k] / t.gp).toFixed(1) : "–";
function attRate(pid) {
  let a = 0, n = 0;
  db.events.forEach(e => {
    if (!e.attendance) return;
    (pid ? [e.attendance[pid]] : Object.values(e.attendance)).forEach(v => { if (!v) return; n++; if (v !== "absent") a++; });
  });
  return n ? Math.round(a / n * 100) : null;
}
function record() { let w = 0, l = 0; db.events.forEach(e => { if (hasRes(e)) { e.ourScore > e.oppScore ? w++ : l++; } }); return w + "–" + l; }

// login and tabs
async function start() {
  user = await getUser();
  $("#login").classList.toggle("hide", !!user);
  $("#app").classList.toggle("hide", !user);
  if (!user) return;
  try { db = await load(); } catch (e) { db = empty(); toast("Could not load the data: " + e.message); }
  sel = sel || today();
  $("#who").textContent = user.name + " (" + user.role + ")";
  render();
}
async function doLogin() {
  const e = $("#email").value.trim().toLowerCase(), p = $("#pass").value, msg = $("#loginErr");
  if (!e || !p) { msg.textContent = "Enter your email and password."; return; }
  if (remote) {
    const { error } = await sb.auth.signInWithPassword({ email: e, password: p });
    if (error) { msg.textContent = "Incorrect email or password."; return; }
    if (!(await getUser())) { await sb.auth.signOut(); msg.textContent = "This account has no role yet. Ask the coach to set it up."; return; }
  } else {
    const u = LOCAL.find(x => x.email === e && x.pass === p);
    if (!u) { msg.textContent = "Incorrect email or password."; return; }
    setSes(u.email);
  }
  msg.textContent = ""; $("#pass").value = ""; tab = "dash"; prof = null; start();
}
$("#mode").textContent = remote ? "" : "No database is connected, so data is stored only in this browser. Local accounts: coach@local / coach and player@local / player.";
$("#loginBtn").onclick = doLogin;
["#email", "#pass"].forEach(s => $(s).addEventListener("keydown", e => { if (e.key === "Enter") doLogin(); }));
$("#logout").onclick = async () => { if (remote) await sb.auth.signOut(); else setSes(null); start(); };
async function nav(k) { if (remote) { try { db = await load(); } catch (e) {} } tab = k; prof = null; render(); }
[["dash", "#tabD"], ["schedule", "#tabE"], ["players", "#tabP"]].forEach(([k, s]) => $(s).onclick = () => nav(k));
function render() {
  [["dash", "#tabD"], ["schedule", "#tabE"], ["players", "#tabP"]].forEach(([k, s]) => $(s).setAttribute("aria-selected", tab === k));
  ({ dash: renderDash, schedule: renderSchedule, players: renderPlayers })[tab]();
}

// form dialog
function form(title, fields, vals, ok, after) {
  const dlg = $("#dlg"); dlg.className = "";
  dlg.innerHTML = `<h2>${title}</h2>` + fields.map(f => `<div id="w_${f.k}"><label for="f_${f.k}">${f.l}</label>` + (f.o ? `<select id="f_${f.k}">${f.o.map(o => `<option value="${esc(o[0])}"${o[0] == vals[f.k] ? " selected" : ""}>${esc(o[1])}</option>`).join("")}</select>` : `<input id="f_${f.k}" type="${f.t || "text"}" value="${esc(vals[f.k])}"${f.a || ""}>`) + `</div>`).join("") + `<p class="err" id="ferr" role="alert"></p><div class="dacts"><button class="btn" id="cancel">Cancel</button><button class="btn primary" id="ok">Save</button></div>`;
  dlg.showModal(); $("#cancel").onclick = () => dlg.close();
  $("#ok").onclick = () => { const v = {}; fields.forEach(f => v[f.k] = $("#f_" + f.k).value.trim()); const er = ok(v); if (er) $("#ferr").textContent = er; else dlg.close(); };
  if (after) after();
}

// dashboard
function renderDash() {
  const co = isCoach(), now = Date.now(), me = myId();
  const up = db.events.filter(e => when(e) >= now).sort((a, b) => when(a) - when(b));
  const nextG = up.find(e => e.type === "game"), last = db.events.filter(hasRes).sort((a, b) => when(b) - when(a))[0];
  const lead = k => db.players.map(p => ({ p, t: agg(p.id) })).filter(x => x.t.gp).sort((a, b) => b.t[k] / b.t.gp - a.t[k] / a.t.gp)[0];
  const al = [];
  if (co) {
    const nr = db.events.filter(e => e.type === "game" && isPast(e) && !hasRes(e)).length, na = db.events.filter(e => tracked(e) && isPast(e) && !e.attendance).length;
    if (nr) al.push(nr + (nr > 1 ? " past games need" : " past game needs") + " a final score.");
    if (na) al.push(na + (na > 1 ? " past sessions need" : " past session needs") + " attendance.");
  } else if (me) { const r = attRate(me); if (r !== null) al.push("Your attendance this season is " + r + "%."); }
  if (nextG) { const d = Math.ceil((when(nextG) - now) / 864e5); if (d <= 7) al.push(eventTitle(nextG) + " is in " + d + (d === 1 ? " day" : " days") + (nextG.departure ? "; the team leaves at " + fmtT(toMin(nextG.departure)) + "." : ".")); }
  const tn = db.events.filter(e => e.date === today()).length;
  al.push(tn ? "Today there " + (tn === 1 ? "is 1 event." : "are " + tn + " events.") : "Nothing is scheduled today.");
  const ar = attRate(null), mine = me ? attRate(me) : null;
  const meta = [db.team.season && "Season " + esc(db.team.season), db.team.coach && "Head coach " + esc(db.team.coach), "Record " + record()].filter(Boolean).join(" · ");
  $("#view").innerHTML = `<div class="bar"><div><h2>${esc(db.team.name)}</h2><p class="muted">${meta}</p></div>${co ? '<button class="btn" id="editTeam">Edit team</button>' : ""}</div>
  ${co && !db.players.length ? '<p>The team is empty. Add players in the Roster tab, or <button class="link" id="sample">load sample data</button>.</p>' : ""}
  <h3>Needs attention</h3><ul class="plain">${al.map(a => `<li>${esc(a)}</li>`).join("")}</ul>
  <h3>Coming up</h3>${up.length ? `<table><tr><th>Date</th><th>Time</th><th>Event</th><th>Where</th></tr>${up.slice(0, 6).map(e => `<tr><td><button class="link" data-day="${e.date}">${fmtD(e.date)}</button></td><td>${fmtT(toMin(e.time))}</td><td>${esc(eventTitle(e))}</td><td>${esc(e.location)}</td></tr>`).join("")}</table>` : '<p class="muted">Nothing coming up.</p>'}
  <div class="cols"><div><h3>Next game</h3>${nextG ? `<p><b>${esc(eventTitle(nextG))}</b><br>${fmtD(nextG.date)} at ${fmtT(toMin(nextG.time))} · ${esc(nextG.venue)}<br>${esc(nextG.location)}${nextG.departure ? `<br>The team leaves at ${fmtT(toMin(nextG.departure))} (${tz(nextG.date)})` : ""}</p>` : '<p class="muted">No game scheduled.</p>'}</div>
  <div><h3>Last game</h3>${last ? `<p><b>${last.ourScore > last.oppScore ? "Won" : "Lost"} ${last.ourScore}–${last.oppScore}</b><br>${esc(eventTitle(last))}, ${fmtD(last.date)}</p>` : '<p class="muted">No results yet.</p>'}</div>
  <div><h3>Team leaders</h3>${[["pts", "Points"], ["reb", "Rebounds"], ["ast", "Assists"]].map(([k, l]) => { const x = lead(k); return x ? `<p>${l}: ${esc(x.p.name)} (${avg(x.t, k)} per game)</p>` : ""; }).join("") || '<p class="muted">No stats yet.</p>'}</div>
  <div><h3>Attendance</h3><p>${ar === null ? "Nothing recorded yet." : "The team has attended " + ar + "% of recorded practices and games." + (mine !== null ? " You: " + mine + "%." : "")}</p></div></div>`;
  document.querySelectorAll("[data-day]").forEach(b => b.onclick = () => { tab = "schedule"; sel = b.dataset.day; render(); });
  if (co) $("#editTeam").onclick = teamForm;
  if (co && !db.players.length) $("#sample").onclick = () => { db = sampleData(); save(); render(); toast("Sample data loaded"); };
}
function teamForm() {
  if (!isCoach()) return;
  form("Edit team", [{ k: "name", l: "Team name" }, { k: "season", l: "Season" }, { k: "coach", l: "Head coach" }], db.team, v => {
    if (!v.name) return "Enter the team name.";
    Object.assign(db.team, { name: v.name, season: v.season, coach: v.coach }); save(); render(); toast("Team updated");
  });
}

// roster
function renderPlayers() {
  if (prof && db.players.some(p => p.id === prof)) return renderProfile();
  const co = isCoach(), list = [...db.players].sort((a, b) => a.number - b.number);
  $("#view").innerHTML = `<div class="bar"><h2>Roster</h2>${co ? '<button class="btn primary" id="addP">Add player</button>' : ""}</div>` +
    (list.length ? `<table><tr><th class="r">#</th><th>Name</th><th>Position</th>${co ? "<th></th>" : ""}</tr>${list.map(p => `<tr><td class="r">${esc(p.number)}</td><td><button class="link" data-pf="${p.id}">${esc(p.name)}</button></td><td>${esc(p.position)}</td>${co ? `<td class="acts"><button class="link" data-ed="${p.id}">Edit</button><button class="link" data-del="${p.id}">Delete</button></td>` : ""}</tr>`).join("")}</table>` : '<p class="muted">No players yet.</p>');
  if (co) $("#addP").onclick = () => playerForm();
  document.querySelectorAll("[data-pf]").forEach(b => b.onclick = () => { prof = b.dataset.pf; render(); });
  document.querySelectorAll("[data-ed]").forEach(b => b.onclick = () => playerForm(b.dataset.ed));
  document.querySelectorAll("[data-del]").forEach(b => b.onclick = () => delPlayer(b.dataset.del));
}
function renderProfile() {
  const p = db.players.find(x => x.id === prof), t = agg(p.id), ar = attRate(p.id);
  const log = db.events.filter(e => e.stats && e.stats[p.id]).sort((a, b) => when(b) - when(a));
  $("#view").innerHTML = `<p><button class="link" id="back">Back to roster</button></p>
  <h2>#${esc(p.number)} ${esc(p.name)}</h2><p class="muted">${esc(p.position)} · attendance ${ar === null ? "not recorded" : ar + "%"} · ${t.gp} ${t.gp === 1 ? "game" : "games"} played</p>
  ${isCoach() ? `<p class="acts"><button class="link" data-ed="${p.id}">Edit</button><button class="link" data-del="${p.id}">Delete</button></p>` : ""}
  <h3>Averages per game</h3><table><tr>${STATS.map(s => `<th class="r">${s[1]}</th>`).join("")}</tr><tr>${STATS.map(([k]) => `<td class="r">${avg(t, k)}</td>`).join("")}</tr></table>
  <h3>Game log</h3>` + (log.length ? `<div class="scroll"><table><tr><th>Date</th><th>Opponent</th>${STATS.map(s => `<th class="r">${s[1]}</th>`).join("")}</tr>${log.map(e => `<tr><td>${fmtD(e.date)}</td><td>${esc(e.opponent)}</td>${STATS.map(([k]) => `<td class="r">${e.stats[p.id][k]}</td>`).join("")}</tr>`).join("")}</table></div>` : '<p class="muted">No stats recorded yet.</p>');
  $("#back").onclick = () => { prof = null; render(); };
  document.querySelectorAll("[data-ed]").forEach(b => b.onclick = () => playerForm(b.dataset.ed));
  document.querySelectorAll("[data-del]").forEach(b => b.onclick = () => delPlayer(b.dataset.del));
}
function delPlayer(id) {
  if (!isCoach()) return; const p = db.players.find(x => x.id === id);
  if (!confirm("Remove " + p.name + " from the roster? Her attendance and stats will be deleted too.")) return;
  db.players = db.players.filter(x => x.id !== id);
  db.events.forEach(e => { if (e.attendance) delete e.attendance[id]; if (e.stats) delete e.stats[id]; });
  prof = null; save(); render(); toast("Player removed");
}
function playerForm(id) {
  if (!isCoach()) return;
  const p = db.players.find(x => x.id === id) || { position: POS[0] };
  form(id ? "Edit player" : "Add player", [{ k: "name", l: "Name" }, { k: "number", l: "Jersey number", t: "number", a: ' min="0" max="99"' }, { k: "position", l: "Position", o: POS.map(x => [x, x]) }], p, v => {
    if (!v.name) return "Enter the player’s name.";
    if (v.number === "" || +v.number < 0 || +v.number > 99) return "The jersey number must be between 0 and 99.";
    if (db.players.some(x => x.id !== id && +x.number === +v.number)) return "Another player already wears that number. Choose a different one.";
    const d = { name: v.name, number: +v.number, position: v.position };
    if (id) Object.assign(p, d); else db.players.push({ id: uid(), ...d });
    save(); render(); toast(id ? "Player updated" : "Player added");
  });
}

// schedule
function renderSchedule() {
  const co = isCoach(), me = myId(), list = db.events.filter(e => e.date === sel).sort((a, b) => toMin(a.time) - toMin(b.time));
  const d = parse(sel), mon = addDays(sel, -((d.getDay() + 6) % 7)), week = [...Array(7)].map((_, i) => addDays(mon, i));
  const rows = list.map(e => {
    const g = e.type === "game", s = toMin(e.time), det = [];
    if (e.location) det.push(esc(e.location));
    if (g && e.departure) det.push("Leaves at " + fmtT(toMin(e.departure)) + " (" + tz(e.date) + ")");
    if (g && hasRes(e)) det.push("Final: " + (e.ourScore > e.oppScore ? "won " : "lost ") + e.ourScore + "–" + e.oppScore);
    if (tracked(e) && e.attendance) { const n = Object.values(e.attendance).filter(v => v && v !== "absent").length; det.push(co ? n + " of " + db.players.length + " attended" : "Your attendance: " + ATT.find(a => a[0] === (e.attendance[me] || ""))[1].toLowerCase()); }
    return `<tr><td>${fmtT(s)}–${fmtT(s + e.duration)}<br><span class="muted">${fmtDur(e.duration)}</span></td><td>${esc(eventTitle(e))}<br><span class="muted">${TYPES[e.type].label}</span></td><td>${det.join("<br>")}</td>${co ? `<td class="acts"><button class="link" data-ed="${e.id}">Edit</button>${tracked(e) ? `<button class="link" data-att="${e.id}">Attendance</button>` : ""}${g ? `<button class="link" data-res="${e.id}">Result and stats</button>` : ""}<button class="link" data-del="${e.id}">Delete</button></td>` : ""}</tr>`;
  }).join("");
  $("#view").innerHTML = `<div class="bar"><h2>Schedule</h2>${co ? '<button class="btn primary" id="addE">Add event</button>' : ""}</div>
  <div class="days">${week.map(x => { const n = db.events.filter(e => e.date === x).length; return `<button data-day="${x}" aria-pressed="${x === sel}">${parse(x).toLocaleDateString("en-US", { weekday: "short" })} ${parse(x).getDate()}${n ? " (" + n + ")" : ""}</button>`; }).join("")}</div>
  <div class="ctrl"><button class="btn" id="prev">Previous day</button><button class="btn" id="tod">Today</button><button class="btn" id="next">Next day</button><input type="date" id="jump" value="${sel}" aria-label="Go to date"></div>
  <h3>${d.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" })}</h3>` +
    (rows ? `<table><tr><th>Time</th><th>Event</th><th>Details</th>${co ? "<th></th>" : ""}</tr>${rows}</table>` : '<p class="muted">Nothing is scheduled for this day.</p>');
  const go = x => { sel = x; renderSchedule(); };
  $("#prev").onclick = () => go(addDays(sel, -1)); $("#next").onclick = () => go(addDays(sel, 1)); $("#tod").onclick = () => go(today());
  $("#jump").onchange = e => { if (e.target.value) go(e.target.value); };
  document.querySelectorAll("[data-day]").forEach(b => b.onclick = () => go(b.dataset.day));
  document.querySelectorAll("[data-ed]").forEach(b => b.onclick = () => eventForm(b.dataset.ed));
  document.querySelectorAll("[data-att]").forEach(b => b.onclick = () => attForm(b.dataset.att));
  document.querySelectorAll("[data-res]").forEach(b => b.onclick = () => gameForm(b.dataset.res));
  document.querySelectorAll("[data-del]").forEach(b => b.onclick = () => { if (isCoach() && confirm("Delete this event?")) { db.events = db.events.filter(x => x.id !== b.dataset.del); save(); render(); toast("Event deleted"); } });
  if (co) $("#addE").onclick = () => eventForm();
}
function eventForm(id) {
  if (!isCoach()) return;
  const e = db.events.find(x => x.id === id) || { type: "practice", date: sel, time: "13:50", duration: TYPES.practice.dur, venue: "Home" };
  form(id ? "Edit event" : "Add event", [
    { k: "type", l: "Type", o: Object.entries(TYPES).map(([k, v]) => [k, v.label]) }, { k: "title", l: "Title (optional)" },
    { k: "date", l: "Date", t: "date" }, { k: "time", l: "Start time", t: "time" },
    { k: "duration", l: "Duration (minutes)", t: "number", a: ' min="5" max="720" step="5"' }, { k: "location", l: "Location" },
    { k: "opponent", l: "Opponent" }, { k: "venue", l: "Home or away", o: [["Home", "Home"], ["Away", "Away"]] }, { k: "departure", l: "Departure time", t: "time" }], e, v => {
    if (!v.date) return "Pick the event date.";
    if (!v.time) return "Pick the start time.";
    const dur = +v.duration, g = v.type === "game";
    if (!dur || dur < 5 || dur > 720) return "Duration must be between 5 and 720 minutes.";
    if (g && !v.opponent) return "Enter the opponent’s name.";
    const dd = { type: v.type, date: v.date, time: v.time, duration: dur, location: v.location, title: g ? "" : v.title, opponent: g ? v.opponent : "", venue: g ? v.venue : "", departure: g ? v.departure : "" };
    if (id) Object.assign(e, dd); else db.events.push({ id: uid(), ...dd });
    sel = v.date; save(); render(); toast(id ? "Event updated" : "Event added");
  }, () => {
    const tog = () => { const g = $("#f_type").value === "game"; ["opponent", "venue", "departure"].forEach(k => $("#w_" + k).classList.toggle("hide", !g)); $("#w_title").classList.toggle("hide", g); };
    $("#f_type").onchange = () => { tog(); if (!id) $("#f_duration").value = TYPES[$("#f_type").value].dur; }; tog();
  });
}

// attendance and results
function attForm(id) {
  const e = db.events.find(x => x.id === id); if (!isCoach() || !e) return;
  const dlg = $("#dlg"); dlg.className = "";
  dlg.innerHTML = `<h2>Attendance</h2><p class="muted">${esc(eventTitle(e))}, ${fmtD(e.date)}</p><div class="scroll"><table>` + [...db.players].sort((a, b) => a.number - b.number).map(p => `<tr><td>#${esc(p.number)} ${esc(p.name)}</td><td><select data-p="${p.id}" aria-label="${esc(p.name)}">${ATT.map(a => `<option value="${a[0]}"${a[0] === ((e.attendance || {})[p.id] || "") ? " selected" : ""}>${a[1]}</option>`).join("")}</select></td></tr>`).join("") + `</table></div><div class="dacts"><button class="btn" id="allp">Mark all present</button><button class="btn" id="cancel">Cancel</button><button class="btn primary" id="ok">Save</button></div>`;
  dlg.showModal(); $("#cancel").onclick = () => dlg.close();
  $("#allp").onclick = () => document.querySelectorAll("[data-p]").forEach(s => s.value = "present");
  $("#ok").onclick = () => { const a = {}; document.querySelectorAll("[data-p]").forEach(s => { if (s.value) a[s.dataset.p] = s.value; }); if (Object.keys(a).length) e.attendance = a; else delete e.attendance; save(); dlg.close(); render(); toast("Attendance saved"); };
}
function gameForm(id) {
  const e = db.events.find(x => x.id === id); if (!isCoach() || !e) return;
  const dlg = $("#dlg"); dlg.className = "wide";
  dlg.innerHTML = `<h2>Result and stats</h2><p class="muted">${esc(eventTitle(e))}, ${fmtD(e.date)}</p>
  <div class="row"><div><label for="g_us">Our score</label><input id="g_us" type="number" min="0" value="${hasRes(e) ? e.ourScore : ""}"></div><div><label for="g_them">${esc(e.opponent)} score</label><input id="g_them" type="number" min="0" value="${hasRes(e) ? e.oppScore : ""}"></div></div>
  <div class="scroll"><table class="tbl"><tr><th>Player</th>${STATS.map(s => `<th>${s[1]}</th>`).join("")}</tr>` + db.players.map(p => `<tr><td>#${esc(p.number)} ${esc(p.name)}</td>${STATS.map(([k]) => `<td><input type="number" min="0" data-sp="${p.id}" data-k="${k}" value="${esc(e.stats && e.stats[p.id] ? e.stats[p.id][k] : "")}" aria-label="${esc(p.name)} ${k}"></td>`).join("")}</tr>`).join("") + `</table></div>
  <p class="err" id="ferr" role="alert"></p><div class="dacts"><button class="btn" id="cancel">Cancel</button><button class="btn primary" id="ok">Save</button></div>`;
  dlg.showModal(); $("#cancel").onclick = () => dlg.close();
  $("#ok").onclick = () => {
    const us = $("#g_us").value, them = $("#g_them").value, err = $("#ferr");
    if ((us === "" || them === "") && (us !== "" || them !== "")) return err.textContent = "Enter both scores, or leave both empty.";
    const st = {}; document.querySelectorAll("[data-sp]").forEach(i => { (st[i.dataset.sp] = st[i.dataset.sp] || {})[i.dataset.k] = i.value; });
    const out = {};
    for (const [pid, s] of Object.entries(st)) {
      const vals = STATS.map(([k]) => s[k]); if (vals.every(v => v === "")) continue;
      if (vals.some(v => v !== "" && (isNaN(+v) || +v < 0))) return err.textContent = "Stats must be numbers of 0 or more.";
      out[pid] = Object.fromEntries(STATS.map(([k]) => [k, +s[k] || 0]));
    }
    if (us !== "") { e.ourScore = +us; e.oppScore = +them; } else { delete e.ourScore; delete e.oppScore; }
    if (Object.keys(out).length) e.stats = out; else delete e.stats;
    save(); dlg.close(); render(); toast("Result saved");
  };
}
start();

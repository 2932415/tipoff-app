const KEY = "tipoff_data_v2", SKEY = "tipoff_local_session";
const CFG = window.CONFIG || {};
const remote = !!(CFG.SUPABASE_URL && CFG.SUPABASE_ANON_KEY && window.supabase);
const sb = remote ? window.supabase.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_ANON_KEY) : null;
// local accounts, only used without a database
const LOCAL = [
  { email: "coach@local", pass: "coach", name: "Coach Taylor", role: "coach" },
  { email: "player@local", pass: "player", name: "Emma", role: "player", num: 4 }];
const POS = ["Point guard", "Shooting guard", "Small forward", "Power forward", "Center"];
const TYPES = {
  practice: { label: "Practice", dur: 120 }, game: { label: "Game", dur: 120 }, shooting: { label: "Shooting", dur: 45 },
  lift: { label: "Lift", dur: 60 }, film: { label: "Film", dur: 45 }, meeting: { label: "Meeting", dur: 30 },
  recovery: { label: "Recovery", dur: 30 }, meal: { label: "Meal", dur: 45 } };
const STATS = [["pts", "Pts"], ["reb", "Reb"], ["ast", "Ast"], ["stl", "Stl"], ["blk", "Blk"]];
const ATT = [["", "Not recorded"], ["present", "Present"], ["late", "Late"], ["absent", "Absent"]];
const AVC = ["#8a1c2b", "#e0782b", "#3b6fb6", "#3f8f5a", "#7b5ea7", "#2a9d8f", "#c2577a", "#5f6b7a"];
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
const eventTitle = e => e.type === "game" ? (e.venue === "Away" ? "@ " : "vs ") + e.opponent : (e.title || TYPES[e.type].label);
const col = t => "var(--c-" + t + ")";
const initials = s => String(s || "?").split(/\s+/).map(w => w[0]).join("").slice(0, 2).toUpperCase();
const avColor = p => AVC[db.players.indexOf(p) % AVC.length] || AVC[0];
const av = (p, cls) => `<span class="av ${cls || ""}" style="background:${avColor(p)}">${esc(p.number)}</span>`;
const board = () => db.announcements || (db.announcements = []);

// icons and drawings
const ICONS = {
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  pin: '<path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>',
  bus: '<rect x="4" y="4" width="16" height="13" rx="2"/><path d="M4 11h16M7 20v-3M17 20v-3"/>',
  note: '<path d="M5 4h14v16H5z"/><path d="M8 9h8M8 13h8M8 17h5"/>',
  trophy: '<path d="M8 4h8v5a4 4 0 0 1-8 0z"/><path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M9 20h6"/>',
  cal: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>',
  users: '<circle cx="9" cy="8" r="3"/><path d="M3 20a6 6 0 0 1 12 0"/><circle cx="17" cy="9" r="2.5"/><path d="M16 14a5 5 0 0 1 5 6"/>',
  check: '<circle cx="12" cy="12" r="9"/><path d="M8 12l3 3 5-6"/>',
  alert: '<circle cx="12" cy="12" r="9"/><path d="M12 7v6M12 16.5v.5"/>',
  mega: '<path d="M4 10v4h3l7 4V6L7 10z"/><path d="M18 9a4 4 0 0 1 0 6"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  ball: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3v18M6 5.5c3 3 3 10 0 13M18 5.5c-3 3-3 10 0 13"/>',
  star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>' };
const ic = k => `<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICONS[k]}</svg>`;
const ballSvg = `<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="18" fill="#e0782b"/><g fill="none" stroke="#7a1a28" stroke-width="2.2"><circle cx="20" cy="20" r="18"/><path d="M2 20h36M20 2v36M8 7c6 5 6 21 0 26M32 7c-6 5-6 21 0 26"/></g></svg>`;
const logoHtml = ballSvg + "<span>Tip<b>off</b></span>";
const courtSvg = `<svg viewBox="0 0 400 320" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round">
  <rect x="10" y="10" width="380" height="300" rx="6"/><rect x="140" y="10" width="120" height="150"/>
  <circle cx="200" cy="160" r="45"/><path d="M60 10v80a140 140 0 0 0 280 0V10"/><path d="M175 32h50"/>
  <circle cx="200" cy="46" r="11"/><path d="M140 310a60 60 0 0 1 120 0"/>
  <g transform="translate(262 196)"><circle r="30" fill="#e0782b" stroke="none"/><g stroke="#7a1a28" stroke-width="2.5"><circle r="30"/><path d="M-30 0h60M0-30v60M-20-22c10 8 10 36 0 44M20-22c-10 8-10 36 0 44"/></g></g></svg>`;
const restSvg = `<svg viewBox="0 0 160 110" fill="none" stroke="#c9bfb0" stroke-width="3" stroke-linecap="round">
  <path d="M10 95h140"/><path d="M30 95V70h100v25M30 70l10-14h80l10 14"/>
  <g transform="translate(80 38)"><circle r="20" fill="#f0c9a6" stroke="#e0782b"/><path d="M-20 0h40M0-20v40M-13-15c7 6 7 24 0 30M13-15c-7 6-7 24 0 30" stroke="#e0782b" stroke-width="2"/></g></svg>`;
const jerseySvg = p => `<svg class="jersey" viewBox="0 0 120 130"><path d="M38 6Q60 22 82 6L112 20 103 46 92 41V124H28V41L17 46 8 20Z" fill="${avColor(p)}"/>
  <path d="M38 6Q60 22 82 6" fill="none" stroke="#fff" stroke-width="3" opacity=".7"/>
  <text x="60" y="62" fill="#fff" font-size="11" font-weight="700" text-anchor="middle" letter-spacing="1">${esc(p.name).toUpperCase()}</text>
  <text x="60" y="106" fill="#fff" font-size="40" font-weight="900" text-anchor="middle">${esc(p.number)}</text></svg>`;

// database
const empty = () => ({ team: { name: "My team", season: "", coach: "" }, players: [], events: [], announcements: [] });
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
  let r = 7; const rnd = () => (r = (r * 9301 + 49297) % 233280) / 233280, ri = n => Math.floor(rnd() * n);
  const P = [["Emma", 4, "Point guard"], ["Paula", 7, "Shooting guard"], ["Elsa", 9, "Small forward"], ["Chloe", 11, "Small forward"], ["Sarah", 13, "Power forward"], ["Laura", 15, "Center"], ["Hanna", 21, "Point guard"], ["Shelly", 23, "Power forward"]];
  const players = P.map(p => ({ id: "p" + p[1], name: p[0], number: p[1], position: p[2] }));
  const W = {
    1: [["lift", "", "07:30", 60, "Weight room", ""], ["practice", "", "15:30", 120, "City Sports Hall", "Focus on half-court defense"], ["film", "Film: weekend review", "18:00", 45, "Video room", ""]],
    2: [["shooting", "Shooting group (Emma, Paula, Hanna)", "08:00", 45, "Practice gym", ""], ["practice", "", "15:30", 120, "City Sports Hall", ""], ["meeting", "Team meeting", "18:00", 30, "Conference room", "Travel plan for the next away game"]],
    3: [["lift", "", "07:30", 60, "Weight room", ""], ["practice", "", "15:30", 130, "City Sports Hall", "Bring white and red jerseys"], ["meal", "Team dinner", "18:30", 60, "Dining hall", ""]],
    4: [["shooting", "Shooting group (Elsa, Chloe, Sarah)", "08:00", 45, "Practice gym", ""], ["film", "Film: scouting report", "12:30", 45, "Video room", ""], ["practice", "", "15:30", 120, "City Sports Hall", "Walkthrough of the opponent's sets"]],
    5: [["lift", "Lift: light session", "07:30", 45, "Weight room", ""], ["practice", "", "15:30", 90, "City Sports Hall", ""], ["recovery", "Recovery: stretch and ice", "17:30", 30, "Training room", ""]]};
  const OPP = ["Uptown Hawks", "Delta Academy", "Lakeview Lions", "Northside Storm", "Riverside Rockets", "Westfield Wolves"];
  const events = []; let sat = 0;
  const add = (date, type, title, time, duration, location, notes, x) => events.push({ id: uid(), type, title, date, time, duration, location, notes: notes || "", opponent: "", venue: "", departure: "", ...x });
  for (let o = -42; o <= 28; o++) {
    const date = addDays(today(), o), wd = parse(date).getDay();
    if (wd === 6) {
      const home = sat % 2 === 0, opp = OPP[sat % OPP.length]; sat++;
      add(date, "meeting", "Pregame meeting", home ? "15:30" : "12:30", 30, "Conference room", "Final keys and matchups");
      add(date, "meal", "Pregame meal", home ? "16:15" : "13:15", 45, "Dining hall", "");
      add(date, "game", "", home ? "19:00" : "18:00", 120, home ? "City Sports Hall" : opp + " Arena", home ? "Wear home whites" : "Wear road reds", { opponent: opp, venue: home ? "Home" : "Away", departure: home ? "" : "14:30" });
    } else (W[wd] || []).forEach(t => add(date, t[0], t[1], t[2], t[3], t[4], t[5]));
  }
  const games = events.filter(e => e.type === "game" && isPast(e));
  events.filter(e => isPast(e) && tracked(e) && e.date !== today()).forEach(e => {
    e.attendance = {}; players.forEach(p => { const x = rnd(); e.attendance[p.id] = x < .84 ? "present" : x < .93 ? "late" : "absent"; });
    if (e.type === "game") {
      e.stats = {}; let tot = 0;
      players.forEach(p => {
        if (e.attendance[p.id] === "absent") return;
        const big = p.position === "Center" || p.position === "Power forward", guard = p.position === "Point guard";
        const s = { pts: 2 + ri(14), reb: (big ? 4 : 1) + ri(7), ast: (guard ? 3 : 0) + ri(5), stl: ri(4), blk: (big ? 1 : 0) + ri(2) };
        e.stats[p.id] = s; tot += s.pts;
      });
      const lose = games.indexOf(e) % 3 === 1 && e !== games[games.length - 1];
      e.ourScore = tot; e.oppScore = lose ? tot + 2 + ri(7) : Math.max(35, tot - 3 - ri(11));
    }
  });
  const ng = events.filter(e => e.type === "game" && !isPast(e)).sort((a, b) => when(a) - when(b))[0];
  const ann = [
    [0, ng && ng.venue === "Away" ? "The bus to " + ng.location + " leaves at 14:30 from the main entrance. Please be there 10 minutes early." : "Home game on Saturday at 19:00. Families and friends are welcome, so spread the word!"],
    [-2, "Great win on Saturday, everyone! Recovery is optional this week if you played more than 25 minutes."],
    [-4, "Team photos next Wednesday after practice. Wear the home jersey and bring your warm-up top."],
    [-9, "Remember to log your sleep and water intake in the shared sheet before Friday."]];
  const announcements = ann.map(([o, text]) => ({ id: uid(), date: addDays(today(), o), text }));
  return { team: { name: "Lady Hawks", season: "2026-27", coach: "Coach Taylor" }, players, events, announcements };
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
function attCount(pid) { const c = { present: 0, late: 0, absent: 0 }; db.events.forEach(e => { const v = e.attendance && e.attendance[pid]; if (v) c[v]++; }); return c; }
function wl() { let w = 0, l = 0; db.events.forEach(e => { if (hasRes(e)) { e.ourScore > e.oppScore ? w++ : l++; } }); return { w, l }; }
function teamPpg() { const g = db.events.filter(hasRes); return g.length ? (g.reduce((s, e) => s + e.ourScore, 0) / g.length).toFixed(1) : "–"; }

// login and tabs
async function start() {
  user = await getUser();
  $("#login").classList.toggle("hide", !!user);
  $("#app").classList.toggle("hide", !user);
  if (!user) return;
  try { db = await load(); } catch (e) { db = empty(); toast("Could not load the data: " + e.message); }
  sel = sel || today();
  $("#who").textContent = user.name + " (" + user.role + ")";
  $("#meDot").textContent = initials(user.name);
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
document.querySelectorAll(".logo").forEach(l => l.innerHTML = logoHtml);
$("#courtArt").innerHTML = courtSvg;
$("#mode").textContent = remote ? "" : "No database is connected, so data is stored only in this browser. Local accounts: coach@local / coach and player@local / player.";
$("#loginBtn").onclick = doLogin;
["#email", "#pass"].forEach(s => $(s).addEventListener("keydown", e => { if (e.key === "Enter") doLogin(); }));
$("#logout").onclick = async () => { if (remote) await sb.auth.signOut(); else setSes(null); start(); };
async function nav(k) { if (remote) { try { db = await load(); } catch (e) {} } tab = k; prof = null; render(); }
[["dash", "#tabD"], ["schedule", "#tabE"], ["players", "#tabP"]].forEach(([k, s]) => $(s).onclick = () => nav(k));
function render() {
  [["dash", "#tabD"], ["schedule", "#tabE"], ["players", "#tabP"]].forEach(([k, s]) => $(s).setAttribute("aria-selected", tab === k));
  ({ dash: renderDash, schedule: renderSchedule, players: renderPlayers })[tab]();
  window.scrollTo(0, 0);
}

// form dialog
function form(title, fields, vals, ok, after) {
  const dlg = $("#dlg"); dlg.className = "";
  dlg.innerHTML = `<h2>${title}</h2>` + fields.map(f => `<div id="w_${f.k}"><label for="f_${f.k}">${f.l}</label>` +
    (f.o ? `<select id="f_${f.k}">${f.o.map(o => `<option value="${esc(o[0])}"${o[0] == vals[f.k] ? " selected" : ""}>${esc(o[1])}</option>`).join("")}</select>`
      : f.ta ? `<textarea id="f_${f.k}">${esc(vals[f.k])}</textarea>`
      : `<input id="f_${f.k}" type="${f.t || "text"}" value="${esc(vals[f.k])}"${f.a || ""}>`) + `</div>`).join("") +
    `<p class="err" id="ferr" role="alert"></p><div class="dacts"><button class="btn" id="cancel">Cancel</button><button class="btn primary" id="ok">Save</button></div>`;
  dlg.showModal(); $("#cancel").onclick = () => dlg.close();
  $("#ok").onclick = () => { const v = {}; fields.forEach(f => v[f.k] = $("#f_" + f.k).value.trim()); const er = ok(v); if (er) $("#ferr").textContent = er; else dlg.close(); };
  if (after) after();
}

// dashboard
function renderDash() {
  const co = isCoach(), now = Date.now(), me = myId(), mp = db.players.find(p => p.id === me);
  const up = db.events.filter(e => when(e) >= now).sort((a, b) => when(a) - when(b));
  const nextG = up.find(e => e.type === "game");
  const done = db.events.filter(hasRes).sort((a, b) => when(b) - when(a));
  const r = wl(), ar = attRate(null), mine = me ? attRate(me) : null;
  const todays = db.events.filter(e => e.date === today()).sort((a, b) => toMin(a.time) - toMin(b.time));

  const al = [];
  if (co) {
    const nr = db.events.filter(e => e.type === "game" && isPast(e) && !hasRes(e)).length, na = db.events.filter(e => tracked(e) && isPast(e) && !e.attendance).length;
    if (nr) al.push(["trophy", nr + (nr > 1 ? " past games need" : " past game needs") + " a final score."]);
    if (na) al.push(["users", na + (na > 1 ? " past sessions need" : " past session needs") + " attendance."]);
  }
  if (nextG) { const d = Math.ceil((when(nextG) - now) / 864e5); if (d <= 7) al.push(["bus", "Game " + eventTitle(nextG) + " is in " + d + (d === 1 ? " day" : " days") + (nextG.departure ? ". The bus leaves at " + fmtT(toMin(nextG.departure)) + "." : ".")]); }
  if (!al.length) al.push(["check", "All caught up."]);

  const tiles = [
    ["trophy", r.w + "–" + r.l, "Record"],
    ["chart", r.w + r.l ? Math.round(r.w / (r.w + r.l) * 100) + "%" : "–", "Win rate"],
    co || !mp ? ["ball", teamPpg(), "Team points per game"] : ["ball", avg(agg(me), "pts"), "Your points per game"],
    co || !mp ? ["users", ar === null ? "–" : ar + "%", "Team attendance"] : ["users", mine === null ? "–" : mine + "%", "Your attendance"]];

  const lead = k => db.players.map(p => ({ p, t: agg(p.id) })).filter(x => x.t.gp).sort((a, b) => b.t[k] / b.t.gp - a.t[k] / a.t.gp);
  const leaders = [["pts", "Points"], ["reb", "Rebounds"], ["ast", "Assists"], ["stl", "Steals"]].map(([k, l]) => {
    const list = lead(k); if (!list.length) return "";
    const x = list[0], top = x.t[k] / x.t.gp;
    return `<div class="leader">${av(x.p)}<div style="flex:1"><div><b>${esc(x.p.name)}</b> <span class="muted small">${l}</span></div><div class="meter"><i style="width:${Math.min(100, top / ({ pts: 20, reb: 12, ast: 8, stl: 4 }[k]) * 100)}%"></i></div></div><b>${top.toFixed(1)}</b></div>`;
  }).join("");

  const nextHtml = nextG ? (() => { const d = Math.max(0, Math.ceil((when(nextG) - now) / 864e5)); return `<div class="nextgame"><div class="vs"><span class="crest us">${esc(initials(db.team.name))}</span><span class="muted small">vs</span><span class="crest them">${esc(initials(nextG.opponent))}</span></div>
    <div><b>${esc(nextG.opponent)}</b> <span class="pill ${nextG.venue === "Away" ? "away" : "home"}">${esc(nextG.venue)}</span><div class="muted small">${ic("cal")} ${fmtD(nextG.date)} at ${fmtT(toMin(nextG.time))}</div><div class="muted small">${ic("pin")} ${esc(nextG.location)}</div>${nextG.departure ? `<div class="muted small">${ic("bus")} Bus leaves at ${fmtT(toMin(nextG.departure))} (${tz(nextG.date)})</div>` : ""}</div>
    <div class="count"><b>${d}</b><span class="small muted">${d === 1 ? "day" : "days"}</span></div></div>`; })() : '<p class="muted">No game scheduled.</p>';

  $("#view").innerHTML = `<section class="hero"><div class="art">${courtSvg}</div><div style="position:relative">
      <p>${co ? "Welcome back, " + esc(user.name) : "Hi " + esc(user.name) + ", here’s your week"}</p><h1>${esc(db.team.name)}</h1>
      <p>${[db.team.season && "Season " + esc(db.team.season), db.team.coach && "Head coach " + esc(db.team.coach)].filter(Boolean).join(" · ")}</p></div>
      ${co ? '<button class="btn" id="editTeam">Edit team</button>' : ""}</section>
    ${co && !db.players.length ? '<div class="card mt"><p>The team is empty. Add players in the Roster tab, or <button class="link" id="sample">load sample data</button>.</p></div>' : ""}
    <div class="grid g4 mt">${tiles.map(t => `<div class="tile"><span class="ic">${ic(t[0])}</span><div><div class="v">${t[1]}</div><div class="k">${t[2]}</div></div></div>`).join("")}</div>
    <div class="grid g2 mt">
      <div class="card"><h3>${ic("trophy")} Next game</h3>${nextHtml}</div>
      <div class="card"><h3>${ic("alert")} Needs attention</h3><ul class="alerts">${al.map(a => `<li>${ic(a[0])}<span>${esc(a[1])}</span></li>`).join("")}</ul></div>
    </div>
    <div class="grid g2 mt">
      <div class="card"><h3>${ic("cal")} Today</h3>${todays.length ? todays.map(e => `<div class="leader" style="cursor:pointer" data-day="${e.date}"><span class="av" style="background:${col(e.type)};width:10px;height:38px;border-radius:4px"></span><div style="flex:1"><b>${esc(eventTitle(e))}</b><div class="muted small">${esc(e.location)}</div></div><b>${fmtT(toMin(e.time))}</b></div>`).join("") : `<p class="muted">Nothing scheduled today. Rest up.</p>`}
        <p class="small" style="margin-top:10px"><button class="link" data-day="${today()}">Open schedule</button></p></div>
      <div class="card"><div class="bar" style="margin:0"><h3>${ic("mega")} Team board</h3>${co ? '<button class="btn sm" id="post">Post update</button>' : ""}</div>
        ${board().length ? `<ul class="board">${board().slice(0, 4).map(a => `<li><div style="flex:1"><div>${esc(a.text)}</div><div class="muted small">${fmtD(a.date)}</div></div>${co ? `<button class="btn sm danger" data-ann="${a.id}">Delete</button>` : ""}</li>`).join("")}</ul>` : '<p class="muted">No updates yet.</p>'}</div>
    </div>
    <div class="grid g2 mt">
      <div class="card"><h3>${ic("star")} Team leaders <span class="muted small">per game</span></h3>${leaders || '<p class="muted">No stats yet.</p>'}</div>
      <div class="card"><h3>${ic("chart")} Recent results</h3>${done.length ? `<div class="results">${done.slice(0, 6).map(e => { const w = e.ourScore > e.oppScore; return `<div class="res ${w ? "w" : "l"}"><b>${w ? "W" : "L"} ${e.ourScore}–${e.oppScore}</b><span class="small muted">${esc(e.opponent)}</span></div>`; }).join("")}</div>` : '<p class="muted">No results yet.</p>'}
        <h3 class="mt">${ic("users")} Attendance</h3><div class="leader"><div style="flex:1"><div class="meter att"><i style="width:${ar || 0}%"></i></div></div><b>${ar === null ? "–" : ar + "%"}</b></div>
        <p class="muted small">Team attendance at recorded practices and games${mine !== null ? ". Yours: " + mine + "%" : ""}.</p></div>
    </div>`;
  document.querySelectorAll("[data-day]").forEach(b => b.onclick = () => { tab = "schedule"; sel = b.dataset.day; render(); });
  if (co) {
    $("#editTeam").onclick = teamForm; $("#post").onclick = postForm;
    document.querySelectorAll("[data-ann]").forEach(b => b.onclick = () => { db.announcements = board().filter(a => a.id !== b.dataset.ann); save(); render(); toast("Update deleted"); });
    if (!db.players.length) $("#sample").onclick = () => { db = sampleData(); save(); render(); toast("Sample data loaded"); };
  }
}
function teamForm() {
  if (!isCoach()) return;
  form("Edit team", [{ k: "name", l: "Team name" }, { k: "season", l: "Season" }, { k: "coach", l: "Head coach" }], db.team, v => {
    if (!v.name) return "Enter the team name.";
    Object.assign(db.team, { name: v.name, season: v.season, coach: v.coach }); save(); render(); toast("Team updated");
  });
}
function postForm() {
  if (!isCoach()) return;
  form("Post an update", [{ k: "text", l: "Message", ta: 1 }], { text: "" }, v => {
    if (!v.text) return "Write a message.";
    db.announcements = [{ id: uid(), date: today(), text: v.text }, ...board()].slice(0, 30); save(); render(); toast("Update posted");
  });
}

// roster
function renderPlayers() {
  if (prof && db.players.some(p => p.id === prof)) return renderProfile();
  const co = isCoach(), list = [...db.players].sort((a, b) => a.number - b.number);
  $("#view").innerHTML = `<div class="bar"><div><h2>Roster</h2><p class="muted" style="margin:0">${list.length} ${list.length === 1 ? "player" : "players"} · ${esc(db.team.season ? "Season " + db.team.season : db.team.name)}</p></div>${co ? '<button class="btn primary" id="addP">Add player</button>' : ""}</div>` +
    (list.length ? `<div class="roster">${list.map(p => { const t = agg(p.id), a = attRate(p.id); return `<div class="pcard" data-pf="${p.id}" tabindex="0" role="button" aria-label="${esc(p.name)} profile">
      <span class="num">${esc(p.number)}</span><div class="who2">${av(p, "lg")}<div><div class="nm">${esc(p.name)}</div><div class="muted small">${esc(p.position)}</div></div></div>
      <div class="pstats"><div><b>${avg(t, "pts")}</b><span>PPG</span></div><div><b>${avg(t, "reb")}</b><span>RPG</span></div><div><b>${avg(t, "ast")}</b><span>APG</span></div></div>
      <div class="meter att"><i style="width:${a || 0}%"></i></div><div class="muted small" style="margin-top:4px">Attendance ${a === null ? "not recorded" : a + "%"}</div>
      ${co ? `<div class="acts"><button class="btn sm" data-ed="${p.id}">Edit</button><button class="btn sm danger" data-del="${p.id}">Delete</button></div>` : ""}</div>`; }).join("")}</div>`
      : `<div class="empty">${restSvg}<p>No players yet.</p></div>`);
  if (co) $("#addP").onclick = () => playerForm();
  document.querySelectorAll("[data-pf]").forEach(b => { const go = () => { prof = b.dataset.pf; render(); }; b.onclick = go; b.onkeydown = e => { if (e.key === "Enter") go(); }; });
  document.querySelectorAll("[data-ed]").forEach(b => b.onclick = e => { e.stopPropagation(); playerForm(b.dataset.ed); });
  document.querySelectorAll("[data-del]").forEach(b => b.onclick = e => { e.stopPropagation(); delPlayer(b.dataset.del); });
}
function renderProfile() {
  const p = db.players.find(x => x.id === prof), t = agg(p.id), ar = attRate(p.id), c = attCount(p.id);
  const log = db.events.filter(e => e.stats && e.stats[p.id]).sort((a, b) => when(b) - when(a));
  const last = log.slice(0, 10).reverse(), mx = Math.max(10, ...last.map(e => +e.stats[p.id].pts || 0));
  const bw = 100 / Math.max(last.length, 1);
  const chart = last.length ? `<svg class="chart" viewBox="0 0 100 60" preserveAspectRatio="none">${last.map((e, i) => { const v = +e.stats[p.id].pts || 0, h = v / mx * 48; return `<rect x="${i * bw + bw * .2}" y="${54 - h}" width="${bw * .6}" height="${h}" rx="1" fill="${avColor(p)}"><title>${esc(e.opponent)}: ${v} pts</title></rect>`; }).join("")}<line x1="0" y1="54" x2="100" y2="54" stroke="#e7e2d9" stroke-width=".5"/></svg>
    <div style="display:flex">${last.map(e => `<span class="muted small" style="width:${bw}%;text-align:center">${e.stats[p.id].pts}</span>`).join("")}</div>` : '<p class="muted">No games played yet.</p>';
  $("#view").innerHTML = `<p><button class="link" id="back">Back to roster</button></p>
    <div class="card phead">${jerseySvg(p)}<div style="flex:1"><h1 style="margin:0">${esc(p.name)}</h1><p class="muted">#${esc(p.number)} · ${esc(p.position)} · ${t.gp} ${t.gp === 1 ? "game" : "games"} played</p>
      ${isCoach() ? `<div style="display:flex;gap:6px"><button class="btn sm" data-ed="${p.id}">Edit</button><button class="btn sm danger" data-del="${p.id}">Delete</button></div>` : ""}</div></div>
    <div class="grid g4 mt">${[["ball", "pts", "Points"], ["users", "reb", "Rebounds"], ["star", "ast", "Assists"], ["check", "stl", "Steals"]].map(([i, k, l]) => `<div class="tile"><span class="ic">${ic(i)}</span><div><div class="v">${avg(t, k)}</div><div class="k">${l} per game</div></div></div>`).join("")}</div>
    <div class="grid g2 mt"><div class="card"><h3>${ic("chart")} Points in the last ${last.length || ""} games</h3>${chart}</div>
      <div class="card"><h3>${ic("users")} Attendance</h3><div class="leader"><div style="flex:1"><div class="meter att"><i style="width:${ar || 0}%"></i></div></div><b>${ar === null ? "–" : ar + "%"}</b></div>
        <div class="pstats"><div><b>${c.present}</b><span>Present</span></div><div><b>${c.late}</b><span>Late</span></div><div><b>${c.absent}</b><span>Absent</span></div></div></div></div>
    <div class="card mt"><h3>${ic("cal")} Game log</h3>${log.length ? `<div class="scroll"><table><tr><th>Date</th><th>Opponent</th><th>Result</th>${STATS.map(s => `<th class="r">${s[1]}</th>`).join("")}</tr>${log.map(e => { const w = e.ourScore > e.oppScore; return `<tr><td>${fmtD(e.date)}</td><td>${esc(e.opponent)}</td><td>${hasRes(e) ? `<span class="result-badge ${w ? "w" : "l"}">${w ? "W" : "L"}</span> ${e.ourScore}–${e.oppScore}` : "–"}</td>${STATS.map(([k]) => `<td class="r">${esc(e.stats[p.id][k])}</td>`).join("")}</tr>`; }).join("")}</table></div>` : '<p class="muted">No stats recorded yet.</p>'}</div>`;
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
  const cards = list.map(e => {
    const g = e.type === "game", s = toMin(e.time), meta = [];
    meta.push(ic("clock") + " " + fmtDur(e.duration));
    if (e.location) meta.push(ic("pin") + " " + esc(e.location));
    if (g && e.departure) meta.push(ic("bus") + " Bus leaves at " + fmtT(toMin(e.departure)) + " (" + tz(e.date) + ")");
    if (e.notes) meta.push(ic("note") + " " + esc(e.notes));
    if (g && hasRes(e)) { const w = e.ourScore > e.oppScore; meta.push(ic("trophy") + ` <span class="result-badge ${w ? "w" : "l"}">${w ? "Won" : "Lost"} ${e.ourScore}–${e.oppScore}</span>`); }
    if (tracked(e) && e.attendance) { const n = Object.values(e.attendance).filter(v => v && v !== "absent").length; meta.push(ic("users") + " " + (co ? n + " of " + db.players.length + " attended" : "Your attendance: " + ATT.find(a => a[0] === (e.attendance[me] || ""))[1].toLowerCase())); }
    return `<div class="ev"><span class="stripe" style="background:${col(e.type)}"></span><div class="body">
      <div class="ttl">${esc(eventTitle(e))}${g || e.title ? `<span class="tag" style="color:${col(e.type)};background:color-mix(in srgb, ${col(e.type)} 13%, white)">${TYPES[e.type].label}${g ? " · " + esc(e.venue) : ""}</span>` : ""}</div>
      <div class="meta">${meta.map(m => `<span>${m}</span>`).join("")}</div>
      ${co ? `<div class="acts"><button class="btn sm" data-ed="${e.id}">Edit</button>${tracked(e) ? `<button class="btn sm" data-att="${e.id}">Attendance</button>` : ""}${g ? `<button class="btn sm" data-res="${e.id}">Result and stats</button>` : ""}<button class="btn sm danger" data-del="${e.id}">Delete</button></div>` : ""}
      </div><div class="times"><div class="t1">${fmtT(s)}</div><div class="t2">${fmtT(s + e.duration)}</div></div></div>`;
  }).join("");
  $("#view").innerHTML = `<div class="bar"><div><h2>Schedule</h2><p class="muted" style="margin:0">${parse(mon).toLocaleDateString("en-US", { month: "long", day: "numeric" })} – ${parse(week[6]).toLocaleDateString("en-US", { month: "long", day: "numeric" })}</p></div>${co ? '<button class="btn primary" id="addE">Add event</button>' : ""}</div>
  <div class="days">${week.map(x => { const evs = db.events.filter(e => e.date === x), n = evs.length; return `<button data-day="${x}" aria-pressed="${x === sel}" class="${x === today() ? "today" : ""}"><span class="dw">${parse(x).toLocaleDateString("en-US", { weekday: "short" })}</span><span class="dn">${parse(x).getDate()}</span><span class="de">${n ? n + (n === 1 ? " event" : " events") : "Off"}</span><span class="dots">${evs.slice(0, 4).map(e => `<i style="background:${col(e.type)}"></i>`).join("")}</span></button>`; }).join("")}</div>
  <div class="ctrl"><button class="btn" id="pw">Previous week</button><button class="btn" id="prev">Previous day</button><button class="btn" id="tod">Today</button><button class="btn" id="next">Next day</button><button class="btn" id="nw">Next week</button><input type="date" id="jump" value="${sel}" aria-label="Go to date"></div>
  <div class="dayhead"><h3>${d.toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" })}</h3>${sel === today() ? '<span class="pill">Today</span>' : ""}</div>` +
    (cards || `<div class="empty card">${restSvg}<p>Nothing scheduled. Enjoy the day off.</p></div>`);
  const go = x => { sel = x; renderSchedule(); };
  $("#prev").onclick = () => go(addDays(sel, -1)); $("#next").onclick = () => go(addDays(sel, 1)); $("#tod").onclick = () => go(today());
  $("#pw").onclick = () => go(addDays(sel, -7)); $("#nw").onclick = () => go(addDays(sel, 7));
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
  const e = db.events.find(x => x.id === id) || { type: "practice", date: sel, time: "15:30", duration: TYPES.practice.dur, venue: "Home" };
  form(id ? "Edit event" : "Add event", [
    { k: "type", l: "Type", o: Object.entries(TYPES).map(([k, v]) => [k, v.label]) }, { k: "title", l: "Title (optional)" },
    { k: "date", l: "Date", t: "date" }, { k: "time", l: "Start time", t: "time" },
    { k: "duration", l: "Duration (minutes)", t: "number", a: ' min="5" max="720" step="5"' }, { k: "location", l: "Location" },
    { k: "opponent", l: "Opponent" }, { k: "venue", l: "Home or away", o: [["Home", "Home"], ["Away", "Away"]] }, { k: "departure", l: "Bus departure time", t: "time" },
    { k: "notes", l: "Notes (optional)", ta: 1 }], e, v => {
    if (!v.date) return "Pick the event date.";
    if (!v.time) return "Pick the start time.";
    const dur = +v.duration, g = v.type === "game";
    if (!dur || dur < 5 || dur > 720) return "Duration must be between 5 and 720 minutes.";
    if (g && !v.opponent) return "Enter the opponent’s name.";
    const dd = { type: v.type, date: v.date, time: v.time, duration: dur, location: v.location, notes: v.notes, title: g ? "" : v.title, opponent: g ? v.opponent : "", venue: g ? v.venue : "", departure: g ? v.departure : "" };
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
  dlg.innerHTML = `<h2>Attendance</h2><p class="muted">${esc(eventTitle(e))}, ${fmtD(e.date)}</p><div class="scroll"><table>` + [...db.players].sort((a, b) => a.number - b.number).map(p => `<tr><td style="display:flex;gap:10px;align-items:center">${av(p)} ${esc(p.name)}</td><td><select data-p="${p.id}" aria-label="${esc(p.name)}">${ATT.map(a => `<option value="${a[0]}"${a[0] === ((e.attendance || {})[p.id] || "") ? " selected" : ""}>${a[1]}</option>`).join("")}</select></td></tr>`).join("") + `</table></div><div class="dacts"><button class="btn" id="allp">Mark all present</button><button class="btn" id="cancel">Cancel</button><button class="btn primary" id="ok">Save</button></div>`;
  dlg.showModal(); $("#cancel").onclick = () => dlg.close();
  $("#allp").onclick = () => document.querySelectorAll("[data-p]").forEach(s => s.value = "present");
  $("#ok").onclick = () => { const a = {}; document.querySelectorAll("[data-p]").forEach(s => { if (s.value) a[s.dataset.p] = s.value; }); if (Object.keys(a).length) e.attendance = a; else delete e.attendance; save(); dlg.close(); render(); toast("Attendance saved"); };
}
function gameForm(id) {
  const e = db.events.find(x => x.id === id); if (!isCoach() || !e) return;
  const dlg = $("#dlg"); dlg.className = "wide";
  dlg.innerHTML = `<h2>Result and stats</h2><p class="muted">${esc(eventTitle(e))}, ${fmtD(e.date)}</p>
  <div class="row"><div><label for="g_us">${esc(db.team.name)} score</label><input id="g_us" type="number" min="0" value="${hasRes(e) ? e.ourScore : ""}"></div><div><label for="g_them">${esc(e.opponent)} score</label><input id="g_them" type="number" min="0" value="${hasRes(e) ? e.oppScore : ""}"></div></div>
  <div class="scroll mt"><table class="tbl"><tr><th>Player</th>${STATS.map(s => `<th>${s[1]}</th>`).join("")}</tr>` + [...db.players].sort((a, b) => a.number - b.number).map(p => `<tr><td>#${esc(p.number)} ${esc(p.name)}</td>${STATS.map(([k]) => `<td><input type="number" min="0" data-sp="${p.id}" data-k="${k}" value="${esc(e.stats && e.stats[p.id] ? e.stats[p.id][k] : "")}" aria-label="${esc(p.name)} ${k}"></td>`).join("")}</tr>`).join("") + `</table></div>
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

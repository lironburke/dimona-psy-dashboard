import { DEMO_MODE, THRESHOLDS as T } from './config.js?v=202612021631';
import * as store from './store.js?v=202612021631';
import * as pages from './pages.js?v=202612021631';
import { STAGES } from './demo.js?v=202612021631';
import { esc, fmtDate, fmtDateFull, shekel, pct, daysBetween, parse, iso, addDays,
         DAY_NAMES, DAY_LETTERS, weekStart, yearFraction } from './util.js?v=202612021631';

const app = document.getElementById('app');
const today = new Date();
const todayIso = iso(today);

// ---------- session ----------
function getUser() { try { return sessionStorage.getItem('user'); } catch (e) { return window.__user || null; } }
function setUser(u) { try { sessionStorage.setItem('user', u); } catch (e) { window.__user = u; } }
function clearUser() { try { sessionStorage.removeItem('user'); } catch (e) { window.__user = null; } }

// ---------- derived data ----------
const isStuck = o => o.stage < 6 && !o.cancelled && daysBetween(o.stageSince, today) > T.orderStuckDays;
const openOrders = s => s.orders.filter(o => o.stage < 6 && !o.cancelled);
const commitments = (s, sectionId) => openOrders(s).filter(o => o.section === sectionId)
  .reduce((a, o) => a + (o.actual ?? o.estimate), 0);
const taskRank = t => {
  const overdue = t.due && t.due < todayIso ? 0 : 1;
  const pr = { 'דחוף': 0, 'רגיל': 1, 'נמוך': 2 }[t.priority] ?? 1;
  return [overdue, pr, t.due || '9999'];
};
const cmp = (a, b) => { for (let i = 0; i < a.length; i++) { if (a[i] < b[i]) return -1; if (a[i] > b[i]) return 1; } return 0; };

function budgetState(b, s) {
  const used = (b.spent + commitments(s, b.id)) / b.approved;
  const pace = yearFraction(today);
  if (used > T.budgetOver) return 'over';
  if (used > T.budgetWarn) return 'warn';
  if (b.spent / b.approved < pace - T.budgetUnderGap) return 'under';
  return 'ok';
}

// ---------- shared bits ----------
function stamp(s, key) {
  const u = s.updated[key];
  if (!u) return '';
  const stale = key !== 'workplan' && daysBetween(u.at, today) > T.staleDays;
  return `<span class="stamp ${stale ? 'stale' : ''}">${stale ? 'לא עודכן · ' : ''}עודכן ${fmtDateFull(u.at)} · ${esc(u.by)}</span>`;
}
function tile(id, title, key, body, s, extraClass = '') {
  return `<section class="tile ${extraClass}" id="tile-${id}">
    <header class="tile-head"><h2><a href="#/${id}">${title}</a></h2>${stamp(s, key)}</header>
    <div class="tile-body">${body}</div></section>`;
}
const counter = (n, label, tone = '') => `<div class="counter ${tone}"><b>${n}</b><span>${label}</span></div>`;

// ---------- tiles ----------
function tasksTile(s) {
  const open = s.tasks.filter(t => t.status !== 'הושלם').sort((a, b) => cmp(taskRank(a), taskRank(b)));
  const overdue = open.filter(t => t.due && t.due < todayIso).length;
  const waiting = open.filter(t => t.status === 'ממתין לגורם אחר').length;
  const rows = open.map(t => {
    const late = t.due && t.due < todayIso, soon = t.due && !late && daysBetween(today, parse(t.due)) <= 3;
    return `<li class="task ${late ? 'late' : soon ? 'soon' : ''}">
      <input type="checkbox" data-done="${t.id}" aria-label="סמן כהושלם">
      <div class="task-main">
        <span class="task-title">${esc(t.title)}</span>
        <span class="task-meta">${t.priority === 'דחוף' ? '<em class="pill urgent">דחוף</em>' : ''}${t.status === 'ממתין לגורם אחר' ? `<em class="pill wait">ממתין ל${esc(t.waitingFor)}</em>` : ''}${t.createdBy === 'מזכירה' ? '<em class="pill sec">נרשם ע"י המזכירה</em>' : ''}</span>
      </div>
      <span class="task-dates">${t.createdOn ? `<small>נפתחה ${fmtDate(t.createdOn)}</small>` : ''}<span class="task-due">${t.due ? (late ? 'באיחור · ' : 'יעד ') + fmtDate(t.due) : 'ללא תאריך יעד'}</span></span></li>`;
  }).join('');
  return tile('tasks', 'משימות המנהל', 'tasks', `
    <div class="counters">${counter(open.length, 'פתוחות')}${counter(overdue, 'באיחור', overdue ? 'bad' : '')}${counter(waiting, 'ממתינות לאחרים')}</div>
    <form class="quick-add" id="quick-add"><input name="title" placeholder="משימה חדשה… (Enter להוספה)" autocomplete="off" required><button>הוסף</button></form>
    <ul class="task-list">${rows || '<li class="empty">אין משימות פתוחות</li>'}</ul>`, s, 'tile-primary');
}

function ordersTile(s) {
  const open = openOrders(s);
  const stuck = open.filter(isStuck);
  const sum = open.reduce((a, o) => a + (o.actual ?? o.estimate), 0);
  const counts = STAGES.map((_, i) => s.orders.filter(o => o.stage === i && !o.cancelled).length);
  const max = Math.max(...counts, 1);
  const strip = STAGES.map((name, i) => `<li class="${i === 6 ? 'done' : ''}">
      <span class="st-name">${name}</span>
      <span class="st-bar"><i style="width:${counts[i] / max * 100}%"></i></span>
      <b>${counts[i]}</b></li>`).join('');
  const stuckList = stuck.sort((a, b) => a.stageSince.localeCompare(b.stageSince)).map(o =>
    `<li><span>${esc(o.desc)}</span><small>${STAGES[o.stage]} · ${daysBetween(o.stageSince, today)} ימים</small></li>`).join('');
  return tile('orders', 'רכש והזמנות', 'orders', `
    <div class="counters">${counter(open.length, 'פתוחות')}${counter(stuck.length, 'תקועות', stuck.length ? 'bad' : '')}${counter(shekel(sum), 'סכום פתוח')}</div>
    <ol class="stage-strip">${strip}</ol>
    ${stuck.length ? `<h3 class="sub">תקועות מעל ${T.orderStuckDays} יום</h3><ul class="stuck">${stuckList}</ul>` : ''}`, s, 'tile-primary');
}

function budgetsTile(s) {
  const pace = yearFraction(today);
  const group = org => {
    const items = s.budgets.filter(b => b.org === org);
    const tot = items.reduce((a, b) => a + b.approved, 0), sp = items.reduce((a, b) => a + b.spent, 0);
    return `<div class="bgroup"><div class="bgroup-head"><b>${org}</b><span>${pct(sp / tot)} מ-${shekel(tot)}</span></div>
      ${items.map(b => {
        const c = commitments(s, b.id), st = budgetState(b, s);
        const w1 = Math.min(b.spent / b.approved, 1) * 100, w2 = Math.min((b.spent + c) / b.approved, 1) * 100 - w1;
        return `<div class="brow ${st}" title="נוצל ${shekel(b.spent)} · התחייבויות ${shekel(c)} · מאושר ${shekel(b.approved)}">
          <span class="bname">${b.name}</span>
          <span class="bbar"><i class="spent" style="width:${w1}%"></i><i class="commit" style="width:${w2}%"></i><u style="inset-inline-start:${pace * 100}%"></u></span>
          <span class="bpct">${pct((b.spent + c) / b.approved)}</span></div>`;
      }).join('')}</div>`;
  };
  return tile('budgets', 'תקציבים', 'budgets', `${group('עירייה')}${group('קפ"ד')}
    <p class="legend"><i class="lg spent"></i>נוצל <i class="lg commit"></i>התחייבויות <i class="lg pace"></i>קצב צפוי (${pct(pace)})</p>`, s);
}

function eventsTile(s) {
  const start = weekStart(today);
  const days = [0, 1, 2, 3, 4].map(i => iso(addDays(start, i)));
  const items = day => [
    ...s.events.filter(e => e.date === day).map(e => ({ t: e.time, cls: e.psychologist ? 'ev' : 'ev missing', text: e.title, who: e.psychologist || 'טרם שובץ פסיכולוג' })),
    ...s.workplan.staffMeetings.filter(m => m.date === day).map(m => ({ t: m.time, cls: 'mt', text: `ישיבת צוות · ${m.framework}`, who: m.psychologist })),
    ...s.workplan.serviceMeetings.filter(m => m.date === day).map(m => ({ t: m.start, cls: 'mt', text: m.name, who: m.lead })),
  ].sort((a, b) => a.t.localeCompare(b.t));
  const body = days.map((day, i) => {
    const list = items(day);
    return `<div class="day ${day === todayIso ? 'today' : ''}"><div class="day-head">${DAY_LETTERS[i]} ${fmtDate(day)}</div>
      ${list.length ? list.map(x => `<div class="item ${x.cls}"><time>${x.t}</time><span>${esc(x.text)}<small>${esc(x.who)}</small></span></div>`).join('') : '<div class="item none">—</div>'}</div>`;
  }).join('');
  const missing = s.events.filter(e => days.includes(e.date) && !e.psychologist).length;
  return tile('events', 'אירועים וועדות השבוע', 'events', `
    ${missing ? `<p class="alert">${missing} אירועים השבוע ללא פסיכולוג</p>` : ''}
    <div class="week">${body}</div>
    <p class="legend"><i class="lg ev"></i>ועדה / אירוע <i class="lg mt"></i>ישיבה / הדרכה מתוכנית העבודה</p>`, s);
}

function psychTile(s) {
  const dow = today.getDay();
  const all = window.__showAllStaff;
  if (dow > 4) return tile('workplan', 'פסיכולוגים היום', 'workplan', '<p class="empty">אין פעילות היום</p>', s);
  const people = s.workplan.staff.filter(p => p.days[dow] && (all || p.role.startsWith('פסיכולוג')));
  const byPlace = {};
  people.forEach(p => (byPlace[p.days[dow]] ||= []).push(p));
  const order = Object.keys(byPlace).sort((a, b) => (a.startsWith('ה') ? 1 : 0) - (b.startsWith('ה') ? 1 : 0) || a.localeCompare(b, 'he'));
  return tile('workplan', `צוות היום · יום ${DAY_NAMES[dow]}`, 'workplan', `
    <div class="counters">${counter(people.length, all ? 'אנשי צוות' : 'פסיכולוגים')}${counter(order.length, 'מסגרות')}</div>
    <label class="toggle"><input type="checkbox" id="all-staff" ${all ? 'checked' : ''}> הצג את כל הצוות</label>
    <ul class="places">${order.map(pl => `<li><b>${esc(pl)}</b><span>${byPlace[pl].map(p => esc(p.name)).join(', ')}</span></li>`).join('')}</ul>`, s);
}

function waitlistTile(s) {
  const w = s.waitlist, cur = w.at(-1), prev = w.at(-2);
  const diff = cur.total - prev.total;
  const max = Math.max(...w.map(x => x.total)), min = Math.min(...w.map(x => x.total));
  const pts = w.map((x, i) => `${(i / (w.length - 1)) * 200},${50 - ((x.total - min) / (max - min || 1)) * 42 - 4}`).join(' ');
  return tile('waitlist', 'רשימת המתנה', 'waitlist', `
    <div class="big"><b>${cur.total}</b><span class="trend ${diff > 0 ? 'up' : diff < 0 ? 'down' : ''}">${diff > 0 ? '▲' : diff < 0 ? '▼' : '='} ${Math.abs(diff)} מהשבוע שעבר</span></div>
    <div class="counters">${counter(cur.urgent, 'דחופים', 'bad')}${counter(cur.longestWeeks + ' שב\'', 'ההמתנה הארוכה', cur.longestWeeks > T.waitlistMaxWeeks ? 'bad' : '')}</div>
    <svg class="spark" viewBox="0 0 200 50" preserveAspectRatio="none" role="img" aria-label="מגמת מספר הממתינים ב-12 השבועות האחרונים"><polyline points="${pts}"/></svg>
    <p class="legend">12 השבועות האחרונים · נכנסו לטיפול השבוע: ${cur.entered} · הצטרפו: ${cur.joined}</p>`, s);
}

// ---------- screens ----------
function alerts(s) {
  const a = [];
  const late = s.tasks.filter(t => t.status !== 'הושלם' && t.due && t.due < todayIso).length;
  const stuck = openOrders(s).filter(isStuck).length;
  const over = s.budgets.filter(b => budgetState(b, s) === 'over').length;
  const noPsy = s.events.filter(e => !e.psychologist && e.date >= todayIso && daysBetween(today, parse(e.date)) <= 7).length;
  if (late) a.push(`${late} משימות באיחור`);
  if (stuck) a.push(`${stuck} הזמנות תקועות`);
  if (over) a.push(`${over} סעיפים בחריגה`);
  if (noPsy) a.push(`${noPsy} אירועים ללא פסיכולוג`);
  return a;
}

function topbar(s) {
  const a = alerts(s);
  return `<header class="topbar">
    <div class="brand"><h1>השירות הפסיכולוגי-חינוכי דימונה</h1><span>יום ${DAY_NAMES[today.getDay()]}, ${fmtDateFull(todayIso)}</span></div>
    <div class="alerts">${a.length ? a.map(x => `<span class="alert-chip">${x}</span>`).join('') : '<span class="ok-chip">אין התראות</span>'}</div>
    <a href="#/update" class="update-btn">עדכון שבועי</a>
    <div class="who">${DEMO_MODE ? '<span class="demo">מצב הדגמה</span>' : ''}<span>${esc(getUser())}</span><button id="logout" class="link">יציאה</button></div>
  </header>`;
}

function home() {
  const s = store.get();
  app.innerHTML = `${topbar(s)}<main class="grid">
    <div class="row-top">${tasksTile(s)}${ordersTile(s)}</div>
    <div class="row-bottom">${budgetsTile(s)}${eventsTile(s)}${psychTile(s)}${waitlistTile(s)}</div>
  </main>`;
  bind();
}

function page(fn) {
  const ctx = {
    user: getUser(),
    render: html => {
      app.innerHTML = `${topbar(store.get())}<main class="page">${html}</main>`;
      bind();
    },
  };
  fn(ctx);
}

function login() {
  app.innerHTML = `<main class="login">
    <form id="login-form" class="login-card">
      <h1>דשבורד ניהול</h1><p>השירות הפסיכולוגי-חינוכי דימונה</p>
      ${DEMO_MODE ? `
        <div class="demo-note">האתר עדיין לא מחובר למסד הנתונים. אפשר להיכנס למצב הדגמה עם נתונים בדויים.</div>
        <label>כניסה בתור<select name="role"><option>מנהל</option><option>מזכירה</option></select></label>
        <button>כניסה למצב הדגמה</button>` : `
        <label>דוא"ל<input name="email" type="email" required autocomplete="username"></label>
        <label>סיסמה<input name="password" type="password" required autocomplete="current-password"></label>
        <button>כניסה</button>`}
    </form></main>`;
  document.getElementById('login-form').addEventListener('submit', e => {
    e.preventDefault();
    if (DEMO_MODE) { setUser(new FormData(e.target).get('role')); route(); }
  });
}

function bind() {
  document.getElementById('logout')?.addEventListener('click', () => { clearUser(); location.hash = ''; route(); });
  document.getElementById('quick-add')?.addEventListener('submit', e => {
    e.preventDefault();
    const title = new FormData(e.target).get('title').trim();
    if (title) { store.addTask({ title }, getUser()); home(); document.querySelector('#quick-add input')?.focus(); }
  });
  document.querySelectorAll('[data-done]').forEach(cb => cb.addEventListener('change', () => {
    store.updateTask(Number(cb.dataset.done), { status: 'הושלם', doneOn: todayIso }, getUser());
    setTimeout(home, 250);
  }));
  document.getElementById('all-staff')?.addEventListener('change', e => { window.__showAllStaff = e.target.checked; home(); });
}

const PAGES = { tasks: pages.tasksPage, orders: pages.ordersPage, budgets: pages.budgetsPage,
                events: pages.eventsPage, workplan: pages.workplanPage, waitlist: pages.waitlistPage,
                update: pages.updatePage };

async function route() {
  if (!getUser()) return login();
  if (!store.get()) await store.load();
  pages.resetUI();
  const name = location.hash.replace(/^#\/?/, '');
  if (PAGES[name]) page(PAGES[name]); else home();
  window.scrollTo(0, 0);
}

window.addEventListener('hashchange', route);
route().catch(err => { app.innerHTML = `<main class="page"><p class="alert">שגיאה בטעינה: ${esc(err.message)}</p></main>`; });

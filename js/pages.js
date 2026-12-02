// מסכי העדכון וההזנה: משימות, רכש, תקציבים, אירועים, רשימת המתנה, תוכנית העבודה,
// ומסך "עדכון שבועי" שמרכז את שגרת העדכון של המזכירה.
import * as store from './store.js?v=202612021631';
import { STAGES } from './demo.js?v=202612021631';
import { THRESHOLDS as T } from './config.js?v=202612021631';
import { esc, fmtDate, fmtDateFull, shekel, pct, daysBetween, iso, parse, addDays,
         DAY_LETTERS, DAY_NAMES, weekStart } from './util.js?v=202612021631';

const todayIso = iso(new Date());

// ---------- form helpers ----------
// field: { k, label, type: text|number|date|time|select|textarea, options?, req?, wide?, hint? }
function fieldHTML(f, v) {
  const val = v ?? '';
  const req = f.req ? 'required' : '';
  let input;
  if (f.type === 'select') {
    input = `<select name="${f.k}" ${req}>${f.options.map(o => {
      const [value, label] = Array.isArray(o) ? o : [o, o];
      return `<option value="${esc(value)}" ${String(value) === String(val) ? 'selected' : ''}>${esc(label)}</option>`;
    }).join('')}</select>`;
  } else if (f.type === 'textarea') {
    input = `<textarea name="${f.k}" rows="2">${esc(val)}</textarea>`;
  } else {
    input = `<input name="${f.k}" type="${f.type || 'text'}" value="${esc(val)}" ${req} ${f.type === 'number' ? 'min="0" step="any"' : ''}>`;
  }
  return `<label class="${f.wide ? 'wide' : ''}"><span>${f.label}${f.req ? ' *' : ''}</span>${input}${f.hint ? `<small>${f.hint}</small>` : ''}</label>`;
}
function readForm(form, fields) {
  const fd = new FormData(form), out = {};
  fields.forEach(f => {
    let v = fd.get(f.k);
    if (f.type === 'number') v = v === '' || v === null ? null : Number(v);
    else if (v === '' && f.type === 'date') v = null;
    out[f.k] = v;
  });
  return out;
}
function editor(id, title, fields, values, { onDelete, extraButtons = '' } = {}) {
  return `<form class="editor" id="${id}">
    <h3>${title}</h3>
    <div class="fields">${fields.map(f => fieldHTML(f, values?.[f.k])).join('')}</div>
    <div class="actions"><button class="primary">שמירה</button>
      <button type="button" class="ghost" data-cancel>ביטול</button>${extraButtons}
      ${onDelete ? '<button type="button" class="danger" data-delete>מחיקה</button>' : ''}</div>
  </form>`;
}
function wireEditor(id, fields, { onSave, onCancel, onDelete }) {
  const form = document.getElementById(id);
  if (!form) return;
  form.addEventListener('submit', e => { e.preventDefault(); onSave(readForm(form, fields)); });
  form.querySelector('[data-cancel]')?.addEventListener('click', onCancel);
  const del = form.querySelector('[data-delete]');
  if (del && onDelete) {
    // אישור מחיקה בתוך הדף (בלי חלון קופץ של הדפדפן)
    del.addEventListener('click', () => {
      if (del.dataset.armed) return onDelete();
      del.dataset.armed = '1'; del.textContent = 'ללחוץ שוב לאישור המחיקה';
    });
  }
  form.querySelector('input,select,textarea')?.focus();
}
const pageHead = (title, sub, right = '') =>
  `<a href="#/" class="back">→ למסך הבית</a><div class="page-head"><div><h2>${title}</h2>${sub ? `<p class="page-sub">${sub}</p>` : ''}</div>${right}</div>`;
const saved = msg => `<div class="saved" role="status">${msg}</div>`;

// UI state per page (which item is open for editing)
const ui = { edit: null, flash: '' };
export function resetUI() { ui.edit = null; ui.flash = ''; }
function flash() { const f = ui.flash; ui.flash = ''; return f ? saved(f) : ''; }

// ---------- tasks ----------
function openFor(createdOn) {
  const n = daysBetween(createdOn, new Date());
  return n <= 0 ? 'נפתחה היום' : n === 1 ? 'פתוחה יום אחד' : `פתוחה ${n} ימים`;
}
const TASK_FIELDS = [
  { k: 'title', label: 'כותרת', req: true, wide: true },
  { k: 'due', label: 'תאריך יעד', type: 'date' },
  { k: 'priority', label: 'עדיפות', type: 'select', options: ['דחוף', 'רגיל', 'נמוך'] },
  { k: 'source', label: 'מקור', type: 'select', options: ['', 'מייל', 'טלפון', 'ישיבה', 'משרד החינוך', 'עירייה', 'אחר'] },
  { k: 'status', label: 'סטטוס', type: 'select', options: ['פתוח', 'ממתין לגורם אחר', 'הושלם'] },
  { k: 'waitingFor', label: 'ממתין ל־', hint: 'רק בסטטוס "ממתין לגורם אחר"' },
  { k: 'notes', label: 'הערות', type: 'textarea', wide: true },
];
export function tasksPage(ctx) {
  const s = store.get();
  const open = s.tasks.filter(t => t.status !== 'הושלם').sort((a, b) => (a.due || '9999').localeCompare(b.due || '9999'));
  const done = s.tasks.filter(t => t.status === 'הושלם');
  const editing = ui.edit === 'new' ? {} : s.tasks.find(t => t.id === ui.edit);
  const row = t => `<tr class="${t.due && t.due < todayIso && t.status !== 'הושלם' ? 'late' : ''}">
    <td><b>${esc(t.title)}</b>${t.notes ? `<small>${esc(t.notes)}</small>` : ''}</td>
    <td>${t.createdOn ? `${fmtDateFull(t.createdOn)}<small>${t.status === 'הושלם' && t.doneOn ? `הושלמה ${fmtDateFull(t.doneOn)}` : openFor(t.createdOn)}</small>` : '—'}</td>
    <td>${t.due ? fmtDateFull(t.due) : '—'}</td><td>${t.priority}</td><td>${esc(t.status)}${t.waitingFor ? ` (${esc(t.waitingFor)})` : ''}</td>
    <td>${esc(t.source || '')}</td><td>${esc(t.createdBy || '')}</td>
    <td><button class="link" data-edit="${t.id}">עריכה</button></td></tr>`;
  ctx.render(`${pageHead('משימות המנהל', 'גם המזכירה יכולה להוסיף משימות למנהל.', '<button class="primary" data-new>+ משימה חדשה</button>')}
    ${flash()}
    ${editing ? editor('ed', ui.edit === 'new' ? 'משימה חדשה' : `עריכת משימה · נפתחה ${fmtDateFull(editing.createdOn)} ע"י ${esc(editing.createdBy || '')}`, TASK_FIELDS, editing, { onDelete: ui.edit !== 'new' }) : ''}
    <table class="data"><thead><tr><th>משימה</th><th>נפתחה</th><th>תאריך יעד</th><th>עדיפות</th><th>סטטוס</th><th>מקור</th><th>נרשם ע"י</th><th></th></tr></thead>
    <tbody>${open.map(row).join('') || '<tr><td colspan="8" class="empty">אין משימות פתוחות</td></tr>'}</tbody></table>
    ${done.length ? `<details class="archive"><summary>ארכיון – ${done.length} משימות שהושלמו</summary><table class="data"><tbody>${done.map(row).join('')}</tbody></table></details>` : ''}`);
  bindList(ctx, 'tasks', TASK_FIELDS, editing, v => ({ ...v, createdBy: editing?.createdBy || ctx.user,
    createdOn: editing?.createdOn || todayIso,
    doneOn: v.status === 'הושלם' ? (editing?.doneOn || todayIso) : null }));
}

// ---------- orders ----------
function sectionOptions(s) { return s.budgets.map(b => [b.id, `${b.org} – ${b.name}`]); }
function orderFields(s) {
  return [
    { k: 'desc', label: 'תיאור הפריט או השירות', req: true, wide: true },
    { k: 'category', label: 'קטגוריה', type: 'select', options: ['ציוד', 'ערכות אבחון', 'ספרות מקצועית', 'השתלמויות', 'הדרכות', 'ריהוט', 'כיבוד', 'שירות חיצוני', 'אחר'] },
    { k: 'section', label: 'סעיף תקציב', type: 'select', options: sectionOptions(s), req: true },
    { k: 'supplier', label: 'ספק' },
    { k: 'estimate', label: 'סכום משוער (₪)', type: 'number', req: true },
    { k: 'actual', label: 'סכום בפועל (₪)', type: 'number', hint: 'מתמלא בשלב "התקבלה חשבונית לתשלום"' },
    { k: 'stage', label: 'שלב נוכחי', type: 'select', options: STAGES.map((n, i) => [i, n]) },
    { k: 'cityOrderNo', label: 'מספר הזמנה בעירייה' },
    { k: 'notes', label: 'הערות', type: 'textarea', wide: true },
  ];
}
export function ordersPage(ctx) {
  const s = store.get();
  const fields = orderFields(s);
  const editing = ui.edit === 'new' ? { stage: 0, section: s.budgets[0].id } : s.orders.find(o => o.id === ui.edit);
  const live = s.orders.filter(o => !o.cancelled);
  const secName = id => { const b = s.budgets.find(x => x.id === id); return b ? `${b.org} – ${b.name}` : ''; };
  const cols = STAGES.map((name, i) => {
    const items = live.filter(o => o.stage === i);
    return `<div class="col"><div class="col-head">${name}<b>${items.length}</b></div>
      ${items.map(o => {
        const days = daysBetween(o.stageSince, new Date());
        const stuck = i < 6 && days > T.orderStuckDays;
        return `<div class="card ${stuck ? 'stuck' : ''}">
          <button class="card-main" data-edit="${o.id}"><b>${esc(o.desc)}</b>
            <span>${shekel(o.actual ?? o.estimate)} · ${esc(secName(o.section))}</span>
            <small>${stuck ? `תקועה ${days} ימים` : `${days} ימים בשלב`}</small></button>
          <div class="moves">
            ${i > 0 ? `<button class="back-stage" data-back="${o.id}" title="החזרה לשלב: ${STAGES[i - 1]}">→ שלב קודם</button>` : ''}
            ${i < 6 ? `<button class="advance" data-advance="${o.id}" title="העברה לשלב: ${STAGES[i + 1]}">שלב הבא ←</button>` : ''}
          </div>
        </div>`;
      }).join('')}</div>`;
  }).join('');
  const cancelled = s.orders.filter(o => o.cancelled);
  ctx.render(`${pageHead('רכש והזמנות', 'לחיצה על כרטיס פותחת אותו לעריכה. הכפתורים בתחתית הכרטיס מעבירים את ההזמנה לשלב הבא או מחזירים אותה לשלב הקודם.', '<button class="primary" data-new>+ הזמנה חדשה</button>')}
    ${flash()}
    ${editing ? editor('ed', ui.edit === 'new' ? 'הזמנה חדשה' : 'עריכת הזמנה', fields, editing,
      { onDelete: ui.edit !== 'new', extraButtons: ui.edit !== 'new' ? '<button type="button" class="ghost" data-cancel-order>סימון כ"בוטל"</button>' : '' }) : ''}
    <div class="kanban">${cols}</div>
    ${cancelled.length ? `<details class="archive"><summary>${cancelled.length} הזמנות שבוטלו</summary><ul>${cancelled.map(o => `<li>${esc(o.desc)} · ${shekel(o.estimate)} <button class="link" data-restore="${o.id}">שחזור</button></li>`).join('')}</ul></details>` : ''}`);
  bindList(ctx, 'orders', fields, editing, v => {
    const prev = editing?.id ? editing : null;
    const stage = Number(v.stage);
    return { ...v, stage, cancelled: false,
      stageSince: !prev || prev.stage !== stage ? todayIso : prev.stageSince };
  });
  document.querySelectorAll('[data-advance]').forEach(b => b.addEventListener('click', () => {
    const o = s.orders.find(x => x.id === Number(b.dataset.advance));
    store.upsert('orders', { ...o, stage: o.stage + 1, stageSince: todayIso }, ctx.user);
    ui.flash = `"${o.desc}" הועברה לשלב: ${STAGES[o.stage]}`; ordersPage(ctx);
  }));
  document.querySelectorAll('[data-back]').forEach(b => b.addEventListener('click', () => {
    const o = s.orders.find(x => x.id === Number(b.dataset.back));
    store.upsert('orders', { ...o, stage: o.stage - 1, stageSince: todayIso }, ctx.user);
    ui.flash = `"${o.desc}" הוחזרה לשלב: ${STAGES[o.stage]}`; ordersPage(ctx);
  }));
  document.querySelector('[data-cancel-order]')?.addEventListener('click', () => {
    store.upsert('orders', { ...editing, cancelled: true }, ctx.user);
    ui.edit = null; ui.flash = 'ההזמנה סומנה כ"בוטל"'; ordersPage(ctx);
  });
  document.querySelectorAll('[data-restore]').forEach(b => b.addEventListener('click', () => {
    const o = s.orders.find(x => x.id === Number(b.dataset.restore));
    store.upsert('orders', { ...o, cancelled: false }, ctx.user); ordersPage(ctx);
  }));
}

// ---------- budgets ----------
export function budgetsPage(ctx) {
  const s = store.get();
  const commit = id => s.orders.filter(o => o.section === id && o.stage < 6 && !o.cancelled).reduce((a, o) => a + (o.actual ?? o.estimate), 0);
  const rows = s.budgets.map(b => {
    const c = commit(b.id);
    return `<tr data-row="${b.id}"><td>${b.org}</td><td><b>${b.name}</b></td>
      <td><input type="number" min="0" step="any" name="approved" value="${b.approved}"></td>
      <td><input type="number" min="0" step="any" name="spent" value="${b.spent}"></td>
      <td>${shekel(c)}</td><td class="bal">${shekel(b.approved - b.spent - c)}</td>
      <td class="used">${pct((b.spent + c) / b.approved)}</td></tr>`;
  }).join('');
  ctx.render(`${pageHead('תקציבים', 'עדכון שבועי: מעתיקים את "ניצול בפועל" מהדוח במערכת "אוטומציה". ההתחייבויות מחושבות לבד מההזמנות הפתוחות.')}
    ${flash()}
    <form id="bud" class="editor flat">
      <div class="fields"><label><span>תאריך הדוח ב"אוטומציה" *</span><input type="date" name="reportDate" required value="${s.updated.budgets?.reportDate || todayIso}"></label></div>
      <table class="data"><thead><tr><th>ארגון</th><th>סעיף</th><th>תקציב מאושר (₪)</th><th>ניצול בפועל (₪)</th><th>התחייבויות</th><th>יתרה</th><th>ניצול כולל</th></tr></thead>
      <tbody>${rows}</tbody></table>
      <div class="actions"><button class="primary">שמירת התקציבים</button></div>
    </form>`);
  const form = document.getElementById('bud');
  form.addEventListener('input', e => {
    const tr = e.target.closest('tr'); if (!tr) return;
    const id = tr.dataset.row, a = Number(tr.querySelector('[name=approved]').value) || 0, sp = Number(tr.querySelector('[name=spent]').value) || 0, c = commit(id);
    tr.querySelector('.bal').textContent = shekel(a - sp - c);
    tr.querySelector('.used').textContent = a ? pct((sp + c) / a) : '—';
  });
  form.addEventListener('submit', e => {
    e.preventDefault();
    const data = [...form.querySelectorAll('tr[data-row]')].map(tr => ({
      id: tr.dataset.row, approved: Number(tr.querySelector('[name=approved]').value) || 0,
      spent: Number(tr.querySelector('[name=spent]').value) || 0 }));
    store.saveBudgets(data, form.reportDate.value, ctx.user);
    ui.flash = 'התקציבים נשמרו'; budgetsPage(ctx);
  });
}

// ---------- events ----------
function whereOn(s, name, dateIso) {
  if (!name || !dateIso) return '';
  const p = s.workplan.staff.find(x => x.name === name);
  const dow = parse(dateIso).getDay();
  if (!p || dow > 4) return '';
  return p.days[dow] ? `לפי תוכנית העבודה, ביום ${DAY_NAMES[dow]} ${name} נמצא/ת ב: ${p.days[dow]}` : `לפי תוכנית העבודה, ${name} לא עובד/ת ביום ${DAY_NAMES[dow]}`;
}
function eventFields(s) {
  const psy = s.workplan.staff.filter(p => p.role.startsWith('פסיכולוג') || p.role.startsWith('עובדת')).map(p => p.name);
  return [
    { k: 'title', label: 'כותרת', req: true, wide: true },
    { k: 'type', label: 'סוג', type: 'select', options: ['ועדת השמה', 'ועדת זכאות ואפיון', 'ישיבה רב-מקצועית', 'אירוע עירוני', 'חירום', 'אחר'] },
    { k: 'date', label: 'תאריך', type: 'date', req: true },
    { k: 'time', label: 'שעה', type: 'time' },
    { k: 'place', label: 'מקום' },
    { k: 'psychologist', label: 'פסיכולוג/ית משובץ/ת', type: 'select', options: [['', '— טרם שובץ —'], ...psy] },
    { k: 'notes', label: 'הערות', type: 'textarea', wide: true },
  ];
}
export function eventsPage(ctx) {
  const s = store.get();
  const fields = eventFields(s);
  const editing = ui.edit === 'new' ? { date: todayIso } : s.events.find(e => e.id === ui.edit);
  const upcoming = s.events.filter(e => e.date >= iso(weekStart(new Date()))).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  const past = s.events.filter(e => e.date < iso(weekStart(new Date())));
  const row = e => `<tr class="${e.psychologist ? '' : 'late'}"><td>${fmtDateFull(e.date)} ${esc(e.time || '')}</td><td><b>${esc(e.title)}</b></td>
    <td>${esc(e.type)}</td><td>${esc(e.place || '')}</td><td>${e.psychologist ? esc(e.psychologist) : '<b class="bad">טרם שובץ</b>'}</td>
    <td><button class="link" data-edit="${e.id}">עריכה</button></td></tr>`;
  ctx.render(`${pageHead('אירועים וועדות', 'אירועים שדורשים נוכחות פסיכולוג. בבחירת פסיכולוג מוצג איפה הוא אמור להיות באותו יום.', '<button class="primary" data-new>+ אירוע חדש</button>')}
    ${flash()}
    ${editing ? editor('ed', ui.edit === 'new' ? 'אירוע חדש' : 'עריכת אירוע', fields, editing, { onDelete: ui.edit !== 'new' }) + '<p id="where" class="where"></p>' : ''}
    <table class="data"><thead><tr><th>מתי</th><th>אירוע</th><th>סוג</th><th>מקום</th><th>פסיכולוג/ית</th><th></th></tr></thead>
    <tbody>${upcoming.map(row).join('') || '<tr><td colspan="6" class="empty">אין אירועים קרובים</td></tr>'}</tbody></table>
    ${past.length ? `<details class="archive"><summary>${past.length} אירועים שעברו</summary><table class="data"><tbody>${past.map(row).join('')}</tbody></table></details>` : ''}`);
  bindList(ctx, 'events', fields, editing, v => v);
  const form = document.getElementById('ed');
  if (form) {
    const upd = () => { document.getElementById('where').textContent = whereOn(s, form.psychologist.value, form.date.value); };
    form.addEventListener('change', upd); upd();
  }
}

// ---------- waitlist ----------
const WL_FIELDS = [
  { k: 'weekOf', label: 'נכון לתאריך', type: 'date', req: true },
  { k: 'total', label: 'סך הממתינים', type: 'number', req: true },
  { k: 'urgent', label: 'מתוכם דחופים', type: 'number', req: true },
  { k: 'longestWeeks', label: 'ההמתנה הארוכה (שבועות)', type: 'number', req: true },
  { k: 'entered', label: 'נכנסו לטיפול השבוע', type: 'number' },
  { k: 'joined', label: 'הצטרפו לרשימה השבוע', type: 'number' },
  { k: 't1', label: 'טיפול רגשי', type: 'number' },
  { k: 't2', label: 'הדרכת הורים', type: 'number' },
  { k: 't3', label: 'אבחון', type: 'number' },
  { k: 't4', label: 'אחר', type: 'number' },
];
export function waitlistPage(ctx) {
  const s = store.get();
  const last = s.waitlist.at(-1) || {};
  const init = { ...last, weekOf: todayIso, t1: last.byType?.['טיפול רגשי'], t2: last.byType?.['הדרכת הורים'], t3: last.byType?.['אבחון'], t4: last.byType?.['אחר'] };
  const hist = [...s.waitlist].reverse().map(w => `<tr><td>${fmtDateFull(w.weekOf)}</td><td><b>${w.total}</b></td><td>${w.urgent}</td><td>${w.longestWeeks}</td><td>${w.entered ?? ''}</td><td>${w.joined ?? ''}</td></tr>`).join('');
  ctx.render(`${pageHead('רשימת המתנה – מרכז טיפולי', 'מספרים מסוכמים בלבד, בלי שמות ובלי פרטים מזהים. הטופס נפתח עם נתוני השבוע הקודם, ומעדכנים רק מה שהשתנה.')}
    ${flash()}
    ${editor('wl', 'תמונת מצב שבועית', WL_FIELDS, init)}
    <h3 class="sub">היסטוריה</h3>
    <table class="data"><thead><tr><th>נכון ל־</th><th>ממתינים</th><th>דחופים</th><th>המתנה ארוכה (שב')</th><th>נכנסו</th><th>הצטרפו</th></tr></thead><tbody>${hist}</tbody></table>`);
  wireEditor('wl', WL_FIELDS, {
    onSave: v => {
      store.saveWaitlistWeek({ weekOf: v.weekOf, total: v.total, urgent: v.urgent, longestWeeks: v.longestWeeks,
        entered: v.entered, joined: v.joined,
        byType: { 'טיפול רגשי': v.t1 || 0, 'הדרכת הורים': v.t2 || 0, 'אבחון': v.t3 || 0, 'אחר': v.t4 || 0 } }, ctx.user);
      ui.flash = 'תמונת המצב נשמרה'; waitlistPage(ctx);
    },
    onCancel: () => { location.hash = '#/'; },
  });
}

// ---------- work plan (view) ----------
export function workplanPage(ctx) {
  const s = store.get();
  const roles = ['פסיכולוג', 'עובדת סוציאלית', 'מטפלת', 'סטודנט', 'מזכירה'];
  const groups = roles.map(r => [r, s.workplan.staff.filter(p => p.role.startsWith(r))]);
  const dow = new Date().getDay();
  ctx.render(`${pageHead('תוכנית העבודה', 'מוזנת פעם בשנה משלושת קובצי האקסל. טעינת קבצים מתוך האתר תיבנה בשלב ג\'; כרגע מוצגת תוכנית ההדגמה.')}
    <table class="data grid-plan"><thead><tr><th>שם</th><th>תפקיד</th><th>היקף</th>${[0, 1, 2, 3, 4].map(i => `<th class="${i === dow ? 'today' : ''}">יום ${DAY_LETTERS[i]}</th>`).join('')}</tr></thead>
    <tbody>${groups.map(([r, list]) => list.map(p => `<tr><td><b>${esc(p.name)}</b>${p.supervisor ? `<small>מדריך/ה: ${esc(p.supervisor)}</small>` : ''}</td><td>${esc(p.role)}</td><td>${esc(p.pct)}</td>
      ${p.days.map((d, i) => `<td class="${i === dow ? 'today' : ''}">${esc(d)}</td>`).join('')}</tr>`).join('')).join('')}</tbody></table>`);
}

// ---------- weekly update hub ----------
export function updatePage(ctx) {
  const s = store.get();
  const items = [
    ['orders', 'רכש והזמנות', 'להעביר הזמנות לשלב הבא, להוסיף הזמנות חדשות ולמלא סכום בפועל כשמגיעה חשבונית.'],
    ['budgets', 'תקציבים', 'להעתיק את הניצול בפועל של 10 הסעיפים מהדוח ב"אוטומציה".'],
    ['events', 'אירועים וועדות', 'להוסיף את האירועים והוועדות של השבוע הקרוב ולשבץ פסיכולוגים.'],
    ['waitlist', 'רשימת המתנה', 'להזין את תמונת המצב השבועית של רשימת ההמתנה.'],
    ['tasks', 'משימות למנהל', 'להוסיף משימות שהגיעו במהלך השבוע (טלפונים, מיילים).'],
  ];
  const week = iso(weekStart(new Date()));
  ctx.render(`${pageHead('עדכון שבועי', 'שגרת העדכון של המזכירה, פעם בשבוע. רכיב שעודכן מאז יום ראשון מסומן כמעודכן.')}
    <ol class="checklist">${items.map(([k, title, desc]) => {
      const u = s.updated[k], fresh = u && u.at >= week;
      return `<li class="${fresh ? 'fresh' : ''}"><a href="#/${k}"><span class="mark">${fresh ? '✓' : ''}</span>
        <div><b>${title}</b><p>${desc}</p></div>
        <small>${u ? `עודכן ${fmtDateFull(u.at)} · ${esc(u.by)}` : 'טרם עודכן'}</small></a></li>`;
    }).join('')}</ol>`);
}

// ---------- shared list wiring ----------
function bindList(ctx, collection, fields, editing, transform) {
  const pageFn = { tasks: tasksPage, orders: ordersPage, events: eventsPage }[collection];
  document.querySelector('[data-new]')?.addEventListener('click', () => { ui.edit = 'new'; pageFn(ctx); window.scrollTo(0, 0); });
  document.querySelectorAll('[data-edit]').forEach(b => b.addEventListener('click', () => {
    ui.edit = Number(b.dataset.edit); pageFn(ctx); window.scrollTo(0, 0);
  }));
  if (!editing) return;
  wireEditor('ed', fields, {
    onSave: v => {
      const item = transform({ ...(editing.id ? editing : {}), ...v });
      store.upsert(collection, item, ctx.user);
      ui.flash = 'נשמר'; ui.edit = null; pageFn(ctx);
    },
    onCancel: () => { ui.edit = null; pageFn(ctx); },
    onDelete: () => { store.remove(collection, editing.id, ctx.user); ui.flash = 'נמחק'; ui.edit = null; pageFn(ctx); },
  });
}

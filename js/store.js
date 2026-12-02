// שכבת הנתונים. במצב הדגמה הנתונים נשמרים בדפדפן בלבד (localStorage).
// בשלב 0 יתווסף כאן חיבור ל-Supabase, בלי לשנות את שאר הקוד.
import { DEMO_MODE } from './config.js?v=202612021631';
import { buildDemo } from './demo.js?v=202612021631';
import { iso } from './util.js?v=202612021631';

const KEY = 'dimona-dashboard-demo-v2';
let state = null;

function persist() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* אחסון לא זמין – ממשיכים בזיכרון */ }
}

export async function load() {
  if (!DEMO_MODE) throw new Error('חיבור למסד הנתונים עדיין לא הוגדר');
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { saved = null; }
  // נתוני ההדגמה מתחדשים פעם ביום, כדי שהתאריכים יישארו רלוונטיים
  if (!saved || saved.builtOn !== iso(new Date())) {
    saved = { ...buildDemo(new Date()), builtOn: iso(new Date()) };
  }
  const workplan = await fetch('data/demo-workplan.json').then(r => r.json());
  state = { ...saved, workplan };
  persist();
  return state;
}

export const get = () => state;

export function touch(component, by) {
  state.updated[component] = { ...state.updated[component], at: iso(new Date()), by };
}

export function addTask(task, by) {
  state.tasks.push({ id: state.nextId++, status: 'פתוח', priority: 'רגיל', due: null, source: '',
                     waitingFor: '', notes: '', createdBy: by, createdOn: iso(new Date()), ...task });
  touch('tasks', by); persist();
}

export function updateTask(id, patch, by) {
  const t = state.tasks.find(x => x.id === id);
  if (t) Object.assign(t, patch);
  touch('tasks', by); persist();
}

// פעולות כלליות על אוסף (tasks / orders / events)
export function upsert(collection, item, by) {
  const list = state[collection];
  if (item.id) {
    const cur = list.find(x => x.id === item.id);
    if (cur) Object.assign(cur, item); else list.push(item);
  } else {
    item.id = state.nextId++;
    list.push(item);
  }
  touch(collection, by); persist();
  return item;
}

export function remove(collection, id, by) {
  state[collection] = state[collection].filter(x => x.id !== id);
  touch(collection, by); persist();
}

export function saveBudgets(rows, reportDate, by) {
  rows.forEach(r => Object.assign(state.budgets.find(b => b.id === r.id), r));
  touch('budgets', by);
  state.updated.budgets.reportDate = reportDate;
  persist();
}

export function saveWaitlistWeek(week, by) {
  const i = state.waitlist.findIndex(w => w.weekOf === week.weekOf);
  if (i >= 0) state.waitlist[i] = week; else state.waitlist.push(week);
  state.waitlist.sort((a, b) => a.weekOf.localeCompare(b.weekOf));
  touch('waitlist', by); persist();
}

export function resetDemo() {
  try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ }
}

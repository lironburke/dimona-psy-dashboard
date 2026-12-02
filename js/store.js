// שכבת הנתונים. במצב הדגמה הנתונים נשמרים בדפדפן בלבד (localStorage).
// בשלב 0 יתווסף כאן חיבור ל-Supabase, בלי לשנות את שאר הקוד.
import { DEMO_MODE } from './config.js';
import { buildDemo } from './demo.js';
import { iso } from './util.js';

const KEY = 'dimona-dashboard-demo-v1';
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
                     waitingFor: '', notes: '', createdBy: by, ...task });
  touch('tasks', by); persist();
}

export function updateTask(id, patch, by) {
  const t = state.tasks.find(x => x.id === id);
  if (t) Object.assign(t, patch);
  touch('tasks', by); persist();
}

export function resetDemo() {
  try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ }
}

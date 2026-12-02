export const addDays = (date, n) => { const x = new Date(date); x.setDate(x.getDate() + n); return x; };
export const iso = date => {
  const x = new Date(date);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
};
export const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const daysBetween = (a, b) => Math.round((parse(iso(b)) - parse(iso(a))) / 864e5);
export const fmtDate = s => { if (!s) return ''; const [y, m, d] = s.split('-'); return `${Number(d)}.${Number(m)}`; };
export const fmtDateFull = s => { if (!s) return ''; const [y, m, d] = s.split('-'); return `${d}/${m}/${y}`; };
export const shekel = n => (n < 0 ? '‎-' : '') + '₪' + Math.abs(Math.round(n)).toLocaleString('he-IL');
export const pct = x => Math.round(x * 100) + '%';
export const DAY_NAMES = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];
export const DAY_LETTERS = ["א'", "ב'", "ג'", "ד'", "ה'", "ו'", "ש'"];
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const weekStart = date => addDays(date, -new Date(date).getDay()); // יום ראשון
// חלק השנה הקלנדרית שחלף (לחישוב קצב ניצול צפוי)
export const yearFraction = date => {
  const x = new Date(date), start = new Date(x.getFullYear(), 0, 1), end = new Date(x.getFullYear() + 1, 0, 1);
  return (x - start) / (end - start);
};

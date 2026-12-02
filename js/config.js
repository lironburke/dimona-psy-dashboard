// הגדרות חיבור למסד הנתונים (Supabase).
// כל עוד השדות ריקים, האתר עובד במצב הדגמה עם נתונים בדויים בלבד.
// המפתח הציבורי (anon key) של Supabase מיועד לשימוש בדפדפן; ההגנה על הנתונים
// נעשית בכללי הרשאה (Row Level Security) במסד הנתונים, שיוגדרו בשלב 0.
export const SUPABASE_URL = '';
export const SUPABASE_ANON_KEY = '';

export const DEMO_MODE = !SUPABASE_URL || !SUPABASE_ANON_KEY;

// ספי התראה (ניתנים לשינוי)
export const THRESHOLDS = {
  orderStuckDays: 14,      // הזמנה באותו שלב יותר מ-X ימים = תקועה
  budgetWarn: 0.8,         // ניצול + התחייבויות מעל 80% = צהוב
  budgetOver: 1.0,         // מעל 100% = אדום
  budgetUnderGap: 0.25,    // ניצול נמוך מהקצב הצפוי ב-25 נקודות אחוז = אפור
  waitlistMaxWeeks: 12,    // המתנה ארוכה מ-X שבועות = התראה
  staleDays: 8,            // רכיב שלא עודכן יותר מ-X ימים
};

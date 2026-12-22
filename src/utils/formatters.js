import * as XLSX from 'xlsx';

export function getTodayISO() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getCurrentMonthISO() {
  return getTodayISO().slice(0, 7);
}

export function getGreetingArabic() {
  const hour = new Date().getHours();
  if (hour < 12) return { text: 'صباح الخير، أهلاً بك', emoji: '☀️' };
  if (hour < 17) return { text: 'يومك سعيد، أهلاً بك', emoji: '🌤️' };
  return { text: 'مساء الخير، أهلاً بك', emoji: '🌙' };
}

export function formatArabicDateFull(dateInput = new Date()) {
  const d = typeof dateInput === 'string' ? new Date(`${dateInput}T00:00:00`) : dateInput;
  if (Number.isNaN(d.getTime())) return String(dateInput || '');
  return new Intl.DateTimeFormat('ar-EG', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(d);
}

export function formatArabicDateShort(dateInput) {
  if (!dateInput) return '—';
  const d =
    typeof dateInput === 'object' && dateInput?.toDate
      ? dateInput.toDate()
      : typeof dateInput === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateInput)
      ? new Date(`${dateInput}T00:00:00`)
      : new Date(dateInput);
  if (Number.isNaN(d.getTime())) return String(dateInput);
  return new Intl.DateTimeFormat('ar-EG', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(d);
}

export function formatCurrency(amount, currency = 'ج.م') {
  const num = Number(amount || 0);
  return `${num.toLocaleString('ar-EG', { maximumFractionDigits: 2 })} ${currency}`;
}

export function formatTime12(time24) {
  if (!time24) return '—';
  const [hStr, mStr = '00'] = String(time24).split(':');
  const h = Number(hStr);
  if (Number.isNaN(h)) return time24;
  const period = h >= 12 ? 'م' : 'ص';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${mStr.padStart(2, '0')} ${period}`;
}

export const APPOINTMENT_STATUS = {
  new: { label: 'جديد', color: 'bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-300' },
  confirmed: { label: 'مؤكد', color: 'bg-teal-100 text-teal-800 dark:bg-teal-900/40 dark:text-teal-300' },
  attended: { label: 'حضر', color: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300' },
  completed: { label: 'تم الكشف', color: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-900/40 dark:text-indigo-300' },
  noshow: { label: 'لم يحضر', color: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300' },
  cancelled: { label: 'ملغي', color: 'bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300' },
};

export const VISIT_TYPES = [
  'كشف جديد',
  'استشارة',
  'متابعة',
  'طوارئ',
  'إجراء طبي',
];

export const PAYMENT_METHODS = [
  { value: 'cash', label: 'نقدي (كاش)' },
  { value: 'card', label: 'بطاقة بنكية' },
  { value: 'transfer', label: 'تحويل إلكتروني / إنستاباي' },
  { value: 'wallet', label: 'محفظة إلكترونية' },
];

export const EXPENSE_CATEGORIES = [
  'إيجار ومرافق',
  'رواتب ومكافآت',
  'مستلزمات طبية',
  'أدوات وتعقيم',
  'صيانة ونظافة',
  'تسويق وإعلانات',
  'أخرى',
];

export function exportToExcel(rows, filename = 'report.xlsx', sheetName = 'تقرير') {
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheetName);
  XLSX.writeFile(wb, filename);
}

export function downloadJSON(data, filename = 'clinic-backup.json') {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

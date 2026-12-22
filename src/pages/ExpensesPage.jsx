import { useState, useMemo } from 'react';
import { Receipt, Plus, Trash2, Search, Download } from 'lucide-react';
import { useClinicData } from '../contexts/ClinicDataContext';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { COLLECTIONS, createDocument, deleteDocument } from '../firebase/services';
import {
  getTodayISO,
  formatArabicDateShort,
  formatCurrency,
  EXPENSE_CATEGORIES,
  exportToExcel,
} from '../utils/formatters';
import { Modal } from '../components/Modal';
import { EmptyState, PageLoader, StatCard } from '../components/UI';

export function ExpensesPage() {
  const { expenses, settings, stats, syncLoading } = useClinicData();
  const { permissions, profile } = useAuth();
  const toast = useToast();

  const [queryText, setQueryText] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    title: '',
    category: EXPENSE_CATEGORIES[0],
    amount: '',
    date: getTodayISO(),
    notes: '',
  });

  const filtered = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    return expenses.filter((e) => {
      if (!q) return true;
      return e.title?.toLowerCase().includes(q) || e.category?.toLowerCase().includes(q);
    });
  }, [expenses, queryText]);

  const totalFiltered = useMemo(
    () => filtered.reduce((s, e) => s + Number(e.amount || 0), 0),
    [filtered]
  );

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.title.trim() || !form.amount) {
      toast.error('يرجى إدخال وصف المصروف والمبلغ');
      return;
    }
    setSaving(true);
    try {
      await createDocument(COLLECTIONS.EXPENSES, {
        title: form.title.trim(),
        category: form.category,
        amount: Number(form.amount),
        date: form.date,
        notes: form.notes.trim(),
        recordedBy: profile?.displayName || '',
      });
      toast.success('تم تسجيل المصروف بنجاح');
      setModalOpen(false);
      setForm({ title: '', category: EXPENSE_CATEGORIES[0], amount: '', date: getTodayISO(), notes: '' });
    } catch (err) {
      toast.error(err?.message || 'تعذر تسجيل المصروف');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (exp) => {
    if (!window.confirm(`حذف المصروف "${exp.title}"؟`)) return;
    try {
      await deleteDocument(COLLECTIONS.EXPENSES, exp.id);
      toast.success('تم حذف المصروف');
    } catch (err) {
      toast.error(err?.message || 'تعذر الحذف');
    }
  };

  if (syncLoading) return <PageLoader label="جاري تحميل المصروفات..." />;

  return (
    <div className="space-y-5 animate-fade-in">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <StatCard
          title="مصروفات الشهر الحالي"
          value={formatCurrency(stats.monthExpenses, settings.currency)}
          icon={Receipt}
          accent="rose"
        />
        <StatCard
          title="إجمالي المعروض"
          value={formatCurrency(totalFiltered, settings.currency)}
          icon={Receipt}
          accent="amber"
        />
        <StatCard
          title="صافي أرباح الشهر"
          value={formatCurrency(stats.netMonth, settings.currency)}
          icon={Receipt}
          accent="emerald"
        />
      </div>

      <div className="clinic-card p-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[var(--text-muted)] absolute right-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            placeholder="بحث في المصروفات أو البند..."
            className="clinic-input pr-10"
          />
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() =>
              exportToExcel(
                filtered.map((e) => ({
                  'التاريخ': e.date,
                  'البند': e.title,
                  'التصنيف': e.category,
                  'المبلغ': e.amount,
                  'ملاحظات': e.notes || '',
                })),
                `expenses-${getTodayISO()}.xlsx`,
                'المصروفات'
              )
            }
            className="clinic-btn-secondary"
          >
            <Download className="w-4 h-4" />
            <span className="hidden sm:inline">Excel</span>
          </button>
          <button type="button" onClick={() => setModalOpen(true)} className="clinic-btn-primary">
            <Plus className="w-4 h-4" />
            <span>تسجيل مصروف</span>
          </button>
        </div>
      </div>

      <div className="clinic-card overflow-hidden">
        {filtered.length ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[var(--bg-subtle)] border-b border-[var(--border-color)] text-xs text-[var(--text-secondary)]">
                <tr>
                  <th className="py-3 px-4 text-right font-bold">التاريخ</th>
                  <th className="py-3 px-4 text-right font-bold">الوصف</th>
                  <th className="py-3 px-4 text-right font-bold">التصنيف</th>
                  <th className="py-3 px-4 text-right font-bold">المبلغ</th>
                  <th className="py-3 px-4 text-right font-bold">ملاحظات</th>
                  {permissions.isAdmin && <th className="py-3 px-4 text-center font-bold">حذف</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-color)]">
                {filtered.map((exp) => (
                  <tr key={exp.id} className="hover:bg-[var(--bg-subtle)]">
                    <td className="py-3 px-4 text-xs text-[var(--text-secondary)]">
                      {formatArabicDateShort(exp.date)}
                    </td>
                    <td className="py-3 px-4 font-bold">{exp.title}</td>
                    <td className="py-3 px-4">
                      <span className="rounded-full bg-[var(--bg-subtle)] border border-[var(--border-color)] px-2.5 py-0.5 text-xs font-bold">
                        {exp.category}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-extrabold text-rose-600">
                      {formatCurrency(exp.amount, settings.currency)}
                    </td>
                    <td className="py-3 px-4 text-xs text-[var(--text-secondary)]">{exp.notes || '—'}</td>
                    {permissions.isAdmin && (
                      <td className="py-3 px-4 text-center">
                        <button
                          type="button"
                          onClick={() => handleDelete(exp)}
                          className="p-2 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-900/30"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            icon={Receipt}
            title="لا توجد مصروفات مسجلة"
            description="سجل المصروفات اليومية لحساب صافي أرباح العيادة بدقة."
          />
        )}
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="تسجيل مصروف يومي" size="md">
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="sm:col-span-2">
              <label className="clinic-label">وصف المصروف *</label>
              <input
                type="text"
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="مثال: فاتورة كهرباء / مستلزمات تعقيم..."
                className="clinic-input"
              />
            </div>
            <div>
              <label className="clinic-label">التصنيف</label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="clinic-input"
              >
                {EXPENSE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="clinic-label">المبلغ *</label>
              <input
                type="number"
                required
                min="0"
                step="any"
                value={form.amount}
                onChange={(e) => setForm({ ...form, amount: e.target.value })}
                className="clinic-input"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="clinic-label">التاريخ</label>
              <input
                type="date"
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
                className="clinic-input"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="clinic-label">ملاحظات</label>
              <textarea
                rows="2"
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                className="clinic-input"
              />
            </div>
          </div>
          <div className="flex items-center justify-end gap-2 pt-3 border-t border-[var(--border-color)]">
            <button type="button" onClick={() => setModalOpen(false)} className="clinic-btn-secondary">إلغاء</button>
            <button type="submit" disabled={saving} className="clinic-btn-primary">
              {saving ? 'جاري الحفظ...' : 'حفظ المصروف'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

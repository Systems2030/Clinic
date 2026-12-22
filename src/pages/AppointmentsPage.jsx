import { useState, useMemo, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  CalendarDays,
  Plus,
  Edit3,
  Trash2,
  Clock,
  Filter,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import { useClinicData } from '../contexts/ClinicDataContext';
import { useToast } from '../contexts/ToastContext';
import {
  COLLECTIONS,
  createDocument,
  updateDocument,
  deleteDocument,
  checkAppointmentConflict,
} from '../firebase/services';
import {
  getTodayISO,
  formatArabicDateShort,
  formatTime12,
  APPOINTMENT_STATUS,
  VISIT_TYPES,
} from '../utils/formatters';
import { Modal } from '../components/Modal';
import { EmptyState, PageLoader } from '../components/UI';

const EMPTY_APPT = {
  patientId: '',
  doctorId: '',
  date: getTodayISO(),
  time: '10:00',
  visitType: 'كشف جديد',
  status: 'new',
  notes: '',
};

export function AppointmentsPage() {
  const { patients, appointments, doctors, syncLoading } = useClinicData();
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const [viewMode, setViewMode] = useState('day'); // day | week | month | all
  const [selectedDate, setSelectedDate] = useState(getTodayISO());
  const [statusFilter, setStatusFilter] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_APPT);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (searchParams.get('new') === '1') {
      const pid = searchParams.get('patientId') || '';
      openCreate(pid);
      searchParams.delete('new');
      searchParams.delete('patientId');
      setSearchParams(searchParams, { replace: true });
    }
  }, [searchParams]);

  const openCreate = (preselectedPatientId = '') => {
    setEditing(null);
    setForm({
      ...EMPTY_APPT,
      patientId: preselectedPatientId,
      doctorId: doctors[0]?.uid || doctors[0]?.id || '',
      date: selectedDate || getTodayISO(),
    });
    setModalOpen(true);
  };

  const openEdit = (appt) => {
    setEditing(appt);
    setForm({
      patientId: appt.patientId || '',
      doctorId: appt.doctorId || '',
      date: appt.date || getTodayISO(),
      time: appt.time || '10:00',
      visitType: appt.visitType || 'كشف جديد',
      status: appt.status || 'new',
      notes: appt.notes || '',
    });
    setModalOpen(true);
  };

  const filteredAppointments = useMemo(() => {
    const base = new Date(`${selectedDate}T00:00:00`);
    const weekStart = new Date(base);
    weekStart.setDate(base.getDate() - base.getDay());
    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekStart.getDate() + 6);
    const monthPrefix = selectedDate.slice(0, 7);

    return appointments
      .filter((a) => {
        if (statusFilter !== 'all' && a.status !== statusFilter) return false;
        if (viewMode === 'day') return a.date === selectedDate;
        if (viewMode === 'month') return String(a.date || '').startsWith(monthPrefix);
        if (viewMode === 'week') {
          const d = new Date(`${a.date}T00:00:00`);
          return d >= weekStart && d <= weekEnd;
        }
        return true;
      })
      .sort((a, b) => {
        const cmpDate = String(a.date || '').localeCompare(String(b.date || ''));
        if (cmpDate !== 0) return cmpDate;
        return String(a.time || '').localeCompare(String(b.time || ''));
      });
  }, [appointments, selectedDate, viewMode, statusFilter]);

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.patientId) {
      toast.error('يرجى اختيار المريض أولاً');
      return;
    }
    setSaving(true);
    try {
      const hasConflict = await checkAppointmentConflict({
        doctorId: form.doctorId,
        date: form.date,
        time: form.time,
        excludeId: editing?.id || null,
      });
      if (hasConflict) {
        toast.error('يوجد موعد آخر مسجل بالفعل لهذا الطبيب في نفس التاريخ والوقت!');
        setSaving(false);
        return;
      }

      const patient = patients.find((p) => p.id === form.patientId);
      const doctor = doctors.find((d) => (d.uid || d.id) === form.doctorId);

      const payload = {
        patientId: form.patientId,
        patientName: patient?.fullName || editing?.patientName || '',
        patientCode: patient?.code || editing?.patientCode || '',
        patientPhone: patient?.phone || editing?.patientPhone || '',
        doctorId: form.doctorId,
        doctorName: doctor?.displayName || editing?.doctorName || 'الطبيب',
        date: form.date,
        time: form.time,
        visitType: form.visitType,
        status: form.status,
        notes: form.notes.trim(),
      };

      if (editing) {
        await updateDocument(COLLECTIONS.APPOINTMENTS, editing.id, payload);
        toast.success('تم تعديل الموعد بنجاح');
      } else {
        await createDocument(COLLECTIONS.APPOINTMENTS, payload);
        toast.success('تم حجز الموعد بنجاح');
      }
      setModalOpen(false);
    } catch (err) {
      toast.error(err?.message || 'حدث خطأ أثناء حفظ الموعد');
    } finally {
      setSaving(false);
    }
  };

  const quickStatus = async (appt, status) => {
    try {
      await updateDocument(COLLECTIONS.APPOINTMENTS, appt.id, { status });
      toast.success(`تم تحديث الحالة إلى: ${APPOINTMENT_STATUS[status]?.label || status}`);
    } catch (err) {
      toast.error(err?.message || 'تعذر تحديث الحالة');
    }
  };

  const handleDelete = async (appt) => {
    if (!window.confirm(`حذف موعد المريض "${appt.patientName}"؟`)) return;
    try {
      await deleteDocument(COLLECTIONS.APPOINTMENTS, appt.id);
      toast.success('تم حذف الموعد');
    } catch (err) {
      toast.error(err?.message || 'تعذر حذف الموعد');
    }
  };

  if (syncLoading) return <PageLoader label="جاري تحميل جدول المواعيد..." />;

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Controls */}
      <div className="clinic-card p-4 flex flex-col xl:flex-row items-stretch xl:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-color)] p-1">
            {[
              { id: 'day', label: 'يومي' },
              { id: 'week', label: 'أسبوعي' },
              { id: 'month', label: 'شهري' },
              { id: 'all', label: 'الكل' },
            ].map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => setViewMode(v.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                  viewMode === v.id
                    ? 'bg-[var(--brand-primary)] text-white shadow-sm'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {v.label}
              </button>
            ))}
          </div>

          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="clinic-input !w-auto text-xs font-bold"
          />

          <div className="flex items-center gap-1.5">
            <Filter className="w-4 h-4 text-[var(--text-muted)]" />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="clinic-input !w-auto text-xs font-bold"
            >
              <option value="all">جميع الحالات</option>
              {Object.entries(APPOINTMENT_STATUS).map(([key, st]) => (
                <option key={key} value={key}>{st.label}</option>
              ))}
            </select>
          </div>
        </div>

        <button type="button" onClick={() => openCreate()} className="clinic-btn-primary">
          <Plus className="w-4 h-4" />
          <span>حجز موعد جديد</span>
        </button>
      </div>

      {/* Appointments Table */}
      <div className="clinic-card overflow-hidden">
        {filteredAppointments.length ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[var(--bg-subtle)] border-b border-[var(--border-color)] text-xs text-[var(--text-secondary)]">
                <tr>
                  <th className="py-3 px-4 text-right font-bold">التاريخ والوقت</th>
                  <th className="py-3 px-4 text-right font-bold">المريض</th>
                  <th className="py-3 px-4 text-right font-bold">الطبيب</th>
                  <th className="py-3 px-4 text-right font-bold">نوع الزيارة</th>
                  <th className="py-3 px-4 text-right font-bold">الحالة</th>
                  <th className="py-3 px-4 text-center font-bold">إجراءات سريعة</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-color)]">
                {filteredAppointments.map((a) => {
                  const st = APPOINTMENT_STATUS[a.status] || APPOINTMENT_STATUS.new;
                  return (
                    <tr key={a.id} className="hover:bg-[var(--bg-subtle)] transition-colors">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          <Clock className="w-4 h-4 text-[var(--brand-primary)] shrink-0" />
                          <div>
                            <p className="font-bold">{formatTime12(a.time)}</p>
                            <p className="text-[11px] text-[var(--text-secondary)]">
                              {formatArabicDateShort(a.date)}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-bold text-[var(--text-primary)]">{a.patientName || '—'}</p>
                        <p className="text-[11px] text-[var(--text-muted)]">
                          {a.patientCode ? `${a.patientCode} • ` : ''}{a.patientPhone || ''}
                        </p>
                      </td>
                      <td className="py-3 px-4 text-[var(--text-secondary)]">{a.doctorName || '—'}</td>
                      <td className="py-3 px-4">{a.visitType || 'كشف جديد'}</td>
                      <td className="py-3 px-4">
                        <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-bold ${st.color}`}>
                          {st.label}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center justify-center gap-1">
                          {a.status !== 'attended' && a.status !== 'completed' && (
                            <button
                              type="button"
                              onClick={() => quickStatus(a, 'attended')}
                              title="تسجيل حضور"
                              className="p-2 rounded-lg text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-900/30"
                            >
                              <CheckCircle2 className="w-4 h-4" />
                            </button>
                          )}
                          {a.status !== 'cancelled' && (
                            <button
                              type="button"
                              onClick={() => quickStatus(a, 'cancelled')}
                              title="إلغاء الموعد"
                              className="p-2 rounded-lg text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-900/30"
                            >
                              <XCircle className="w-4 h-4" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => openEdit(a)}
                            title="تعديل"
                            className="p-2 rounded-lg text-sky-600 hover:bg-sky-50 dark:hover:bg-sky-900/30"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(a)}
                            title="حذف"
                            className="p-2 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-900/30"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            icon={CalendarDays}
            title="لا توجد مواعيد في هذه الفترة"
            description="يمكنك تغيير التاريخ أو طريقة العرض (يومي / أسبوعي / شهري) أو حجز موعد جديد."
            action={
              <button type="button" onClick={() => openCreate()} className="clinic-btn-primary">
                <Plus className="w-4 h-4" />
                <span>حجز موعد جديد</span>
              </button>
            }
          />
        )}
      </div>

      {/* Create / Edit Appointment Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'تعديل الموعد' : 'حجز موعد جديد'}
        subtitle="يتم التحقق تلقائياً من عدم تعارض المواعيد وفق جدول الطبيب"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="sm:col-span-2">
              <label className="clinic-label">المريض *</label>
              <select
                required
                value={form.patientId}
                onChange={(e) => setForm({ ...form, patientId: e.target.value })}
                className="clinic-input"
              >
                <option value="">اختر المريض من قاعدة البيانات...</option>
                {patients
                  .filter((p) => !p.archived)
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.code} — {p.fullName} ({p.phone})
                    </option>
                  ))}
              </select>
            </div>
            <div>
              <label className="clinic-label">الطبيب</label>
              <select
                value={form.doctorId}
                onChange={(e) => setForm({ ...form, doctorId: e.target.value })}
                className="clinic-input"
              >
                {doctors.map((d) => (
                  <option key={d.uid || d.id} value={d.uid || d.id}>
                    {d.displayName} {d.specialty ? `(${d.specialty})` : ''}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="clinic-label">نوع الزيارة</label>
              <select
                value={form.visitType}
                onChange={(e) => setForm({ ...form, visitType: e.target.value })}
                className="clinic-input"
              >
                {VISIT_TYPES.map((vt) => (
                  <option key={vt} value={vt}>{vt}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="clinic-label">التاريخ *</label>
              <input
                type="date"
                required
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
                className="clinic-input"
              />
            </div>
            <div>
              <label className="clinic-label">الوقت *</label>
              <input
                type="time"
                required
                value={form.time}
                onChange={(e) => setForm({ ...form, time: e.target.value })}
                className="clinic-input"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="clinic-label">حالة الحجز</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className="clinic-input"
              >
                {Object.entries(APPOINTMENT_STATUS).map(([key, st]) => (
                  <option key={key} value={key}>{st.label}</option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="clinic-label">ملاحظات الحجز</label>
              <textarea
                rows="2"
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                placeholder="ملاحظات إضافية..."
                className="clinic-input"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-[var(--border-color)]">
            <button type="button" onClick={() => setModalOpen(false)} className="clinic-btn-secondary">
              إلغاء
            </button>
            <button type="submit" disabled={saving} className="clinic-btn-primary">
              {saving ? 'جاري التحقق والحفظ...' : editing ? 'حفظ التعديلات' : 'تأكيد الحجز'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

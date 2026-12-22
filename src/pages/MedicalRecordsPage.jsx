import { useState, useMemo, useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import {
  Stethoscope,
  Plus,
  Search,
  Edit3,
  Trash2,
  FileText,
  Lock,
  Calendar,
} from 'lucide-react';
import { useClinicData } from '../contexts/ClinicDataContext';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import {
  COLLECTIONS,
  createDocument,
  updateDocument,
  deleteDocument,
} from '../firebase/services';
import { getTodayISO, formatArabicDateShort } from '../utils/formatters';
import { Modal } from '../components/Modal';
import { EmptyState, PageLoader } from '../components/UI';

const EMPTY_RECORD = {
  patientId: '',
  visitDate: getTodayISO(),
  symptoms: '',
  diagnosis: '',
  examination: '',
  treatment: '',
  dosageDuration: '',
  labsRequested: '',
  radiologyRequested: '',
  doctorNotes: '',
  nextFollowUp: '',
};

export function MedicalRecordsPage() {
  const { patients, medicalRecords, syncLoading } = useClinicData();
  const { permissions, profile } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [queryText, setQueryText] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_RECORD);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (searchParams.get('new') === '1' && permissions.canWriteMedical) {
      openCreate(searchParams.get('patientId') || '');
      searchParams.delete('new');
      searchParams.delete('patientId');
      setSearchParams(searchParams, { replace: true });
    }
  }, [searchParams, permissions.canWriteMedical]);

  const filtered = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    return medicalRecords.filter((r) => {
      if (!q) return true;
      return (
        r.patientName?.toLowerCase().includes(q) ||
        r.patientCode?.toLowerCase().includes(q) ||
        r.diagnosis?.toLowerCase().includes(q) ||
        r.symptoms?.toLowerCase().includes(q)
      );
    });
  }, [medicalRecords, queryText]);

  const openCreate = (pid = '') => {
    setEditing(null);
    setForm({ ...EMPTY_RECORD, patientId: pid, visitDate: getTodayISO() });
    setModalOpen(true);
  };

  const openEdit = (rec) => {
    setEditing(rec);
    setForm({
      patientId: rec.patientId || '',
      visitDate: rec.visitDate || getTodayISO(),
      symptoms: rec.symptoms || '',
      diagnosis: rec.diagnosis || '',
      examination: rec.examination || '',
      treatment: rec.treatment || '',
      dosageDuration: rec.dosageDuration || '',
      labsRequested: rec.labsRequested || '',
      radiologyRequested: rec.radiologyRequested || '',
      doctorNotes: rec.doctorNotes || '',
      nextFollowUp: rec.nextFollowUp || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.patientId || !form.diagnosis.trim()) {
      toast.error('يرجى اختيار المريض وإدخال التشخيص');
      return;
    }
    setSaving(true);
    try {
      const patient = patients.find((p) => p.id === form.patientId);
      const payload = {
        ...form,
        patientName: patient?.fullName || editing?.patientName || '',
        patientCode: patient?.code || editing?.patientCode || '',
        doctorId: profile?.uid || '',
        doctorName: profile?.displayName || 'الطبيب',
      };
      if (editing) {
        await updateDocument(COLLECTIONS.MEDICAL_RECORDS, editing.id, payload);
        toast.success('تم تحديث السجل الطبي بنجاح');
      } else {
        await createDocument(COLLECTIONS.MEDICAL_RECORDS, payload);
        toast.success('تم حفظ الكشف الطبي في سجل المريض');
      }
      setModalOpen(false);
    } catch (err) {
      toast.error(err?.message || 'تعذر حفظ السجل الطبي');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (rec) => {
    if (!permissions.isAdmin) {
      toast.error('الحذف متاح لمدير النظام فقط');
      return;
    }
    if (!window.confirm('هل أنت متأكد من حذف هذا الكشف الطبي؟')) return;
    try {
      await deleteDocument(COLLECTIONS.MEDICAL_RECORDS, rec.id);
      toast.success('تم حذف السجل الطبي');
    } catch (err) {
      toast.error(err?.message || 'تعذر حذف السجل');
    }
  };

  if (!permissions.canViewMedical) {
    return (
      <div className="clinic-card p-10">
        <EmptyState
          icon={Lock}
          title="غير مصرح لك بعرض البيانات الطبية"
          description="السجلات الطبية محمية بصلاحيات المستخدمين. يرجى التواصل مع مدير النظام لمنحك صلاحية الوصول."
        />
      </div>
    );
  }

  if (syncLoading) return <PageLoader label="جاري تحميل السجلات الطبية..." />;

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Toolbar */}
      <div className="clinic-card p-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[var(--text-muted)] absolute right-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            placeholder="بحث باسم المريض أو الكود أو التشخيص..."
            className="clinic-input pr-10"
          />
        </div>
        {permissions.canWriteMedical && (
          <button type="button" onClick={() => openCreate()} className="clinic-btn-primary">
            <Plus className="w-4 h-4" />
            <span>إضافة كشف طبي جديد</span>
          </button>
        )}
      </div>

      {/* Records List */}
      {filtered.length ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filtered.map((rec) => (
            <article key={rec.id} className="clinic-card p-5 space-y-3 flex flex-col justify-between">
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-base font-extrabold text-[var(--text-primary)]">
                        {rec.patientName || 'مريض'}
                      </h3>
                      <span className="rounded-lg bg-[var(--brand-primary-light)] text-[var(--brand-primary)] px-2 py-0.5 text-[11px] font-bold">
                        {rec.patientCode || ''}
                      </span>
                    </div>
                    <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                      {formatArabicDateShort(rec.visitDate)} • {rec.doctorName || ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => navigate(`/prescriptions?new=1&patientId=${rec.patientId}`)}
                      title="إنشاء روشتة من هذا الكشف"
                      className="p-2 rounded-lg text-purple-600 hover:bg-purple-50 dark:hover:bg-purple-900/30"
                    >
                      <FileText className="w-4 h-4" />
                    </button>
                    {permissions.canWriteMedical && (
                      <button
                        type="button"
                        onClick={() => openEdit(rec)}
                        title="تعديل"
                        className="p-2 rounded-lg text-sky-600 hover:bg-sky-50 dark:hover:bg-sky-900/30"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                    )}
                    {permissions.isAdmin && (
                      <button
                        type="button"
                        onClick={() => handleDelete(rec)}
                        title="حذف"
                        className="p-2 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-900/30"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2 text-sm bg-[var(--bg-subtle)] rounded-xl p-3 border border-[var(--border-color)]">
                  <p><strong>التشخيص:</strong> {rec.diagnosis || '—'}</p>
                  {rec.symptoms && <p><strong>الشكوى والأعراض:</strong> {rec.symptoms}</p>}
                  {rec.examination && <p><strong>الفحص الطبي:</strong> {rec.examination}</p>}
                  {rec.treatment && <p><strong>العلاج والأدوية:</strong> {rec.treatment}</p>}
                  {rec.dosageDuration && <p><strong>الجرعات والمدة:</strong> {rec.dosageDuration}</p>}
                  {(rec.labsRequested || rec.radiologyRequested) && (
                    <div className="flex flex-wrap gap-2 pt-1 text-xs">
                      {rec.labsRequested && (
                        <span className="rounded-lg bg-sky-100 dark:bg-sky-900/40 text-sky-800 dark:text-sky-300 px-2.5 py-1 font-bold">
                          تحاليل: {rec.labsRequested}
                        </span>
                      )}
                      {rec.radiologyRequested && (
                        <span className="rounded-lg bg-indigo-100 dark:bg-indigo-900/40 text-indigo-800 dark:text-indigo-300 px-2.5 py-1 font-bold">
                          أشعة: {rec.radiologyRequested}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {rec.nextFollowUp && (
                <div className="flex items-center gap-1.5 text-xs font-bold text-teal-700 dark:text-teal-300 pt-1">
                  <Calendar className="w-3.5 h-3.5" />
                  <span>موعد المتابعة القادم: {formatArabicDateShort(rec.nextFollowUp)}</span>
                </div>
              )}
            </article>
          ))}
        </div>
      ) : (
        <div className="clinic-card">
          <EmptyState
            icon={Stethoscope}
            title="لا توجد سجلات طبية مسجلة"
            description="أضف أول كشف طبي للاحتفاظ بالتاريخ المرضي الكامل لكل مريض."
            action={
              permissions.canWriteMedical && (
                <button type="button" onClick={() => openCreate()} className="clinic-btn-primary">
                  <Plus className="w-4 h-4" />
                  <span>إضافة كشف طبي</span>
                </button>
              )
            }
          />
        </div>
      )}

      {/* Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'تعديل الكشف الطبي' : 'تسجيل كشف طبي جديد'}
        size="lg"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="clinic-label">المريض *</label>
              <select
                required
                value={form.patientId}
                onChange={(e) => setForm({ ...form, patientId: e.target.value })}
                className="clinic-input"
              >
                <option value="">اختر المريض...</option>
                {patients.filter((p) => !p.archived).map((p) => (
                  <option key={p.id} value={p.id}>{p.code} — {p.fullName}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="clinic-label">تاريخ الزيارة *</label>
              <input
                type="date"
                required
                value={form.visitDate}
                onChange={(e) => setForm({ ...form, visitDate: e.target.value })}
                className="clinic-input"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="clinic-label">التشخيص *</label>
              <input
                type="text"
                required
                value={form.diagnosis}
                onChange={(e) => setForm({ ...form, diagnosis: e.target.value })}
                placeholder="التشخيص الطبي للحالة..."
                className="clinic-input"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="clinic-label">الشكوى والأعراض</label>
              <textarea
                rows="2"
                value={form.symptoms}
                onChange={(e) => setForm({ ...form, symptoms: e.target.value })}
                className="clinic-input"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="clinic-label">نتيجة الفحص الطبي</label>
              <textarea
                rows="2"
                value={form.examination}
                onChange={(e) => setForm({ ...form, examination: e.target.value })}
                placeholder="الضغط، الحرارة، النبض، الملاحظات الإكلينيكية..."
                className="clinic-input"
              />
            </div>
            <div>
              <label className="clinic-label">العلاج والأدوية</label>
              <textarea
                rows="2"
                value={form.treatment}
                onChange={(e) => setForm({ ...form, treatment: e.target.value })}
                className="clinic-input"
              />
            </div>
            <div>
              <label className="clinic-label">الجرعات ومدة العلاج</label>
              <textarea
                rows="2"
                value={form.dosageDuration}
                onChange={(e) => setForm({ ...form, dosageDuration: e.target.value })}
                className="clinic-input"
              />
            </div>
            <div>
              <label className="clinic-label">التحاليل المطلوبة</label>
              <input
                type="text"
                value={form.labsRequested}
                onChange={(e) => setForm({ ...form, labsRequested: e.target.value })}
                placeholder="CBC, HbA1c..."
                className="clinic-input"
              />
            </div>
            <div>
              <label className="clinic-label">الأشعة المطلوبة</label>
              <input
                type="text"
                value={form.radiologyRequested}
                onChange={(e) => setForm({ ...form, radiologyRequested: e.target.value })}
                placeholder="X-Ray, Ultrasound..."
                className="clinic-input"
              />
            </div>
            <div>
              <label className="clinic-label">موعد المتابعة القادم</label>
              <input
                type="date"
                value={form.nextFollowUp}
                onChange={(e) => setForm({ ...form, nextFollowUp: e.target.value })}
                className="clinic-input"
              />
            </div>
            <div>
              <label className="clinic-label">ملاحظات الطبيب</label>
              <input
                type="text"
                value={form.doctorNotes}
                onChange={(e) => setForm({ ...form, doctorNotes: e.target.value })}
                className="clinic-input"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-[var(--border-color)]">
            <button type="button" onClick={() => setModalOpen(false)} className="clinic-btn-secondary">إلغاء</button>
            <button type="submit" disabled={saving} className="clinic-btn-primary">
              {saving ? 'جاري الحفظ...' : 'حفظ الكشف الطبي'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

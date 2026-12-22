import { useState, useMemo, useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import {
  Users,
  UserPlus,
  Search,
  Edit3,
  Archive,
  Trash2,
  RotateCcw,
  Eye,
  Phone,
  Upload,
  CalendarDays,
  Stethoscope,
  Wallet,
  FileText,
  Download,
} from 'lucide-react';
import { useClinicData } from '../contexts/ClinicDataContext';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import {
  COLLECTIONS,
  createDocument,
  updateDocument,
  deleteDocument,
  generateNextCode,
  uploadFile,
} from '../firebase/services';
import {
  getTodayISO,
  formatArabicDateShort,
  formatCurrency,
  APPOINTMENT_STATUS,
  exportToExcel,
} from '../utils/formatters';
import { Modal } from '../components/Modal';
import { EmptyState, PageLoader } from '../components/UI';

const EMPTY_FORM = {
  fullName: '',
  phone: '',
  secondaryPhone: '',
  age: '',
  dateOfBirth: '',
  gender: 'male',
  address: '',
  maritalStatus: '',
  firstVisitDate: getTodayISO(),
  chiefComplaint: '',
  notes: '',
  photoUrl: '',
};

export function PatientsPage() {
  const { patients, appointments, medicalRecords, prescriptions, payments, settings, syncLoading } = useClinicData();
  const { permissions } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [queryText, setQueryText] = useState('');
  const [showArchived, setShowArchived] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editingPatient, setEditingPatient] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [photoFile, setPhotoFile] = useState(null);
  const [saving, setSaving] = useState(false);

  const [profilePatient, setProfilePatient] = useState(null);
  const [profileTab, setProfileTab] = useState('info');

  useEffect(() => {
    if (searchParams.get('new') === '1') {
      openCreate();
      searchParams.delete('new');
      setSearchParams(searchParams, { replace: true });
    }
    const openId = searchParams.get('open');
    if (openId && patients.length) {
      const found = patients.find((p) => p.id === openId);
      if (found) {
        setProfilePatient(found);
        setProfileTab('info');
      }
    }
  }, [searchParams, patients]);

  const filtered = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    return patients
      .filter((p) => (showArchived ? Boolean(p.archived) : !p.archived))
      .filter((p) => {
        if (!q) return true;
        return (
          p.fullName?.toLowerCase().includes(q) ||
          p.phone?.toLowerCase().includes(q) ||
          p.secondaryPhone?.toLowerCase().includes(q) ||
          p.code?.toLowerCase().includes(q)
        );
      });
  }, [patients, queryText, showArchived]);

  const openCreate = () => {
    setEditingPatient(null);
    setForm({ ...EMPTY_FORM, firstVisitDate: getTodayISO() });
    setPhotoFile(null);
    setFormOpen(true);
  };

  const openEdit = (patient) => {
    setEditingPatient(patient);
    setForm({
      fullName: patient.fullName || '',
      phone: patient.phone || '',
      secondaryPhone: patient.secondaryPhone || '',
      age: patient.age || '',
      dateOfBirth: patient.dateOfBirth || '',
      gender: patient.gender || 'male',
      address: patient.address || '',
      maritalStatus: patient.maritalStatus || '',
      firstVisitDate: patient.firstVisitDate || getTodayISO(),
      chiefComplaint: patient.chiefComplaint || '',
      notes: patient.notes || '',
      photoUrl: patient.photoUrl || '',
    });
    setPhotoFile(null);
    setFormOpen(true);
  };

  const handleDobChange = (val) => {
    let computedAge = form.age;
    if (val) {
      const dob = new Date(val);
      if (!Number.isNaN(dob.getTime())) {
        const diff = Date.now() - dob.getTime();
        const ageYears = Math.floor(diff / (365.25 * 24 * 60 * 60 * 1000));
        if (ageYears >= 0 && ageYears < 130) computedAge = String(ageYears);
      }
    }
    setForm((prev) => ({ ...prev, dateOfBirth: val, age: computedAge }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.fullName.trim() || !form.phone.trim()) {
      toast.error('الاسم بالكامل ورقم الهاتف حقول مطلوبة');
      return;
    }
    setSaving(true);
    try {
      let photoUrl = form.photoUrl || '';
      if (photoFile) {
        photoUrl = await uploadFile(photoFile, 'patients');
      }

      const payload = {
        fullName: form.fullName.trim(),
        phone: form.phone.trim(),
        secondaryPhone: form.secondaryPhone.trim(),
        age: form.age ? Number(form.age) : null,
        dateOfBirth: form.dateOfBirth || '',
        gender: form.gender,
        address: form.address.trim(),
        maritalStatus: form.maritalStatus,
        firstVisitDate: form.firstVisitDate || getTodayISO(),
        chiefComplaint: form.chiefComplaint.trim(),
        notes: form.notes.trim(),
        photoUrl,
      };

      if (editingPatient) {
        await updateDocument(COLLECTIONS.PATIENTS, editingPatient.id, payload);
        toast.success('تم تحديث بيانات المريض بنجاح');
      } else {
        const code = await generateNextCode('patients', 'P-');
        await createDocument(COLLECTIONS.PATIENTS, {
          ...payload,
          code,
          archived: false,
        });
        toast.success(`تم تسجيل المريض بنجاح بالكود ${code}`);
      }
      setFormOpen(false);
    } catch (err) {
      toast.error(err?.message || 'حدث خطأ أثناء حفظ بيانات المريض');
    } finally {
      setSaving(false);
    }
  };

  const handleArchiveToggle = async (patient) => {
    try {
      await updateDocument(COLLECTIONS.PATIENTS, patient.id, { archived: !patient.archived });
      toast.success(patient.archived ? 'تم استعادة المريض بنجاح' : 'تم أرشفة المريض بنجاح');
    } catch (err) {
      toast.error(err?.message || 'تعذر تنفيذ العملية');
    }
  };

  const handleDelete = async (patient) => {
    if (!permissions.canDeletePatients) {
      toast.error('ليس لديك صلاحية حذف المرضى');
      return;
    }
    if (!window.confirm(`هل أنت متأكد من حذف المريض "${patient.fullName}" نهائياً؟`)) return;
    try {
      await deleteDocument(COLLECTIONS.PATIENTS, patient.id);
      toast.success('تم حذف المريض');
      if (profilePatient?.id === patient.id) setProfilePatient(null);
    } catch (err) {
      toast.error(err?.message || 'تعذر حذف المريض');
    }
  };

  const handleExport = () => {
    const rows = filtered.map((p) => ({
      'كود المريض': p.code,
      'الاسم بالكامل': p.fullName,
      'الهاتف': p.phone,
      'هاتف إضافي': p.secondaryPhone || '',
      'العمر': p.age || '',
      'النوع': p.gender === 'female' ? 'أنثى' : 'ذكر',
      'العنوان': p.address || '',
      'تاريخ أول زيارة': p.firstVisitDate || '',
      'الشكوى الرئيسية': p.chiefComplaint || '',
    }));
    exportToExcel(rows, `patients-${getTodayISO()}.xlsx`, 'المرضى');
    toast.success('تم تصدير قائمة المرضى بنجاح');
  };

  const patientAppts = useMemo(
    () => (profilePatient ? appointments.filter((a) => a.patientId === profilePatient.id) : []),
    [appointments, profilePatient]
  );
  const patientRecords = useMemo(
    () => (profilePatient ? medicalRecords.filter((r) => r.patientId === profilePatient.id) : []),
    [medicalRecords, profilePatient]
  );
  const patientRx = useMemo(
    () => (profilePatient ? prescriptions.filter((r) => r.patientId === profilePatient.id) : []),
    [prescriptions, profilePatient]
  );
  const patientPayments = useMemo(
    () => (profilePatient ? payments.filter((p) => p.patientId === profilePatient.id) : []),
    [payments, profilePatient]
  );
  const patientBalance = useMemo(
    () => patientPayments.reduce((s, p) => s + Math.max(0, Number(p.remainingAmount || 0)), 0),
    [patientPayments]
  );

  if (syncLoading) return <PageLoader label="جاري تحميل سجل المرضى..." />;

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Header Toolbar */}
      <div className="clinic-card p-4 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 flex-1">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-[var(--text-muted)] absolute right-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              placeholder="بحث بالاسم أو رقم الهاتف أو كود المريض..."
              className="clinic-input pr-10"
            />
          </div>
          <button
            type="button"
            onClick={() => setShowArchived((v) => !v)}
            className={`clinic-btn-secondary ${showArchived ? '!border-amber-400 !text-amber-700 dark:!text-amber-300' : ''}`}
          >
            <Archive className="w-4 h-4" />
            <span>{showArchived ? 'عرض النشطين' : 'الأرشيف'}</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button type="button" onClick={handleExport} className="clinic-btn-secondary">
            <Download className="w-4 h-4" />
            <span className="hidden sm:inline">تصدير Excel</span>
          </button>
          <button type="button" onClick={openCreate} className="clinic-btn-primary">
            <UserPlus className="w-4 h-4" />
            <span>إضافة مريض جديد</span>
          </button>
        </div>
      </div>

      {/* Patients Table */}
      <div className="clinic-card overflow-hidden">
        {filtered.length ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[var(--bg-subtle)] border-b border-[var(--border-color)] text-xs text-[var(--text-secondary)]">
                <tr>
                  <th className="py-3 px-4 text-right font-bold">الكود</th>
                  <th className="py-3 px-4 text-right font-bold">المريض</th>
                  <th className="py-3 px-4 text-right font-bold">الهاتف</th>
                  <th className="py-3 px-4 text-right font-bold">العمر / النوع</th>
                  <th className="py-3 px-4 text-right font-bold">أول زيارة</th>
                  <th className="py-3 px-4 text-right font-bold">الشكوى الرئيسية</th>
                  <th className="py-3 px-4 text-center font-bold">الإجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-color)]">
                {filtered.map((p) => (
                  <tr key={p.id} className="hover:bg-[var(--bg-subtle)] transition-colors">
                    <td className="py-3 px-4">
                      <span className="rounded-lg bg-[var(--brand-primary-light)] text-[var(--brand-primary)] px-2.5 py-1 text-xs font-extrabold">
                        {p.code || '—'}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2.5">
                        {p.photoUrl ? (
                          <img
                            src={p.photoUrl}
                            alt={p.fullName}
                            className="w-9 h-9 rounded-xl object-cover border border-[var(--border-color)] shrink-0"
                          />
                        ) : (
                          <div className="w-9 h-9 rounded-xl bg-teal-50 dark:bg-teal-900/30 text-teal-700 dark:text-teal-300 flex items-center justify-center font-extrabold text-xs shrink-0">
                            {(p.fullName || 'م')[0]}
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="font-bold text-[var(--text-primary)] truncate">{p.fullName}</p>
                          <p className="text-[11px] text-[var(--text-muted)] truncate">{p.address || ''}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 font-semibold" dir="ltr" style={{ textAlign: 'right' }}>
                      {p.phone}
                    </td>
                    <td className="py-3 px-4 text-[var(--text-secondary)]">
                      {p.age ? `${p.age} سنة` : '—'} • {p.gender === 'female' ? 'أنثى' : 'ذكر'}
                    </td>
                    <td className="py-3 px-4 text-[var(--text-secondary)]">
                      {formatArabicDateShort(p.firstVisitDate)}
                    </td>
                    <td className="py-3 px-4 max-w-[200px] truncate text-[var(--text-secondary)]">
                      {p.chiefComplaint || '—'}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center justify-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setProfilePatient(p);
                            setProfileTab('info');
                          }}
                          title="عرض الملف الكامل"
                          className="p-2 rounded-lg text-[var(--brand-primary)] hover:bg-[var(--brand-primary-light)] transition-colors"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(p)}
                          title="تعديل"
                          className="p-2 rounded-lg text-sky-600 hover:bg-sky-50 dark:hover:bg-sky-900/30 transition-colors"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleArchiveToggle(p)}
                          title={p.archived ? 'استعادة' : 'أرشفة'}
                          className="p-2 rounded-lg text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-900/30 transition-colors"
                        >
                          {p.archived ? <RotateCcw className="w-4 h-4" /> : <Archive className="w-4 h-4" />}
                        </button>
                        {permissions.canDeletePatients && (
                          <button
                            type="button"
                            onClick={() => handleDelete(p)}
                            title="حذف نهائي"
                            className="p-2 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-900/30 transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            icon={Users}
            title={showArchived ? 'لا يوجد مرضى في الأرشيف' : 'لا يوجد مرضى مطابقين للبحث'}
            description="اضغط على إضافة مريض جديد لإنشاء سجل مريض جديد مع كود تلقائي."
            action={
              !showArchived && (
                <button type="button" onClick={openCreate} className="clinic-btn-primary">
                  <UserPlus className="w-4 h-4" />
                  <span>إضافة مريض</span>
                </button>
              )
            }
          />
        )}
      </div>

      {/* Create / Edit Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingPatient ? `تعديل بيانات: ${editingPatient.fullName}` : 'تسجيل مريض جديد'}
        subtitle={editingPatient ? `كود المريض: ${editingPatient.code}` : 'سيتم توليد كود تلقائي فريد للمريض عند الحفظ'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="clinic-label">الاسم بالكامل *</label>
              <input
                type="text"
                required
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                placeholder="الاسم الثلاثي أو الرباعي"
                className="clinic-input"
              />
            </div>
            <div>
              <label className="clinic-label">رقم الهاتف *</label>
              <input
                type="tel"
                required
                dir="ltr"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="01xxxxxxxxx"
                className="clinic-input text-right"
              />
            </div>
            <div>
              <label className="clinic-label">رقم هاتف إضافي</label>
              <input
                type="tel"
                dir="ltr"
                value={form.secondaryPhone}
                onChange={(e) => setForm({ ...form, secondaryPhone: e.target.value })}
                placeholder="اختياري"
                className="clinic-input text-right"
              />
            </div>
            <div>
              <label className="clinic-label">النوع</label>
              <select
                value={form.gender}
                onChange={(e) => setForm({ ...form, gender: e.target.value })}
                className="clinic-input"
              >
                <option value="male">ذكر</option>
                <option value="female">أنثى</option>
              </select>
            </div>
            <div>
              <label className="clinic-label">تاريخ الميلاد</label>
              <input
                type="date"
                value={form.dateOfBirth}
                onChange={(e) => handleDobChange(e.target.value)}
                className="clinic-input"
              />
            </div>
            <div>
              <label className="clinic-label">العمر (بالسنوات)</label>
              <input
                type="number"
                min="0"
                max="130"
                value={form.age}
                onChange={(e) => setForm({ ...form, age: e.target.value })}
                placeholder="مثال: 32"
                className="clinic-input"
              />
            </div>
            <div>
              <label className="clinic-label">الحالة الاجتماعية (اختياري)</label>
              <select
                value={form.maritalStatus}
                onChange={(e) => setForm({ ...form, maritalStatus: e.target.value })}
                className="clinic-input"
              >
                <option value="">غير محدد</option>
                <option value="أعزب">أعزب / عزباء</option>
                <option value="متزوج">متزوج / متزوجة</option>
                <option value="مطلق">مطلق / مطلقة</option>
                <option value="أرمل">أرمل / أرملة</option>
              </select>
            </div>
            <div>
              <label className="clinic-label">تاريخ أول زيارة</label>
              <input
                type="date"
                value={form.firstVisitDate}
                onChange={(e) => setForm({ ...form, firstVisitDate: e.target.value })}
                className="clinic-input"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="clinic-label">العنوان</label>
              <input
                type="text"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                placeholder="المدينة / المنطقة / الشارع"
                className="clinic-input"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="clinic-label">الشكوى الرئيسية</label>
              <input
                type="text"
                value={form.chiefComplaint}
                onChange={(e) => setForm({ ...form, chiefComplaint: e.target.value })}
                placeholder="سبب الزيارة الرئيسي..."
                className="clinic-input"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="clinic-label">ملاحظات إضافية</label>
              <textarea
                rows="2"
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                placeholder="حساسية دوائية، أمراض مزمنة، ملاحظات..."
                className="clinic-input"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="clinic-label">صورة المريض (اختياري — Firebase Storage)</label>
              <label className="flex items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[var(--border-strong)] bg-[var(--bg-subtle)] p-3 cursor-pointer hover:border-[var(--brand-primary)] transition-colors">
                <Upload className="w-4 h-4 text-[var(--brand-primary)]" />
                <span className="text-xs font-bold text-[var(--text-secondary)]">
                  {photoFile ? photoFile.name : 'اختر صورة المريض (JPG / PNG)'}
                </span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => setPhotoFile(e.target.files?.[0] || null)}
                />
              </label>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-[var(--border-color)]">
            <button type="button" onClick={() => setFormOpen(false)} className="clinic-btn-secondary">
              إلغاء
            </button>
            <button type="submit" disabled={saving} className="clinic-btn-primary">
              {saving ? 'جاري الحفظ...' : editingPatient ? 'حفظ التعديلات' : 'تسجيل المريض'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Full Patient Profile Modal */}
      <Modal
        open={Boolean(profilePatient)}
        onClose={() => {
          setProfilePatient(null);
          if (searchParams.get('open')) {
            searchParams.delete('open');
            setSearchParams(searchParams, { replace: true });
          }
        }}
        size="xl"
        title={profilePatient ? `الملف الطبي الكامل: ${profilePatient.fullName}` : ''}
        subtitle={profilePatient ? `كود: ${profilePatient.code} • هاتف: ${profilePatient.phone}` : ''}
      >
        {profilePatient && (
          <div className="space-y-4">
            {/* Quick Action Bar */}
            <div className="flex flex-wrap items-center gap-2 pb-3 border-b border-[var(--border-color)]">
              <button
                type="button"
                onClick={() => navigate(`/appointments?new=1&patientId=${profilePatient.id}`)}
                className="clinic-btn-primary text-xs py-2"
              >
                <CalendarDays className="w-3.5 h-3.5" />
                <span>حجز موعد</span>
              </button>
              {permissions.canWriteMedical && (
                <>
                  <button
                    type="button"
                    onClick={() => navigate(`/medical-records?new=1&patientId=${profilePatient.id}`)}
                    className="clinic-btn-secondary text-xs py-2"
                  >
                    <Stethoscope className="w-3.5 h-3.5" />
                    <span>إضافة كشف طبي</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate(`/prescriptions?new=1&patientId=${profilePatient.id}`)}
                    className="clinic-btn-secondary text-xs py-2"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>إنشاء روشتة</span>
                  </button>
                </>
              )}
              {permissions.canManageFinance && (
                <button
                  type="button"
                  onClick={() => navigate(`/finance?new=1&patientId=${profilePatient.id}`)}
                  className="clinic-btn-secondary text-xs py-2"
                >
                  <Wallet className="w-3.5 h-3.5" />
                  <span>تسجيل دفعة</span>
                </button>
              )}
            </div>

            {/* Tabs */}
            <div className="flex flex-wrap gap-2">
              {[
                { id: 'info', label: 'البيانات الشخصية' },
                { id: 'appts', label: `المواعيد (${patientAppts.length})` },
                ...(permissions.canViewMedical
                  ? [
                      { id: 'records', label: `الزيارات الطبية (${patientRecords.length})` },
                      { id: 'rx', label: `الروشتات (${patientRx.length})` },
                    ]
                  : []),
                { id: 'payments', label: `كشف الحساب (${patientPayments.length})` },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setProfileTab(t.id)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-colors ${
                    profileTab === t.id
                      ? 'bg-[var(--brand-primary)] text-white'
                      : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {profileTab === 'info' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-sm">
                {[
                  ['كود المريض', profilePatient.code],
                  ['الاسم بالكامل', profilePatient.fullName],
                  ['رقم الهاتف', profilePatient.phone],
                  ['هاتف إضافي', profilePatient.secondaryPhone || '—'],
                  ['العمر', profilePatient.age ? `${profilePatient.age} سنة` : '—'],
                  ['تاريخ الميلاد', formatArabicDateShort(profilePatient.dateOfBirth)],
                  ['النوع', profilePatient.gender === 'female' ? 'أنثى' : 'ذكر'],
                  ['الحالة الاجتماعية', profilePatient.maritalStatus || '—'],
                  ['أول زيارة', formatArabicDateShort(profilePatient.firstVisitDate)],
                  ['العنوان', profilePatient.address || '—'],
                  ['الشكوى الرئيسية', profilePatient.chiefComplaint || '—'],
                  ['ملاحظات', profilePatient.notes || '—'],
                ].map(([label, val]) => (
                  <div key={label} className="rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-color)] p-3">
                    <p className="text-[11px] font-bold text-[var(--text-secondary)]">{label}</p>
                    <p className="font-bold text-[var(--text-primary)] mt-0.5 break-words">{val}</p>
                  </div>
                ))}
              </div>
            )}

            {profileTab === 'appts' && (
              <div className="space-y-2">
                {patientAppts.length ? (
                  patientAppts.map((a) => {
                    const st = APPOINTMENT_STATUS[a.status] || APPOINTMENT_STATUS.new;
                    return (
                      <div key={a.id} className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-color)] text-sm">
                        <div>
                          <p className="font-bold">{formatArabicDateShort(a.date)} — {a.time}</p>
                          <p className="text-xs text-[var(--text-secondary)]">{a.visitType} • {a.doctorName || '—'}</p>
                        </div>
                        <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${st.color}`}>{st.label}</span>
                      </div>
                    );
                  })
                ) : (
                  <EmptyState icon={CalendarDays} title="لا توجد مواعيد لهذا المريض" />
                )}
              </div>
            )}

            {profileTab === 'records' && permissions.canViewMedical && (
              <div className="space-y-3">
                {patientRecords.length ? (
                  patientRecords.map((r) => (
                    <div key={r.id} className="p-4 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-color)] space-y-1.5 text-sm">
                      <div className="flex items-center justify-between">
                        <span className="font-extrabold text-[var(--brand-primary)]">{formatArabicDateShort(r.visitDate)}</span>
                        <span className="text-xs text-[var(--text-secondary)]">{r.doctorName || ''}</span>
                      </div>
                      <p><strong>التشخيص:</strong> {r.diagnosis || '—'}</p>
                      <p><strong>الشكوى:</strong> {r.symptoms || '—'}</p>
                      <p><strong>العلاج:</strong> {r.treatment || '—'}</p>
                      {r.nextFollowUp && <p className="text-xs font-bold text-teal-700 dark:text-teal-300">موعد المتابعة: {formatArabicDateShort(r.nextFollowUp)}</p>}
                    </div>
                  ))
                ) : (
                  <EmptyState icon={Stethoscope} title="لا توجد زيارات طبية مسجلة" />
                )}
              </div>
            )}

            {profileTab === 'rx' && permissions.canViewMedical && (
              <div className="space-y-2">
                {patientRx.length ? (
                  patientRx.map((rx) => (
                    <div key={rx.id} className="p-3 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-color)] text-sm">
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-bold">{formatArabicDateShort(rx.date)}</span>
                        <span className="text-xs text-[var(--text-secondary)]">{rx.medications?.length || 0} أدوية</span>
                      </div>
                      <p className="text-xs text-[var(--text-secondary)]">{rx.notes || '—'}</p>
                    </div>
                  ))
                ) : (
                  <EmptyState icon={FileText} title="لا توجد روشتات مسجلة" />
                )}
              </div>
            )}

            {profileTab === 'payments' && (
              <div className="space-y-3">
                <div className="rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 px-4 py-3 flex items-center justify-between">
                  <span className="text-sm font-bold text-amber-800 dark:text-amber-300">إجمالي الرصيد المتبقي على المريض</span>
                  <span className="text-lg font-extrabold text-amber-900 dark:text-amber-200">
                    {formatCurrency(patientBalance, settings.currency)}
                  </span>
                </div>
                {patientPayments.length ? (
                  patientPayments.map((pay) => (
                    <div key={pay.id} className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-color)] text-sm">
                      <div>
                        <p className="font-bold">{pay.description || 'كشف طبي'}</p>
                        <p className="text-xs text-[var(--text-secondary)]">{formatArabicDateShort(pay.date)}</p>
                      </div>
                      <div className="text-left">
                        <p className="font-extrabold text-emerald-600">{formatCurrency(pay.paidAmount, settings.currency)}</p>
                        {Number(pay.remainingAmount || 0) > 0 && (
                          <p className="text-xs font-bold text-rose-600">متبقي: {formatCurrency(pay.remainingAmount, settings.currency)}</p>
                        )}
                      </div>
                    </div>
                  ))
                ) : (
                  <EmptyState icon={Phone} title="لا توجد مدفوعات مسجلة" />
                )}
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}

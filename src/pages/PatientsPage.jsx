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
  MapPin,
  User,
  Calendar,
  ClipboardList,
  Pill,
  Hash,
  AlertCircle,
  Printer,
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
        title="الملف الطبي الكامل للمريض"
        subtitle={profilePatient ? `سجل موحد للبيانات الشخصية والمواعيد والكشوفات والروشتات والحسابات` : ''}
      >
        {profilePatient && (
          <div className="space-y-5">
            {/* Hero Patient Banner */}
            <div className="hero-banner rounded-2xl p-5 text-white relative overflow-hidden">
              <div className="relative z-10 flex flex-col xl:flex-row xl:items-center justify-between gap-5">
                {/* Identity */}
                <div className="flex items-center gap-4 min-w-0">
                  <div className="relative shrink-0">
                    {profilePatient.photoUrl ? (
                      <img
                        src={profilePatient.photoUrl}
                        alt={profilePatient.fullName}
                        className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl object-cover ring-4 ring-white/25 shadow-xl"
                      />
                    ) : (
                      <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-white/15 backdrop-blur-md border border-white/30 flex items-center justify-center text-2xl sm:text-3xl font-extrabold shadow-xl">
                        {(profilePatient.fullName || 'م')[0]}
                      </div>
                    )}
                    <span
                      className={`absolute -bottom-1 -left-1 w-4 h-4 rounded-full ring-2 ring-white ${
                        profilePatient.archived ? 'bg-amber-400' : 'bg-emerald-400'
                      }`}
                      title={profilePatient.archived ? 'مؤرشف' : 'ملف نشط'}
                    />
                  </div>
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-xl sm:text-2xl font-extrabold truncate">
                        {profilePatient.fullName}
                      </h3>
                      <span className="rounded-lg bg-white text-[#0a545c] px-2.5 py-0.5 text-xs font-extrabold shadow-sm">
                        {profilePatient.code}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-teal-50/95">
                      {profilePatient.phone && (
                        <a
                          href={`tel:${profilePatient.phone}`}
                          dir="ltr"
                          className="inline-flex items-center gap-1 rounded-full bg-white/15 hover:bg-white/25 px-2.5 py-1 transition-colors"
                        >
                          <Phone className="w-3 h-3" />
                          <span>{profilePatient.phone}</span>
                        </a>
                      )}
                      <span className="rounded-full bg-white/15 px-2.5 py-1">
                        {profilePatient.gender === 'female' ? 'أنثى' : 'ذكر'}
                        {profilePatient.age ? ` • ${profilePatient.age} سنة` : ''}
                      </span>
                      {profilePatient.maritalStatus && (
                        <span className="rounded-full bg-white/15 px-2.5 py-1">
                          {profilePatient.maritalStatus}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* 4 Glass KPI Mini Cards */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 shrink-0">
                  {[
                    { label: 'المواعيد', value: patientAppts.length, icon: CalendarDays },
                    { label: 'الكشوفات', value: patientRecords.length, icon: Stethoscope },
                    { label: 'الروشتات', value: patientRx.length, icon: FileText },
                    {
                      label: 'المتبقي',
                      value: formatCurrency(patientBalance, settings.currency),
                      icon: Wallet,
                    },
                  ].map((item) => {
                    const Icon = item.icon;
                    return (
                      <div
                        key={item.label}
                        className="hero-stat-card px-3.5 py-2.5 min-w-[96px] flex flex-col justify-between"
                      >
                        <Icon className="w-3.5 h-3.5 text-teal-100 mb-1" />
                        <p className="text-sm sm:text-base font-extrabold leading-tight truncate">
                          {item.value}
                        </p>
                        <p className="text-[10px] font-bold text-teal-50/85 mt-0.5">{item.label}</p>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Quick Action Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => navigate(`/appointments?new=1&patientId=${profilePatient.id}`)}
                  className="clinic-btn-primary text-xs !py-2 !px-4"
                >
                  <CalendarDays className="w-3.5 h-3.5" />
                  <span>حجز موعد</span>
                </button>
                {permissions.canWriteMedical && (
                  <>
                    <button
                      type="button"
                      onClick={() => navigate(`/medical-records?new=1&patientId=${profilePatient.id}`)}
                      className="clinic-btn-secondary text-xs !py-2 !px-3.5 !border-sky-200 dark:!border-sky-800/70 !text-sky-700 dark:!text-sky-300"
                    >
                      <Stethoscope className="w-3.5 h-3.5" />
                      <span>إضافة كشف طبي</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate(`/prescriptions?new=1&patientId=${profilePatient.id}`)}
                      className="clinic-btn-secondary text-xs !py-2 !px-3.5 !border-purple-200 dark:!border-purple-800/70 !text-purple-700 dark:!text-purple-300"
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
                    className="clinic-btn-secondary text-xs !py-2 !px-3.5 !border-emerald-200 dark:!border-emerald-800/70 !text-emerald-700 dark:!text-emerald-300"
                  >
                    <Wallet className="w-3.5 h-3.5" />
                    <span>تسجيل دفعة</span>
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => {
                  const target = profilePatient;
                  setProfilePatient(null);
                  openEdit(target);
                }}
                className="clinic-btn-secondary text-xs !py-2 !px-3.5"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>تعديل البيانات</span>
              </button>
            </div>

            {/* Segmented Tab Bar */}
            <div className="flex flex-wrap gap-1.5 rounded-2xl bg-[var(--bg-subtle)] border border-[var(--border-color)] p-1.5">
              {[
                { id: 'info', label: 'البيانات الشخصية', icon: User },
                { id: 'appts', label: 'المواعيد', count: patientAppts.length, icon: CalendarDays },
                ...(permissions.canViewMedical
                  ? [
                      { id: 'records', label: 'الزيارات الطبية', count: patientRecords.length, icon: Stethoscope },
                      { id: 'rx', label: 'الروشتات', count: patientRx.length, icon: FileText },
                    ]
                  : []),
                { id: 'payments', label: 'كشف الحساب', count: patientPayments.length, icon: Wallet },
              ].map((t) => {
                const Icon = t.icon;
                const active = profileTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setProfileTab(t.id)}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                      active
                        ? 'bg-[var(--brand-primary)] text-white shadow-sm'
                        : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{t.label}</span>
                    {typeof t.count === 'number' && (
                      <span
                        className={`rounded-full px-1.5 py-0.5 text-[10px] font-extrabold leading-none ${
                          active ? 'bg-white/25 text-white' : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border border-[var(--border-color)]'
                        }`}
                      >
                        {t.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Tab 1: Personal Info grouped into clean executive cards */}
            {profileTab === 'info' && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {/* Contact & Identity Card */}
                <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-subtle)]/60 p-4 space-y-3">
                  <div className="flex items-center gap-2 pb-2 border-b border-[var(--border-color)]">
                    <span className="w-7 h-7 rounded-lg bg-teal-100 dark:bg-teal-900/40 text-teal-700 dark:text-teal-300 flex items-center justify-center">
                      <Phone className="w-3.5 h-3.5" />
                    </span>
                    <h4 className="text-xs font-extrabold text-[var(--text-primary)]">بيانات التواصل والهوية</h4>
                  </div>
                  <div className="space-y-2.5 text-sm">
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-xs font-semibold text-[var(--text-secondary)] flex items-center gap-1.5">
                        <Hash className="w-3.5 h-3.5 text-[var(--text-muted)]" /> كود المريض
                      </span>
                      <span className="rounded-lg bg-[var(--brand-primary-light)] text-[var(--brand-primary)] px-2 py-0.5 text-xs font-extrabold">
                        {profilePatient.code}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-xs font-semibold text-[var(--text-secondary)] flex items-center gap-1.5">
                        <Phone className="w-3.5 h-3.5 text-[var(--text-muted)]" /> رقم الهاتف
                      </span>
                      <span className="font-bold" dir="ltr">{profilePatient.phone || '—'}</span>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-xs font-semibold text-[var(--text-secondary)] flex items-center gap-1.5">
                        <Phone className="w-3.5 h-3.5 text-[var(--text-muted)]" /> هاتف إضافي
                      </span>
                      <span className="font-semibold text-[var(--text-secondary)]" dir="ltr">
                        {profilePatient.secondaryPhone || 'غير مسجل'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-xs font-semibold text-[var(--text-secondary)] flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-[var(--text-muted)]" /> العنوان
                      </span>
                      <span className="font-bold text-left">{profilePatient.address || 'غير مسجل'}</span>
                    </div>
                  </div>
                </div>

                {/* Demographic Info Card */}
                <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-subtle)]/60 p-4 space-y-3">
                  <div className="flex items-center gap-2 pb-2 border-b border-[var(--border-color)]">
                    <span className="w-7 h-7 rounded-lg bg-sky-100 dark:bg-sky-900/40 text-sky-700 dark:text-sky-300 flex items-center justify-center">
                      <User className="w-3.5 h-3.5" />
                    </span>
                    <h4 className="text-xs font-extrabold text-[var(--text-primary)]">المعلومات الشخصية</h4>
                  </div>
                  <div className="space-y-2.5 text-sm">
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-xs font-semibold text-[var(--text-secondary)]">النوع</span>
                      <span className="font-bold">{profilePatient.gender === 'female' ? 'أنثى' : 'ذكر'}</span>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-xs font-semibold text-[var(--text-secondary)]">العمر</span>
                      <span className="font-bold">{profilePatient.age ? `${profilePatient.age} سنة` : 'غير مسجل'}</span>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-xs font-semibold text-[var(--text-secondary)]">تاريخ الميلاد</span>
                      <span className="font-semibold text-[var(--text-secondary)]">
                        {profilePatient.dateOfBirth ? formatArabicDateShort(profilePatient.dateOfBirth) : 'غير مسجل'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-xs font-semibold text-[var(--text-secondary)]">الحالة الاجتماعية</span>
                      <span className="font-bold">{profilePatient.maritalStatus || 'غير محدد'}</span>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-xs font-semibold text-[var(--text-secondary)] flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-[var(--text-muted)]" /> أول زيارة
                      </span>
                      <span className="font-bold text-[var(--brand-primary)]">
                        {formatArabicDateShort(profilePatient.firstVisitDate)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Complaint & Medical Notes Card */}
                <div className="lg:col-span-2 rounded-2xl border border-[var(--border-color)] bg-[var(--bg-subtle)]/60 p-4 space-y-3">
                  <div className="flex items-center gap-2 pb-2 border-b border-[var(--border-color)]">
                    <span className="w-7 h-7 rounded-lg bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300 flex items-center justify-center">
                      <ClipboardList className="w-3.5 h-3.5" />
                    </span>
                    <h4 className="text-xs font-extrabold text-[var(--text-primary)]">الشكوى الرئيسية والملاحظات الطبية</h4>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                    <div className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-color)] p-3.5">
                      <p className="text-[11px] font-bold text-[var(--text-secondary)] mb-1">الشكوى الرئيسية</p>
                      <p className={`font-semibold leading-relaxed ${profilePatient.chiefComplaint ? 'text-[var(--text-primary)]' : 'text-[var(--text-muted)]'}`}>
                        {profilePatient.chiefComplaint || 'لم يتم تسجيل شكوى رئيسية بعد'}
                      </p>
                    </div>
                    <div className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-color)] p-3.5">
                      <p className="text-[11px] font-bold text-[var(--text-secondary)] mb-1">ملاحظات إضافية / حساسية دوائية</p>
                      <p className={`font-semibold leading-relaxed ${profilePatient.notes ? 'text-[var(--text-primary)]' : 'text-[var(--text-muted)]'}`}>
                        {profilePatient.notes || 'لا توجد ملاحظات إضافية مسجلة'}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Tab 2: Appointments */}
            {profileTab === 'appts' && (
              <div className="space-y-2.5">
                {patientAppts.length ? (
                  patientAppts.map((a) => {
                    const st = APPOINTMENT_STATUS[a.status] || APPOINTMENT_STATUS.new;
                    return (
                      <div key={a.id} className="flex items-center justify-between gap-3 p-4 rounded-2xl bg-[var(--bg-subtle)] border border-[var(--border-color)] text-sm">
                        <div className="flex items-center gap-3">
                          <span className="w-10 h-10 rounded-xl bg-[var(--brand-primary-light)] text-[var(--brand-primary)] flex items-center justify-center shrink-0">
                            <CalendarDays className="w-5 h-5" />
                          </span>
                          <div>
                            <p className="font-extrabold">{formatArabicDateShort(a.date)} • {a.time}</p>
                            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                              {a.visitType} • {a.doctorName || '—'}
                            </p>
                          </div>
                        </div>
                        <span className={`px-3 py-1 rounded-full text-xs font-bold shrink-0 ${st.color}`}>{st.label}</span>
                      </div>
                    );
                  })
                ) : (
                  <EmptyState icon={CalendarDays} title="لا توجد مواعيد لهذا المريض" />
                )}
              </div>
            )}

            {/* Tab 3: Medical Records */}
            {profileTab === 'records' && permissions.canViewMedical && (
              <div className="space-y-3">
                {patientRecords.length ? (
                  patientRecords.map((r) => (
                    <div key={r.id} className="p-4 rounded-2xl bg-[var(--bg-subtle)] border border-[var(--border-color)] space-y-2 text-sm">
                      <div className="flex items-center justify-between pb-2 border-b border-[var(--border-color)]">
                        <span className="inline-flex items-center gap-1.5 font-extrabold text-[var(--brand-primary)]">
                          <Stethoscope className="w-4 h-4" />
                          {formatArabicDateShort(r.visitDate)}
                        </span>
                        <span className="text-xs font-semibold text-[var(--text-secondary)]">{r.doctorName || ''}</span>
                      </div>
                      <p><strong>التشخيص:</strong> {r.diagnosis || '—'}</p>
                      {r.symptoms && <p><strong>الشكوى:</strong> {r.symptoms}</p>}
                      {r.treatment && <p><strong>العلاج:</strong> {r.treatment}</p>}
                      {r.nextFollowUp && (
                        <p className="inline-flex items-center gap-1 text-xs font-bold text-teal-700 dark:text-teal-300 bg-teal-50 dark:bg-teal-900/30 px-2.5 py-1 rounded-lg">
                          <Calendar className="w-3.5 h-3.5" />
                          موعد المتابعة: {formatArabicDateShort(r.nextFollowUp)}
                        </p>
                      )}
                    </div>
                  ))
                ) : (
                  <EmptyState icon={Stethoscope} title="لا توجد زيارات طبية مسجلة" />
                )}
              </div>
            )}

            {/* Tab 4: Prescriptions */}
            {profileTab === 'rx' && permissions.canViewMedical && (
              <div className="space-y-3">
                {patientRx.length ? (
                  patientRx.map((rx) => (
                    <div key={rx.id} className="p-4 rounded-2xl bg-[var(--bg-subtle)] border border-[var(--border-color)] space-y-2.5 text-sm">
                      <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--border-color)] flex-wrap">
                        <span className="inline-flex items-center gap-1.5 font-extrabold text-purple-700 dark:text-purple-300">
                          <FileText className="w-4 h-4" />
                          {formatArabicDateShort(rx.date)}
                          {rx.doctorName && <span className="text-xs font-semibold text-[var(--text-secondary)]">• {rx.doctorName}</span>}
                        </span>
                        <div className="flex items-center gap-2">
                          <span className="rounded-full bg-purple-100 dark:bg-purple-900/40 text-purple-700 dark:text-purple-300 px-2.5 py-0.5 text-[11px] font-bold">
                            {rx.medications?.length || 0} أدوية
                          </span>
                          <button
                            type="button"
                            onClick={() => navigate(`/prescriptions?open=${rx.id}`)}
                            className="clinic-btn-secondary !py-1 !px-2.5 text-[11px]"
                          >
                            <Printer className="w-3.5 h-3.5" />
                            <span>طباعة / PDF / واتساب</span>
                          </button>
                        </div>
                      </div>
                      {(rx.medications || []).length > 0 && (
                        <div className="flex flex-wrap gap-2">
                          {rx.medications.map((m, i) => (
                            <span
                              key={i}
                              className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-color)] px-3 py-1.5 text-xs font-bold"
                            >
                              <Pill className="w-3.5 h-3.5 text-[var(--brand-primary)]" />
                              <span>{m.name}</span>
                              {m.dosage && <span className="text-[var(--text-muted)]">({m.dosage})</span>}
                            </span>
                          ))}
                        </div>
                      )}
                      {rx.notes && <p className="text-xs text-[var(--text-secondary)]"><strong>ملاحظات:</strong> {rx.notes}</p>}
                    </div>
                  ))
                ) : (
                  <EmptyState icon={FileText} title="لا توجد روشتات مسجلة" />
                )}
              </div>
            )}

            {/* Tab 5: Payments */}
            {profileTab === 'payments' && (
              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 px-4 py-3 flex items-center justify-between">
                    <span className="text-xs font-bold text-emerald-800 dark:text-emerald-300">إجمالي المدفوع</span>
                    <span className="text-lg font-extrabold text-emerald-700 dark:text-emerald-200">
                      {formatCurrency(
                        patientPayments.reduce((s, p) => s + Number(p.paidAmount || 0), 0),
                        settings.currency
                      )}
                    </span>
                  </div>
                  <div className={`rounded-2xl border px-4 py-3 flex items-center justify-between ${
                    patientBalance > 0
                      ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300'
                      : 'bg-[var(--bg-subtle)] border-[var(--border-color)] text-[var(--text-secondary)]'
                  }`}>
                    <span className="text-xs font-bold flex items-center gap-1.5">
                      {patientBalance > 0 && <AlertCircle className="w-4 h-4" />}
                      إجمالي الرصيد المتبقي
                    </span>
                    <span className="text-lg font-extrabold">
                      {formatCurrency(patientBalance, settings.currency)}
                    </span>
                  </div>
                </div>
                {patientPayments.length ? (
                  patientPayments.map((pay) => (
                    <div key={pay.id} className="flex items-center justify-between gap-3 p-4 rounded-2xl bg-[var(--bg-subtle)] border border-[var(--border-color)] text-sm">
                      <div>
                        <p className="font-extrabold">{pay.description || 'كشف طبي'}</p>
                        <p className="text-xs text-[var(--text-secondary)] mt-0.5">{formatArabicDateShort(pay.date)}</p>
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
                  <EmptyState icon={Wallet} title="لا توجد مدفوعات مسجلة" />
                )}
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}

import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Stethoscope,
  Mail,
  Lock,
  User,
  Phone,
  ShieldAlert,
  ArrowLeft,
  KeyRound,
  CheckCircle2,
  Database,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';

export function AuthPage() {
  const { login, register, resetPassword, isConfigured } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [mode, setMode] = useState('login'); // login | register | reset
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState('admin');
  const [specialty, setSpecialty] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [resetSent, setResetSent] = useState(false);

  const mapAuthError = (err) => {
    const code = err?.code || '';
    if (code.includes('invalid-credential') || code.includes('wrong-password') || code.includes('user-not-found')) {
      return 'البريد الإلكتروني أو كلمة المرور غير صحيحة';
    }
    if (code.includes('email-already-in-use')) return 'هذا البريد الإلكتروني مسجل بالفعل';
    if (code.includes('weak-password')) return 'كلمة المرور يجب أن تكون 6 أحرف على الأقل';
    if (code.includes('invalid-email')) return 'يرجى إدخال بريد إلكتروني صحيح';
    if (code.includes('too-many-requests')) return 'محاولات كثيرة متتالية، يرجى المحاولة لاحقاً';
    return err?.message || 'حدث خطأ غير متوقع أثناء المصادقة';
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (mode === 'login') {
        await login(email, password);
        toast.success('تم تسجيل الدخول بنجاح');
        navigate('/');
      } else if (mode === 'register') {
        if (!displayName.trim()) {
          setError('يرجى إدخال الاسم بالكامل');
          setLoading(false);
          return;
        }
        await register({ email, password, displayName, role, phone, specialty });
        toast.success('تم إنشاء الحساب بنجاح');
        navigate('/');
      } else {
        await resetPassword(email);
        setResetSent(true);
        toast.success('تم إرسال رابط استعادة كلمة المرور إلى بريدك الإلكتروني');
      }
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-[var(--bg-page)]">
      <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 rounded-3xl overflow-hidden border border-[var(--border-color)] bg-[var(--bg-surface)] shadow-2xl">
        {/* Right Teal Brand Panel */}
        <div className="lg:col-span-5 hero-banner text-white p-8 sm:p-10 flex flex-col justify-between gap-8">
          <div>
            <div className="w-14 h-14 rounded-2xl bg-white/15 backdrop-blur border border-white/25 flex items-center justify-center mb-5">
              <Stethoscope className="w-8 h-8 text-white" />
            </div>
            <h1 className="text-3xl font-extrabold leading-tight">
              عيادتي الطبية
            </h1>
            <p className="text-teal-50/90 text-sm font-medium mt-3 leading-relaxed">
              نظام متكامل لإدارة المرضى، الحجوزات، الكشف الطبي، الروشتات، المدفوعات، والمصروفات مع مزامنة فورية وآمنة عبر Firebase.
            </p>
          </div>

          <div className="space-y-3">
            {[
              'مزامنة لحظية مع Cloud Firestore',
              'صلاحيات منفصلة للمدير والطبيب والاستقبال',
              'طباعة الروشتات وإيصالات الدفع والتقارير',
              'متجاوب بالكامل مع الموبايل والكمبيوتر',
            ].map((item) => (
              <div key={item} className="flex items-center gap-2.5 text-sm font-semibold text-white/95">
                <CheckCircle2 className="w-4 h-4 text-teal-200 shrink-0" />
                <span>{item}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Left Form Panel */}
        <div className="lg:col-span-7 p-6 sm:p-10 flex flex-col justify-center">
          {!isConfigured ? (
            <div className="space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center">
                <Database className="w-6 h-6" />
              </div>
              <h2 className="text-2xl font-extrabold text-[var(--text-primary)]">
                خطوة إعداد Firebase مطلوبة
              </h2>
              <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                النظام مصمم للعمل مباشرة مع قاعدة بيانات <strong>Firebase</strong> حقيقية بدون بيانات وهمية. يرجى اتباع الخطوات التالية لتشغيله فوراً:
              </p>
              <ol className="space-y-2.5 text-sm text-[var(--text-primary)] bg-[var(--bg-subtle)] border border-[var(--border-color)] rounded-2xl p-4 list-decimal list-inside leading-relaxed">
                <li>أنشئ مشروعاً جديداً في <strong>Firebase Console</strong> وفعّل Authentication (Email/Password) وCloud Firestore وStorage.</li>
                <li>انسخ ملف <code className="px-1.5 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-color)] text-xs">.env.example</code> إلى <code className="px-1.5 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-color)] text-xs">.env</code>.</li>
                <li>أدخل مفاتيح مشروع Firebase داخل ملف <code className="px-1.5 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-color)] text-xs">.env</code>.</li>
                <li>انشر قواعد الأمان من ملف <code className="px-1.5 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-color)] text-xs">firestore.rules</code> ثم أعد تشغيل <code className="px-1.5 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-color)] text-xs">npm run dev</code>.</li>
              </ol>
              <p className="text-xs font-semibold text-[var(--text-secondary)]">
                راجع الدليل الكامل في ملف <strong>FIREBASE_SETUP.md</strong> داخل المشروع.
              </p>
            </div>
          ) : (
            <>
              <div className="mb-6">
                <h2 className="text-2xl font-extrabold text-[var(--text-primary)]">
                  {mode === 'login'
                    ? 'تسجيل الدخول إلى النظام'
                    : mode === 'register'
                    ? 'إنشاء حساب مستخدم جديد'
                    : 'استعادة كلمة المرور'}
                </h2>
                <p className="text-sm text-[var(--text-secondary)] mt-1">
                  {mode === 'login'
                    ? 'أدخل بيانات حسابك للوصول إلى لوحة تحكم العيادة'
                    : mode === 'register'
                    ? 'سيتم حفظ بيانات الحساب وصلاحياته في قاعدة بيانات Firestore'
                    : 'سنرسل لك رابط إعادة تعيين كلمة المرور عبر بريدك الإلكتروني'}
                </p>
              </div>

              {error && (
                <div className="mb-4 flex items-center gap-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 px-4 py-3 text-sm font-semibold text-rose-700 dark:text-rose-300">
                  <ShieldAlert className="w-4 h-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {resetSent && mode === 'reset' && (
                <div className="mb-4 flex items-center gap-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 px-4 py-3 text-sm font-semibold text-emerald-700 dark:text-emerald-300">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>تم إرسال الرابط بنجاح. يرجى مراجعة بريدك الإلكتروني.</span>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                {mode === 'register' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="clinic-label">الاسم بالكامل</label>
                      <div className="relative">
                        <User className="w-4 h-4 text-[var(--text-muted)] absolute right-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          required
                          value={displayName}
                          onChange={(e) => setDisplayName(e.target.value)}
                          placeholder="د. أحمد محمد"
                          className="clinic-input pr-9"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="clinic-label">رقم الهاتف</label>
                      <div className="relative">
                        <Phone className="w-4 h-4 text-[var(--text-muted)] absolute right-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="tel"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="01000000000"
                          className="clinic-input pr-9"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="clinic-label">الصلاحية / الدور</label>
                      <select
                        value={role}
                        onChange={(e) => setRole(e.target.value)}
                        className="clinic-input"
                      >
                        <option value="admin">مدير النظام (Admin)</option>
                        <option value="doctor">طبيب (Doctor)</option>
                        <option value="receptionist">موظف استقبال (Receptionist)</option>
                      </select>
                    </div>
                    <div>
                      <label className="clinic-label">التخصص (للأطباء)</label>
                      <input
                        type="text"
                        value={specialty}
                        onChange={(e) => setSpecialty(e.target.value)}
                        placeholder="باطنة / أطفال / أسنان..."
                        className="clinic-input"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label className="clinic-label">البريد الإلكتروني</label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-[var(--text-muted)] absolute right-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="email"
                      required
                      dir="ltr"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="doctor@clinic.com"
                      className="clinic-input pr-9 text-right"
                    />
                  </div>
                </div>

                {mode !== 'reset' && (
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="clinic-label mb-0">كلمة المرور</label>
                      {mode === 'login' && (
                        <button
                          type="button"
                          onClick={() => {
                            setMode('reset');
                            setError('');
                            setResetSent(false);
                          }}
                          className="text-xs font-bold text-[var(--brand-primary)] hover:underline"
                        >
                          نسيت كلمة المرور؟
                        </button>
                      )}
                    </div>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-[var(--text-muted)] absolute right-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="password"
                        required
                        dir="ltr"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••"
                        className="clinic-input pr-9 text-right"
                      />
                    </div>
                  </div>
                )}

                <button type="submit" disabled={loading} className="clinic-btn-primary w-full py-3 text-sm">
                  {loading ? (
                    <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                  ) : mode === 'reset' ? (
                    <KeyRound className="w-4 h-4" />
                  ) : (
                    <ArrowLeft className="w-4 h-4" />
                  )}
                  <span>
                    {mode === 'login'
                      ? 'تسجيل الدخول'
                      : mode === 'register'
                      ? 'إنشاء الحساب والدخول'
                      : 'إرسال رابط الاستعادة'}
                  </span>
                </button>
              </form>

              <div className="mt-6 pt-5 border-t border-[var(--border-color)] flex items-center justify-center gap-2 text-sm">
                {mode === 'login' ? (
                  <>
                    <span className="text-[var(--text-secondary)]">مستخدم جديد؟</span>
                    <button
                      type="button"
                      onClick={() => {
                        setMode('register');
                        setError('');
                      }}
                      className="font-extrabold text-[var(--brand-primary)] hover:underline"
                    >
                      إنشاء حساب جديد
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setMode('login');
                      setError('');
                      setResetSent(false);
                    }}
                    className="font-extrabold text-[var(--brand-primary)] hover:underline"
                  >
                    العودة إلى تسجيل الدخول
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

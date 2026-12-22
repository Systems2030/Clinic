import { ShieldCheck, Lock, UserCheck, UserX } from 'lucide-react';
import { useClinicData } from '../contexts/ClinicDataContext';
import { useAuth, ROLE_LABELS } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { COLLECTIONS, updateDocument } from '../firebase/services';
import { EmptyState } from '../components/UI';

export function UsersPage() {
  const { users } = useClinicData();
  const { permissions, profile } = useAuth();
  const toast = useToast();

  if (!permissions.isAdmin) {
    return (
      <div className="clinic-card p-10">
        <EmptyState
          icon={Lock}
          title="صفحة خاصة بمدير النظام"
          description="إدارة المستخدمين والصلاحيات متاحة فقط لحساب Admin."
        />
      </div>
    );
  }

  const updateUser = async (u, patch) => {
    try {
      await updateDocument(COLLECTIONS.USERS, u.id || u.uid, patch);
      toast.success('تم تحديث صلاحيات المستخدم بنجاح');
    } catch (err) {
      toast.error(err?.message || 'تعذر التحديث');
    }
  };

  return (
    <div className="space-y-5 animate-fade-in">
      <div className="clinic-card p-5">
        <div className="flex items-center gap-2.5 mb-2">
          <ShieldCheck className="w-5 h-5 text-[var(--brand-primary)]" />
          <h2 className="text-lg font-extrabold">إدارة المستخدمين والصلاحيات</h2>
        </div>
        <p className="text-sm text-[var(--text-secondary)]">
          يتم تطبيق الصلاحيات على مستوى الواجهة وأيضاً على مستوى قاعدة بيانات Firebase عبر ملف <code className="text-xs px-1.5 py-0.5 rounded bg-[var(--bg-subtle)] border border-[var(--border-color)]">firestore.rules</code>.
        </p>
      </div>

      <div className="clinic-card overflow-hidden">
        {users.length ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[var(--bg-subtle)] border-b border-[var(--border-color)] text-xs text-[var(--text-secondary)]">
                <tr>
                  <th className="py-3 px-4 text-right font-bold">المستخدم</th>
                  <th className="py-3 px-4 text-right font-bold">الدور / الصلاحية</th>
                  <th className="py-3 px-4 text-center font-bold">البيانات الطبية</th>
                  <th className="py-3 px-4 text-center font-bold">الحسابات</th>
                  <th className="py-3 px-4 text-center font-bold">الحالة</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-color)]">
                {users.map((u) => {
                  const isSelf = (u.uid || u.id) === profile?.uid;
                  const perms = u.permissions || {};
                  return (
                    <tr key={u.id || u.uid} className="hover:bg-[var(--bg-subtle)]">
                      <td className="py-3 px-4">
                        <p className="font-bold">{u.displayName || 'مستخدم'}</p>
                        <p className="text-[11px] text-[var(--text-muted)]">{u.email}</p>
                      </td>
                      <td className="py-3 px-4">
                        <select
                          disabled={isSelf}
                          value={u.role || 'receptionist'}
                          onChange={(e) => updateUser(u, { role: e.target.value })}
                          className="clinic-input !w-auto !py-1.5 text-xs font-bold"
                        >
                          {Object.entries(ROLE_LABELS).map(([k, v]) => (
                            <option key={k} value={k}>{v}</option>
                          ))}
                        </select>
                      </td>
                      <td className="py-3 px-4 text-center">
                        <input
                          type="checkbox"
                          disabled={u.role === 'admin' || u.role === 'doctor'}
                          checked={u.role === 'admin' || u.role === 'doctor' || perms.viewMedicalRecords === true}
                          onChange={(e) =>
                            updateUser(u, {
                              permissions: { ...perms, viewMedicalRecords: e.target.checked },
                            })
                          }
                          className="w-4 h-4 accent-[#0f7f89]"
                        />
                      </td>
                      <td className="py-3 px-4 text-center">
                        <input
                          type="checkbox"
                          disabled={u.role === 'admin'}
                          checked={u.role === 'admin' || perms.manageFinance === true}
                          onChange={(e) =>
                            updateUser(u, {
                              permissions: { ...perms, manageFinance: e.target.checked },
                            })
                          }
                          className="w-4 h-4 accent-[#0f7f89]"
                        />
                      </td>
                      <td className="py-3 px-4 text-center">
                        <button
                          type="button"
                          disabled={isSelf}
                          onClick={() => updateUser(u, { active: u.active === false })}
                          className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold transition-colors ${
                            u.active !== false
                              ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300'
                              : 'bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300'
                          }`}
                        >
                          {u.active !== false ? <UserCheck className="w-3.5 h-3.5" /> : <UserX className="w-3.5 h-3.5" />}
                          <span>{u.active !== false ? 'نشط' : 'معطل'}</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState icon={ShieldCheck} title="لا يوجد مستخدمون مسجلون" />
        )}
      </div>
    </div>
  );
}

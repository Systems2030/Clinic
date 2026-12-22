import { createContext, useContext, useEffect, useState, useMemo } from 'react';
import {
  COLLECTIONS,
  subscribeCollection,
  subscribeDoc,
  orderBy,
} from '../firebase/services';
import { useAuth } from './AuthContext';
import { getTodayISO, getCurrentMonthISO } from '../utils/formatters';

const ClinicDataContext = createContext(null);

export const DEFAULT_CLINIC_SETTINGS = {
  clinicName: 'عيادتي الطبية',
  doctorTitle: 'استشاري الباطنة والطب العام',
  phone: '',
  address: '',
  currency: 'ج.م',
  defaultFee: 300,
  followupFee: 150,
  consultationFee: 100,
  workingHoursStart: '09:00',
  workingHoursEnd: '21:00',
  slotDuration: 30,
  prescriptionFooter: 'نتمنى لكم الشفاء العاجل — يرجى إحضار الروشتة عند المتابعة',
  logoUrl: '',
};

export function ClinicDataProvider({ children }) {
  const { isAuthenticated, isConfigured, permissions, profile } = useAuth();

  const [patients, setPatients] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [medicalRecords, setMedicalRecords] = useState([]);
  const [prescriptions, setPrescriptions] = useState([]);
  const [payments, setPayments] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [users, setUsers] = useState([]);
  const [settings, setSettings] = useState(DEFAULT_CLINIC_SETTINGS);
  const [isOnline, setIsOnline] = useState(typeof navigator !== 'undefined' ? navigator.onLine : true);
  const [syncLoading, setSyncLoading] = useState(true);
  const [syncError, setSyncError] = useState('');

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    if (!isConfigured || !isAuthenticated || !profile) {
      setPatients([]);
      setAppointments([]);
      setMedicalRecords([]);
      setPrescriptions([]);
      setPayments([]);
      setExpenses([]);
      setUsers([]);
      setSyncLoading(false);
      return;
    }

    setSyncLoading(true);
    setSyncError('');
    const unsubs = [];
    let resolvedCount = 0;
    const expected = 4;
    const markReady = () => {
      resolvedCount += 1;
      if (resolvedCount >= expected) setSyncLoading(false);
    };

    const handleErr = (label) => (err) => {
      if (err?.code === 'permission-denied') return;
      setSyncError(`خطأ في مزامنة ${label}`);
    };

    unsubs.push(
      subscribeCollection(
        COLLECTIONS.PATIENTS,
        [orderBy('createdAt', 'desc')],
        (items) => {
          setPatients(items);
          markReady();
        },
        handleErr('المرضى')
      )
    );

    unsubs.push(
      subscribeCollection(
        COLLECTIONS.APPOINTMENTS,
        [orderBy('date', 'desc')],
        (items) => {
          setAppointments(items);
          markReady();
        },
        handleErr('المواعيد')
      )
    );

    unsubs.push(
      subscribeCollection(
        COLLECTIONS.PAYMENTS,
        [orderBy('date', 'desc')],
        (items) => {
          setPayments(items);
          markReady();
        },
        handleErr('المدفوعات')
      )
    );

    unsubs.push(
      subscribeDoc(
        COLLECTIONS.SETTINGS,
        'clinic',
        (docData) => {
          setSettings(docData ? { ...DEFAULT_CLINIC_SETTINGS, ...docData } : DEFAULT_CLINIC_SETTINGS);
          markReady();
        },
        handleErr('الإعدادات')
      )
    );

    if (permissions.canViewMedical) {
      unsubs.push(
        subscribeCollection(
          COLLECTIONS.MEDICAL_RECORDS,
          [orderBy('visitDate', 'desc')],
          setMedicalRecords,
          handleErr('السجلات الطبية')
        )
      );
      unsubs.push(
        subscribeCollection(
          COLLECTIONS.PRESCRIPTIONS,
          [orderBy('date', 'desc')],
          setPrescriptions,
          handleErr('الروشتات')
        )
      );
    } else {
      setMedicalRecords([]);
      setPrescriptions([]);
    }

    if (permissions.isAdmin || permissions.isReceptionist) {
      unsubs.push(
        subscribeCollection(
          COLLECTIONS.EXPENSES,
          [orderBy('date', 'desc')],
          setExpenses,
          handleErr('المصروفات')
        )
      );
    }

    unsubs.push(
      subscribeCollection(
        COLLECTIONS.USERS,
        [],
        setUsers,
        () => {}
      )
    );

    const fallbackTimer = setTimeout(() => setSyncLoading(false), 1800);

    return () => {
      clearTimeout(fallbackTimer);
      unsubs.forEach((u) => u && u());
    };
  }, [isConfigured, isAuthenticated, profile?.uid, permissions.canViewMedical, permissions.isAdmin, permissions.isReceptionist]);

  const doctors = useMemo(() => {
    const list = users.filter((u) => u.active !== false && (u.role === 'doctor' || u.role === 'admin'));
    if (!list.length && profile) return [profile];
    return list;
  }, [users, profile]);

  const stats = useMemo(() => {
    const today = getTodayISO();
    const month = getCurrentMonthISO();

    const activePatients = patients.filter((p) => !p.archived);
    const newPatientsToday = activePatients.filter((p) => {
      if (p.firstVisitDate === today) return true;
      const created = p.createdAt?.toDate ? p.createdAt.toDate() : null;
      if (!created) return false;
      const iso = `${created.getFullYear()}-${String(created.getMonth() + 1).padStart(2, '0')}-${String(created.getDate()).padStart(2, '0')}`;
      return iso === today;
    }).length;

    const todayAppointments = appointments.filter((a) => a.date === today && a.status !== 'cancelled');
    const attendedToday = todayAppointments.filter((a) => a.status === 'attended' || a.status === 'completed').length;
    const waitingToday = todayAppointments.filter((a) => a.status === 'new' || a.status === 'confirmed').length;
    const upcomingAppointments = appointments.filter((a) => a.date > today && a.status !== 'cancelled').length;

    const todayRevenue = payments
      .filter((p) => p.date === today)
      .reduce((sum, p) => sum + Number(p.paidAmount || 0), 0);
    const monthRevenue = payments
      .filter((p) => String(p.date || '').startsWith(month))
      .reduce((sum, p) => sum + Number(p.paidAmount || 0), 0);
    const totalPending = payments.reduce((sum, p) => sum + Math.max(0, Number(p.remainingAmount || 0)), 0);
    const monthExpenses = expenses
      .filter((e) => String(e.date || '').startsWith(month))
      .reduce((sum, e) => sum + Number(e.amount || 0), 0);

    const attendanceRate = todayAppointments.length
      ? Math.round((attendedToday / todayAppointments.length) * 100)
      : 0;

    return {
      totalPatients: activePatients.length,
      newPatientsToday,
      todayAppointmentsCount: todayAppointments.length,
      attendedToday,
      waitingToday,
      upcomingAppointments,
      todayRevenue,
      monthRevenue,
      totalPending,
      monthExpenses,
      netMonth: monthRevenue - monthExpenses,
      attendanceRate,
      todayAppointments,
    };
  }, [patients, appointments, payments, expenses]);

  return (
    <ClinicDataContext.Provider
      value={{
        patients,
        appointments,
        medicalRecords,
        prescriptions,
        payments,
        expenses,
        users,
        doctors,
        settings,
        stats,
        isOnline,
        syncLoading,
        syncError,
      }}
    >
      {children}
    </ClinicDataContext.Provider>
  );
}

export function useClinicData() {
  const ctx = useContext(ClinicDataContext);
  if (!ctx) throw new Error('useClinicData must be used inside ClinicDataProvider');
  return ctx;
}

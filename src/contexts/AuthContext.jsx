import { createContext, useContext, useEffect, useState, useMemo } from 'react';
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  sendPasswordResetEmail,
  updateProfile,
} from 'firebase/auth';
import { doc, getDoc, setDoc, onSnapshot, serverTimestamp } from 'firebase/firestore';
import { auth, db, isFirebaseConfigured } from '../firebase/config';
import { COLLECTIONS } from '../firebase/services';

const AuthContext = createContext(null);

export const ROLE_LABELS = {
  admin: 'مدير النظام',
  doctor: 'طبيب',
  receptionist: 'موظف استقبال',
};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState('');

  useEffect(() => {
    if (!isFirebaseConfigured || !auth || !db) {
      setLoading(false);
      return;
    }

    let unsubscribeProfile = null;

    const unsubscribeAuth = onAuthStateChanged(auth, async (fbUser) => {
      if (unsubscribeProfile) {
        unsubscribeProfile();
        unsubscribeProfile = null;
      }

      if (!fbUser) {
        setUser(null);
        setProfile(null);
        setLoading(false);
        return;
      }

      setUser(fbUser);
      const userRef = doc(db, COLLECTIONS.USERS, fbUser.uid);

      try {
        const snap = await getDoc(userRef);
        if (!snap.exists()) {
          // Ensure user document exists in Firestore
          await setDoc(userRef, {
            uid: fbUser.uid,
            email: fbUser.email || '',
            displayName: fbUser.displayName || fbUser.email?.split('@')[0] || 'مستخدم جديد',
            role: 'admin',
            active: true,
            specialty: '',
            phone: '',
            permissions: {
              viewMedicalRecords: true,
              manageFinance: true,
              deletePatients: true,
              manageUsers: true,
            },
            createdAt: serverTimestamp(),
            lastLoginAt: serverTimestamp(),
          });
        }
      } catch (err) {
        console.error('Error initializing user doc:', err);
      }

      unsubscribeProfile = onSnapshot(
        userRef,
        (snap) => {
          if (snap.exists()) {
            setProfile({ id: snap.id, ...snap.data() });
          } else {
            setProfile(null);
          }
          setLoading(false);
        },
        (err) => {
          console.error('Profile listener error:', err);
          setAuthError('تعذر تحميل صلاحيات المستخدم من قاعدة البيانات');
          setLoading(false);
        }
      );
    });

    return () => {
      unsubscribeAuth();
      if (unsubscribeProfile) unsubscribeProfile();
    };
  }, []);

  const login = async (email, password) => {
    setAuthError('');
    if (!auth) throw new Error('Firebase غير مُعد');
    const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
    try {
      await setDoc(
        doc(db, COLLECTIONS.USERS, cred.user.uid),
        { lastLoginAt: serverTimestamp() },
        { merge: true }
      );
    } catch {
      // non-fatal
    }
    return cred.user;
  };

  const register = async ({ email, password, displayName, role = 'admin', phone = '', specialty = '' }) => {
    setAuthError('');
    if (!auth || !db) throw new Error('Firebase غير مُعد');
    const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
    await updateProfile(cred.user, { displayName: displayName.trim() });

    const defaultPermissions = {
      admin: {
        viewMedicalRecords: true,
        manageFinance: true,
        deletePatients: true,
        manageUsers: true,
      },
      doctor: {
        viewMedicalRecords: true,
        manageFinance: false,
        deletePatients: false,
        manageUsers: false,
      },
      receptionist: {
        viewMedicalRecords: false,
        manageFinance: true,
        deletePatients: false,
        manageUsers: false,
      },
    };

    await setDoc(doc(db, COLLECTIONS.USERS, cred.user.uid), {
      uid: cred.user.uid,
      email: email.trim(),
      displayName: displayName.trim(),
      role,
      active: true,
      phone: phone.trim(),
      specialty: specialty.trim(),
      permissions: defaultPermissions[role] || defaultPermissions.receptionist,
      createdAt: serverTimestamp(),
      lastLoginAt: serverTimestamp(),
    });
    return cred.user;
  };

  const resetPassword = async (email) => {
    if (!auth) throw new Error('Firebase غير مُعد');
    await sendPasswordResetEmail(auth, email.trim());
  };

  const logout = async () => {
    if (!auth) return;
    await signOut(auth);
  };

  const permissions = useMemo(() => {
    const role = profile?.role || 'receptionist';
    const p = profile?.permissions || {};
    const isAdmin = role === 'admin';
    const isDoctor = role === 'doctor';
    const isReceptionist = role === 'receptionist';
    return {
      role,
      roleLabel: ROLE_LABELS[role] || role,
      isAdmin,
      isDoctor,
      isReceptionist,
      canViewMedical: isAdmin || isDoctor || p.viewMedicalRecords === true,
      canWriteMedical: isAdmin || isDoctor,
      canManageFinance: isAdmin || isReceptionist || p.manageFinance === true,
      canDeletePatients: isAdmin || p.deletePatients === true,
      canManageUsers: isAdmin || p.manageUsers === true,
      canManageSettings: isAdmin,
    };
  }, [profile]);

  const value = {
    user,
    profile,
    loading,
    authError,
    isAuthenticated: Boolean(user),
    isConfigured: isFirebaseConfigured,
    login,
    register,
    resetPassword,
    logout,
    permissions,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}

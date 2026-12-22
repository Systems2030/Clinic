import {
  collection,
  doc,
  addDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  getDoc,
  getDocs,
  query,
  where,
  orderBy,
  onSnapshot,
  runTransaction,
  serverTimestamp,
} from 'firebase/firestore';
import {
  ref,
  uploadBytes,
  getDownloadURL,
} from 'firebase/storage';
import { db, storage, isFirebaseConfigured } from './config';

export const COLLECTIONS = {
  USERS: 'users',
  PATIENTS: 'patients',
  APPOINTMENTS: 'appointments',
  MEDICAL_RECORDS: 'medicalRecords',
  PRESCRIPTIONS: 'prescriptions',
  PAYMENTS: 'payments',
  EXPENSES: 'expenses',
  SETTINGS: 'settings',
  COUNTERS: 'counters',
};

function assertDb() {
  if (!isFirebaseConfigured || !db) {
    throw new Error('لم يتم إعداد اتصال Firebase بعد. يرجى إضافة متغيرات البيئة في ملف .env');
  }
}

export function subscribeCollection(collectionName, constraints = [], callback, onError) {
  if (!isFirebaseConfigured || !db) {
    callback([]);
    return () => {};
  }
  const colRef = collection(db, collectionName);
  const q = constraints.length ? query(colRef, ...constraints) : colRef;
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      callback(items);
    },
    (err) => {
      console.error(`Firestore error on ${collectionName}:`, err);
      if (onError) onError(err);
    }
  );
}

export function subscribeDoc(collectionName, docId, callback, onError) {
  if (!isFirebaseConfigured || !db || !docId) {
    callback(null);
    return () => {};
  }
  return onSnapshot(
    doc(db, collectionName, docId),
    (snap) => {
      callback(snap.exists() ? { id: snap.id, ...snap.data() } : null);
    },
    (err) => {
      console.error(`Firestore doc error on ${collectionName}/${docId}:`, err);
      if (onError) onError(err);
    }
  );
}

// Atomic sequential patient code generator: P-1001, P-1002, ...
export async function generateNextCode(counterName = 'patients', prefix = 'P-') {
  assertDb();
  const counterRef = doc(db, COLLECTIONS.COUNTERS, counterName);
  const nextNumber = await runTransaction(db, async (tx) => {
    const snap = await tx.get(counterRef);
    const current = snap.exists() ? Number(snap.data().value || 1000) : 1000;
    const next = current + 1;
    tx.set(counterRef, { value: next, updatedAt: serverTimestamp() }, { merge: true });
    return next;
  });
  return `${prefix}${nextNumber}`;
}

// Generic CRUD
export async function createDocument(collectionName, data) {
  assertDb();
  const colRef = collection(db, collectionName);
  const docRef = await addDoc(colRef, {
    ...data,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return docRef.id;
}

export async function setDocument(collectionName, id, data, merge = true) {
  assertDb();
  await setDoc(
    doc(db, collectionName, id),
    {
      ...data,
      updatedAt: serverTimestamp(),
    },
    { merge }
  );
}

export async function updateDocument(collectionName, id, data) {
  assertDb();
  await updateDoc(doc(db, collectionName, id), {
    ...data,
    updatedAt: serverTimestamp(),
  });
}

export async function deleteDocument(collectionName, id) {
  assertDb();
  await deleteDoc(doc(db, collectionName, id));
}

export async function fetchDocument(collectionName, id) {
  assertDb();
  const snap = await getDoc(doc(db, collectionName, id));
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}

export async function fetchCollection(collectionName, constraints = []) {
  assertDb();
  const colRef = collection(db, collectionName);
  const q = constraints.length ? query(colRef, ...constraints) : colRef;
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

// Appointment conflict checker (same doctor, same date, same time, not cancelled)
export async function checkAppointmentConflict({ doctorId, date, time, excludeId = null }) {
  assertDb();
  const snap = await getDocs(
    query(
      collection(db, COLLECTIONS.APPOINTMENTS),
      where('date', '==', date),
      where('time', '==', time)
    )
  );
  return snap.docs.some((d) => {
    if (excludeId && d.id === excludeId) return false;
    const data = d.data();
    if (data.status === 'cancelled') return false;
    if (doctorId && data.doctorId) return data.doctorId === doctorId;
    return true;
  });
}

// Upload file (patient photo, clinic logo, medical attachment) to Firebase Storage
export async function uploadFile(file, pathPrefix = 'uploads') {
  assertDb();
  if (!storage) throw new Error('Firebase Storage غير مفعّل');
  const safeName = `${Date.now()}_${file.name.replace(/[^\w.-]/g, '_')}`;
  const storageRef = ref(storage, `${pathPrefix}/${safeName}`);
  await uploadBytes(storageRef, file);
  return getDownloadURL(storageRef);
}

// Full Firestore backup export (JSON)
export async function exportFullBackup() {
  assertDb();
  const backup = {
    exportedAt: new Date().toISOString(),
    collections: {},
  };
  const targets = [
    COLLECTIONS.USERS,
    COLLECTIONS.PATIENTS,
    COLLECTIONS.APPOINTMENTS,
    COLLECTIONS.MEDICAL_RECORDS,
    COLLECTIONS.PRESCRIPTIONS,
    COLLECTIONS.PAYMENTS,
    COLLECTIONS.EXPENSES,
    COLLECTIONS.SETTINGS,
  ];
  for (const name of targets) {
    try {
      const snap = await getDocs(collection(db, name));
      backup.collections[name] = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    } catch {
      backup.collections[name] = [];
    }
  }
  return backup;
}

export { where, orderBy, query, collection };

import {
    collection,
    doc,
    getDoc,
    getDocs,
    setDoc,
    addDoc,
    updateDoc,
    deleteDoc,
    query,
    where,
    orderBy,
    onSnapshot,
    Timestamp
} from "firebase/firestore";
import { db } from "./firebase";
import { RekodTasmik, Pelajar, Kelas, User } from "@/types";

// User Helpers
export const createUserProfile = async (uid: string, data: Partial<User>) => {
    const userRef = doc(db, "users", uid);
    await setDoc(userRef, { ...data, createdAt: Timestamp.now() }, { merge: true });
};

export const getUserProfile = async (uid: string) => {
    const userRef = doc(db, "users", uid);
    const userSnap = await getDoc(userRef);
    return userSnap.exists() ? userSnap.data() as User : null;
};

// Kelas Helpers
export const getSenaraiKelas = async () => {
    const q = query(collection(db, "kelas"), orderBy("nama"));
    const querySnapshot = await getDocs(q);
    return querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Kelas));
};

export const getKelasByGuruId = async (guruId: string) => {
    const q = query(collection(db, "kelas"), where("guruId", "==", guruId));
    const querySnapshot = await getDocs(q);
    return querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Kelas));
};

// Pelajar Helpers
export const getPelajarByKelasId = async (kelasId: string) => {
    const q = query(collection(db, "pelajar"), where("kelasId", "==", kelasId), orderBy("nama"));
    const querySnapshot = await getDocs(q);
    return querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Pelajar));
};

export const getPelajarByPenjagaId = async (penjagaId: string) => {
    const q = query(collection(db, "pelajar"), where("ibuBapaId", "==", penjagaId));
    const querySnapshot = await getDocs(q);
    return querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Pelajar));
};

// Rekod Tasmik Helpers
export const createRekodTasmik = async (rekod: Omit<RekodTasmik, "id">) => {
    const colRef = collection(db, "rekod_tasmik");
    await addDoc(colRef, { ...rekod, tarikh: Timestamp.now() });
};

export const getRekodTasmikByPelajarId = (pelajarId: string, callback: (rekods: RekodTasmik[]) => void) => {
    const q = query(
        collection(db, "rekod_tasmik"),
        where("pelajarId", "==", pelajarId)
    );

    return onSnapshot(q, (snapshot) => {
        const rekods = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as RekodTasmik));

        // Manual sorting to avoid Firestore index requirement
        rekods.sort((a, b) => {
            const timeA = a.tarikh && 'toMillis' in a.tarikh ? a.tarikh.toMillis() : 0;
            const timeB = b.tarikh && 'toMillis' in b.tarikh ? b.tarikh.toMillis() : 0;
            return timeB - timeA;
        });

        callback(rekods);
    });
};

// Notification Helpers
export const createNotifikasi = async (userId: string, tajuk: string, mesej: string) => {
    const colRef = collection(db, "notifikasi");
    await addDoc(colRef, {
        userId,
        tajuk,
        mesej,
        status: "unread",
        createdAt: Timestamp.now(),
    });
};

"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { collection, onSnapshot, query, where, orderBy } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "./AuthContext";

interface AdminDataContextType {
    senaraiGuru: any[];
    senaraiIbuBapa: any[];
    senaraiKelas: any[];
    senaraiPelajar: any[];
    senaraiTasmik: any[];
    senaraiKehadiran: any[];
    tetapan: any;
    isDataReady: boolean;
    syncing: boolean;
}

const AdminDataContext = createContext<AdminDataContextType>({
    senaraiGuru: [],
    senaraiIbuBapa: [],
    senaraiKelas: [],
    senaraiPelajar: [],
    senaraiTasmik: [],
    senaraiKehadiran: [],
    tetapan: {},
    isDataReady: false,
    syncing: true,
});

export const useAdminData = () => useContext(AdminDataContext);

export const AdminDataProvider = ({ children }: { children: React.ReactNode }) => {
    const { user, userRole } = useAuth();
    const [senaraiGuru, setSenaraiGuru] = useState<any[]>([]);
    const [senaraiIbuBapa, setSenaraiIbuBapa] = useState<any[]>([]);
    const [senaraiKelas, setSenaraiKelas] = useState<any[]>([]);
    const [senaraiPelajar, setSenaraiPelajar] = useState<any[]>([]);
    const [senaraiTasmik, setSenaraiTasmik] = useState<any[]>([]);
    const [senaraiKehadiran, setSenaraiKehadiran] = useState<any[]>([]);
    const [tetapan, setTetapan] = useState<any>({});
    const [isDataReady, setIsDataReady] = useState(false);
    const [syncing, setSyncing] = useState(true);

    useEffect(() => {
        if (!user || userRole !== "admin") {
            setIsDataReady(false);
            return;
        }

        console.log("AdminDataProvider: Starting real-time sync...");
        setSyncing(true);

        // 1. Listen to Teachers
        const qGuru = query(collection(db, "users"), where("role", "==", "guru"));
        const unsubGuru = onSnapshot(qGuru, (snapshot) => {
            const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            setSenaraiGuru(data);
        });

        // 2. Listen to Parents
        const qIbuBapa = query(collection(db, "users"), where("role", "==", "ibu-bapa"));
        const unsubIbuBapa = onSnapshot(qIbuBapa, (snapshot) => {
            const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            setSenaraiIbuBapa(data);
        });

        // 3. Listen to Classes
        const qKelas = query(collection(db, "kelas"), orderBy("nama", "asc"));
        const unsubKelas = onSnapshot(qKelas, (snapshot) => {
            const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            setSenaraiKelas(data);
        });

        // 4. Listen to Students
        const qPelajar = query(collection(db, "pelajar"), orderBy("nama", "asc"));
        const unsubPelajar = onSnapshot(qPelajar, (snapshot) => {
            const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            setSenaraiPelajar(data);
        });

        const parseFirestoreDate = (val: any) => {
            if (!val) return new Date();
            if (typeof val.toDate === 'function') return val.toDate();
            if (val.seconds) return new Date(val.seconds * 1000);
            const d = new Date(val);
            return isNaN(d.getTime()) ? new Date() : d;
        };

        // 5. Listen to Tasmik Records
        const qTasmik = query(collection(db, "rekod_tasmik"), orderBy("tarikh", "desc"));
        const unsubTasmik = onSnapshot(qTasmik, (snapshot) => {
            const data = snapshot.docs.map(doc => {
                const d = doc.data();
                const rawDate = d.tarikh || d.tarikhMasa || d.createdAt;
                return { id: doc.id, ...d, date: parseFirestoreDate(rawDate) };
            });
            setSenaraiTasmik(data);
            setIsDataReady(true);
            setSyncing(false);
        });

        // 6. Listen to Attendance
        const qAttendance = collection(db, "kehadiran");
        const unsubAttendance = onSnapshot(qAttendance, (snapshot) => {
            const data = snapshot.docs.map(doc => {
                const d = doc.data();
                return { id: doc.id, ...d, date: parseFirestoreDate(d.tarikh) };
            });
            setSenaraiKehadiran(data);
        });

        // 5. Listen to Settings
        const unsubTetapan = onSnapshot(collection(db, "tetapan"), (snapshot) => {
            const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            const mainTetapan = data.find(d => d.id === 'tetapan_utama') || {};
            setTetapan(mainTetapan);
        });

        return () => {
            unsubGuru();
            unsubIbuBapa();
            unsubKelas();
            unsubPelajar();
            unsubTasmik();
            unsubAttendance();
            unsubTetapan();
        };
    }, [user, userRole]);

    return (
        <AdminDataContext.Provider value={{
            senaraiGuru,
            senaraiIbuBapa,
            senaraiKelas,
            senaraiPelajar,
            senaraiTasmik,
            senaraiKehadiran,
            tetapan,
            isDataReady,
            syncing
        }}>
            {children}
        </AdminDataContext.Provider>
    );
};

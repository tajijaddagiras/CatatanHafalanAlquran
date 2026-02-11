"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { collection, onSnapshot, query, where, orderBy, doc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "./AuthContext";

interface AdminDataContextType {
    senaraiGuru: any[];
    senaraiKelas: any[];
    senaraiPelajar: any[];
    senaraiIbuBapa: any[];
    senaraiTasmik: any[];
    senaraiKehadiran: any[];
    tetapan: any;
    isDataReady: boolean;
    syncing: boolean;
}

const AdminDataContext = createContext<AdminDataContextType>({
    senaraiGuru: [],
    senaraiKelas: [],
    senaraiPelajar: [],
    senaraiIbuBapa: [],
    senaraiTasmik: [],
    senaraiKehadiran: [],
    tetapan: {},
    isDataReady: false,
    syncing: true,
});

export const useAdminData = () => useContext(AdminDataContext);

export const AdminDataProvider = ({ children }: { children: React.ReactNode }) => {
    const { user, userRole, userProfile, loading: authLoading } = useAuth();
    const [senaraiGuru, setSenaraiGuru] = useState<any[]>([]);
    const [senaraiKelas, setSenaraiKelas] = useState<any[]>([]);
    const [senaraiPelajar, setSenaraiPelajar] = useState<any[]>([]);
    const [senaraiIbuBapa, setSenaraiIbuBapa] = useState<any[]>([]);
    const [senaraiTasmik, setSenaraiTasmik] = useState<any[]>([]);
    const [senaraiKehadiran, setSenaraiKehadiran] = useState<any[]>([]);
    const [tetapan, setTetapan] = useState<any>({});
    const [isDataReady, setIsDataReady] = useState(false);
    const [syncing, setSyncing] = useState(true);

    const resetData = () => {
        setSenaraiGuru([]);
        setSenaraiKelas([]);
        setSenaraiPelajar([]);
        setSenaraiIbuBapa([]);
        setSenaraiTasmik([]);
        setSenaraiKehadiran([]);
        setTetapan({});
        setIsDataReady(false);
    };

    useEffect(() => {
        if (authLoading) return; // Wait for Auth to finish loading profile

        if (!user || userRole !== "admin") {
            setSyncing(false);
            return;
        }

        const instId = userProfile?.institutionId;

        // CRITICAL: Prevent global query flicker during race conditions
        // If user logged in but profile not yet injected, WAIT.
        if (user && !userProfile) {
            console.log("AdminDataProvider: User detected but profile not ready. Waiting to prevent global flicker...");
            return;
        }

        console.log(`AdminDataProvider: Starting real-time sync. Institution: ${instId || "LEGACY/GLOBAL"}...`);

        setSyncing(true);
        setIsDataReady(false);

        // Utility to build query based on institutionId
        const buildQuery = (collectionName: string, constraints: any[] = []) => {
            const baseRef = collection(db, collectionName);
            const activeConstraints = [...constraints];

            if (instId) {
                // Multi-tenant mode: ALWAYS filter by institutionId
                activeConstraints.push(where("institutionId", "==", instId));
            } else if (user) {
                // Potential legacy user or race condition. 
                // We warn but allow global FOR LEGACY COMPATIBILITY.
                // In a true SaaS, you might want to force a filter here.
                console.warn(`AdminDataProvider: QUERYING GLOBAL for ${collectionName}. (No institutionId found)`);
            }

            return query(baseRef, ...activeConstraints);
        };

        // 1. Listen to Teachers
        const qGuru = buildQuery("users", [where("role", "==", "guru")]);
        const unsubGuru = onSnapshot(qGuru, (snapshot) => {
            const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            setSenaraiGuru(data);
        });

        // 2. Listen to Parents
        const qIbuBapa = buildQuery("users", [where("role", "==", "ibuBapa")]);
        const unsubIbuBapa = onSnapshot(qIbuBapa, (snapshot) => {
            const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            setSenaraiIbuBapa(data);
        });

        // 3. Listen to Classes
        const qKelas = buildQuery("kelas", [orderBy("nama", "asc")]);
        const unsubKelas = onSnapshot(qKelas, (snapshot) => {
            const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            setSenaraiKelas(data);
        });

        // 4. Listen to Students
        const qPelajar = buildQuery("pelajar", [orderBy("nama", "asc")]);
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
        const qTasmik = buildQuery("rekod_tasmik", [orderBy("tarikh", "desc")]);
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
        const qAttendance = buildQuery("kehadiran");
        const unsubAttendance = onSnapshot(qAttendance, (snapshot) => {
            const data = snapshot.docs.map(doc => {
                const d = doc.data();
                return { id: doc.id, ...d, date: parseFirestoreDate(d.tarikh) };
            });
            setSenaraiKehadiran(data);
        });

        // 7. Listen to Settings (Document specific or legacy)
        const tetapanDocId = instId || "tetapan_utama";
        const unsubTetapan = onSnapshot(doc(db, "tetapan", tetapanDocId), (snapshot: any) => {
            if (snapshot.exists()) {
                setTetapan({ id: snapshot.id, ...snapshot.data() });
            } else {
                setTetapan({});
            }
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
    }, [user, userRole, userProfile, authLoading]);

    return (
        <AdminDataContext.Provider value={{
            senaraiGuru,
            senaraiKelas,
            senaraiPelajar,
            senaraiIbuBapa,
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

"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { useAuth } from "./AuthContext";
import { db } from "@/lib/firebase";
import { collection, query, where, onSnapshot, orderBy, limit, Timestamp } from "firebase/firestore";
import { Kelas, Pelajar, RekodTasmik } from "@/types";

interface GuruStats {
    totalKelas: number;
    totalPelajar: number;
    tasmikHariIni: number;
    kehadiranHariIni: number;
}

interface GuruDataContextType {
    senaraiKelas: Kelas[];
    senaraiPelajar: Pelajar[];
    rekodTerkini: RekodTasmik[];
    rekodSejarah: RekodTasmik[];
    statistik: GuruStats;
    isDataReady: boolean;
    loading: boolean;
    syncing: boolean;
}

const GuruDataContext = createContext<GuruDataContextType | undefined>(undefined);

export const GuruDataProvider = ({ children }: { children: React.ReactNode }) => {
    const { user, userRole } = useAuth();
    const [senaraiKelas, setSenaraiKelas] = useState<Kelas[]>([]);
    const [senaraiPelajar, setSenaraiPelajar] = useState<Pelajar[]>([]);
    const [rekodTerkini, setRekodTerkini] = useState<RekodTasmik[]>([]);
    const [rekodSejarah, setRekodSejarah] = useState<RekodTasmik[]>([]);
    const [statistik, setStatistik] = useState<GuruStats>({
        totalKelas: 0,
        totalPelajar: 0,
        tasmikHariIni: 0,
        kehadiranHariIni: 0,
    });
    const [isDataReady, setIsDataReady] = useState(false);
    const [syncing, setSyncing] = useState(true);

    // 1. Fetch Kelas & Direct Guru Data (Tasmik Records have guruId)
    useEffect(() => {
        if (!user || userRole !== "guru") {
            setIsDataReady(false);
            setSyncing(false);
            return;
        }

        console.log("GuruDataProvider: Starting real-time sync for Guru...");
        setSyncing(true);

        const todayTimestamp = Timestamp.fromDate(new Date(new Date().setHours(0, 0, 0, 0)));

        // Listen to Kelas
        const qKelas = query(collection(db, "kelas"), where("guruId", "==", user.uid), orderBy("nama", "asc"));
        const unsubKelas = onSnapshot(qKelas, (snapshot) => {
            const kelasData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Kelas));
            setSenaraiKelas(kelasData);
            setStatistik(prev => ({ ...prev, totalKelas: kelasData.length }));
        });

        // Listen to Today's Tasmik (RekodTasmik HAS guruId)
        const qTasmikToday = query(
            collection(db, "rekod_tasmik"),
            where("guruId", "==", user.uid),
            where("tarikh", ">=", todayTimestamp)
        );
        const unsubTasmikToday = onSnapshot(qTasmikToday, (snapshot) => {
            setStatistik(prev => ({ ...prev, tasmikHariIni: snapshot.size }));
        });

        // Listen to Recent Records (RekodTasmik HAS guruId)
        const qRecent = query(
            collection(db, "rekod_tasmik"),
            where("guruId", "==", user.uid),
            orderBy("tarikh", "desc"),
            limit(5)
        );
        const unsubRecent = onSnapshot(qRecent, (snapshot) => {
            const rData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as RekodTasmik));
            setRekodTerkini(rData);
        });

        // Listen to History Records (Last 500 for Analytics)
        const qHistory = query(
            collection(db, "rekod_tasmik"),
            where("guruId", "==", user.uid),
            orderBy("tarikh", "desc"),
            limit(500)
        );
        const unsubHistory = onSnapshot(qHistory, (snapshot) => {
            const hData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as RekodTasmik));
            setRekodSejarah(hData);
        });

        return () => {
            unsubKelas();
            unsubTasmikToday();
            unsubRecent();
            unsubHistory();
        };
    }, [user, userRole]);

    // 2. Fetch Dependent Data (Pelajar & Kehadiran rely on Kelas IDs)
    useEffect(() => {
        if (senaraiKelas.length === 0) {
            setSenaraiPelajar([]);
            setStatistik(prev => ({ ...prev, totalPelajar: 0, kehadiranHariIni: 0 }));
            // Only set ready if we are sure there are no classes, hence no students to wait for
            if (user && userRole === "guru") setIsDataReady(true);
            return;
        }

        // Firebase 'in' query limit is 10. We take top 10 classes for now.
        const classIds = senaraiKelas.map(k => k.id).slice(0, 10);
        const todayStr = new Date().toISOString().split("T")[0];

        // Listen to Pelajar via Class IDs
        const qPelajar = query(collection(db, "pelajar"), where("kelasId", "in", classIds));
        const unsubPelajar = onSnapshot(qPelajar, (snapshot) => {
            const pData = snapshot.docs
                .map(doc => ({ id: doc.id, ...doc.data() } as Pelajar))
                .filter(p => p.nama && p.nama.trim() !== ""); // Filter out empty names
            setSenaraiPelajar(pData);
            setStatistik(prev => ({ ...prev, totalPelajar: pData.length }));
            setIsDataReady(true);
            setSyncing(false);
        });

        // Listen to Today's Attendance via Class IDs (Kehadiran usually lacks guruId)
        const qKehadiran = query(
            collection(db, "kehadiran"),
            where("kelasId", "in", classIds),
            where("tarikh", "==", todayStr)
        );
        const unsubKehadiran = onSnapshot(qKehadiran, (snapshot) => {
            // Filter locally for 'status == hadir' to avoid composite index requirement issues with 'in' query
            // Use Set to ensure unique pelajarId count (handle potential duplicates)
            const presentStudentIds = new Set<string>();
            snapshot.docs.forEach(doc => {
                const data = doc.data();
                if (data.status === "hadir" && data.pelajarId) {
                    presentStudentIds.add(data.pelajarId);
                }
            });
            setStatistik(prev => ({ ...prev, kehadiranHariIni: presentStudentIds.size }));
        });

        return () => {
            unsubPelajar();
            unsubKehadiran();
        };
    }, [senaraiKelas, user, userRole]);

    return (
        <GuruDataContext.Provider value={{
            senaraiKelas,
            senaraiPelajar,
            rekodTerkini,
            rekodSejarah,
            statistik,
            isDataReady,
            loading: !isDataReady,
            syncing
        }}>
            {children}
        </GuruDataContext.Provider>
    );
};

export const useGuruData = () => {
    const context = useContext(GuruDataContext);
    if (context === undefined) {
        throw new Error("useGuruData must be used within a GuruDataProvider");
    }
    return context;
};

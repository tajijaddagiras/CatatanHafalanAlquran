"use client";

import { useState, useMemo, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useGuruData } from "@/contexts/GuruDataContext";
import { Card, Button, Badge, SearchableSelect } from "@/components/ui";
import { db } from "@/lib/firebase";
import { collection, addDoc, serverTimestamp, query, where, getDocs, doc, updateDoc } from "firebase/firestore";
import { cn } from "@/lib/utils";

export default function KehadiranPage() {
    const { user } = useAuth();
    const { senaraiKelas, senaraiPelajar, isDataReady, syncing } = useGuruData();

    const [selectedKelas, setSelectedKelas] = useState("");
    const [kehadiran, setKehadiran] = useState<Record<string, "hadir" | "tidak_hadir">>({});
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isSubmitted, setIsSubmitted] = useState(false);

    // Auto-select class logic
    useEffect(() => {
        if (!isDataReady || selectedKelas) return;

        const savedKelasId = localStorage.getItem("kehadiran_last_kelas_id");

        if (savedKelasId && senaraiKelas.some(k => k.id === savedKelasId)) {
            setSelectedKelas(savedKelasId);
        } else if (senaraiKelas.length > 0) {
            setSelectedKelas(senaraiKelas[0].id);
        }
    }, [isDataReady, senaraiKelas, selectedKelas]);

    const filteredPelajar = useMemo(() => {
        if (!selectedKelas) return [];
        return senaraiPelajar.filter(p => p.kelasId === selectedKelas);
    }, [selectedKelas, senaraiPelajar]);

    // Auto-mark all as Present when students are loaded
    useEffect(() => {
        if (filteredPelajar.length > 0 && Object.keys(kehadiran).length === 0) {
            const newKehadiran: Record<string, "hadir" | "tidak_hadir"> = {};
            filteredPelajar.forEach(p => {
                newKehadiran[p.id] = "hadir";
            });
            setKehadiran(newKehadiran);
        }
    }, [filteredPelajar, kehadiran]);

    const kelasOptions = senaraiKelas.map(k => ({ value: k.id, label: k.nama }));

    // Mark all as present
    const markAllPresent = () => {
        const newKehadiran: Record<string, "hadir" | "tidak_hadir"> = {};
        filteredPelajar.forEach(p => {
            newKehadiran[p.id] = "hadir";
        });
        setKehadiran(newKehadiran);
    };

    // Mark all as absent
    const markAllAbsent = () => {
        const newKehadiran: Record<string, "hadir" | "tidak_hadir"> = {};
        filteredPelajar.forEach(p => {
            newKehadiran[p.id] = "tidak_hadir";
        });
        setKehadiran(newKehadiran);
    };

    // Toggle individual student
    const toggleKehadiran = (pelajarId: string) => {
        setKehadiran(prev => ({
            ...prev,
            [pelajarId]: prev[pelajarId] === "hadir" ? "tidak_hadir" : "hadir"
        }));
    };

    const handleKelasChange = (val: string) => {
        setSelectedKelas(val);
        setKehadiran({});
        localStorage.setItem("kehadiran_last_kelas_id", val);
    };

    const handleSubmit = async () => {
        if (!user || !selectedKelas || Object.keys(kehadiran).length === 0) return;

        setIsSubmitting(true);
        const todayStr = new Date().toISOString().split("T")[0];
        const kelas = senaraiKelas.find(k => k.id === selectedKelas);

        try {
            // 1. Fetch existing attendance for this class & date
            const qExisting = query(
                collection(db, "kehadiran"),
                where("kelasId", "==", selectedKelas),
                where("tarikh", "==", todayStr)
            );
            const existingSnap = await getDocs(qExisting);

            // Map existing records by pelajarId for quick lookup
            const existingRecords: Record<string, string> = {}; // pelajarId -> docId
            existingSnap.docs.forEach(doc => {
                const data = doc.data();
                if (data.pelajarId) existingRecords[data.pelajarId] = doc.id;
            });

            // 2. Process each student in the current `kehadiran` state
            const promises = Object.entries(kehadiran).map(async ([pelajarId, status]) => {
                const docId = existingRecords[pelajarId];

                if (docId) {
                    // Update existing record
                    const docRef = doc(db, "kehadiran", docId);
                    return updateDoc(docRef, {
                        status,
                        tarikhMasa: serverTimestamp() // Update timestamp
                    });
                } else {
                    // Create new record
                    const pelajar = filteredPelajar.find(p => p.id === pelajarId);
                    return addDoc(collection(db, "kehadiran"), {
                        pelajarId,
                        pelajarNama: pelajar?.nama || "",
                        kelasId: selectedKelas,
                        kelasNama: kelas?.nama || "",
                        guruId: user.uid,
                        status,
                        tarikh: todayStr,
                        tarikhMasa: serverTimestamp(),
                    });
                }
            });

            await Promise.all(promises);

            setIsSubmitted(true);
        } catch (error) {
            console.error("Error submitting kehadiran:", error);
        } finally {
            setIsSubmitting(false);
        }
    };

    const hadirCount = Object.values(kehadiran).filter(s => s === "hadir").length;
    const tidakHadirCount = Object.values(kehadiran).filter(s => s === "tidak_hadir").length;

    if (!isDataReady) {
        return (
            <div className="min-h-screen bg-[#f8fafc] dark:bg-[#0f172a] p-8">
                <div className="max-w-3xl mx-auto space-y-6">
                    <div className="h-10 bg-slate-200 dark:bg-slate-800 rounded-xl w-1/3 animate-pulse"></div>
                    <div className="h-[500px] bg-slate-200 dark:bg-slate-800 rounded-2xl animate-pulse"></div>
                </div>
            </div>
        );
    }

    if (isSubmitted) {
        return (
            <div className="min-h-screen bg-[#f8fafc] dark:bg-[#0f172a] flex items-center justify-center p-8">
                <div className="text-center space-y-6">
                    <div className="w-20 h-20 bg-emerald-100 dark:bg-emerald-900/30 rounded-full flex items-center justify-center mx-auto">
                        <span className="material-icons-round text-4xl text-emerald-600">check_circle</span>
                    </div>
                    <div>
                        <h2 className="text-2xl font-bold text-slate-800 dark:text-white mb-2">Kehadiran Direkodkan</h2>
                        <p className="text-slate-500 dark:text-slate-400">Rekod kehadiran telah berjaya disimpan.</p>
                    </div>
                    <div className="flex gap-3 justify-center">
                        <button
                            onClick={() => {
                                setIsSubmitted(false);
                                setKehadiran({});
                                setSelectedKelas("");
                            }}
                            className="px-6 py-3 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold rounded-xl hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                        >
                            Rekod Lagi
                        </button>
                        <button
                            onClick={() => window.history.back()}
                            className="px-6 py-3 bg-emerald-600 text-white font-bold rounded-xl hover:bg-emerald-700 shadow-lg shadow-emerald-500/20 transition-colors"
                        >
                            Kembali
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-[#f8fafc] dark:bg-[#0f172a] transition-colors duration-200">
            {/* Syncing Indicator */}
            {syncing && (
                <div className="fixed top-20 right-8 z-50 flex items-center gap-3 bg-white/90 dark:bg-slate-800/90 backdrop-blur-sm px-4 py-2 rounded-xl shadow-lg border border-slate-100 dark:border-slate-700">
                    <div className="w-4 h-4 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin"></div>
                    <span className="text-xs font-bold text-slate-600 dark:text-slate-300">Mengemas kini...</span>
                </div>
            )}

            {/* Header */}
            <div className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 transition-colors duration-200 px-4 py-4 md:px-8 md:py-6">
                <div className="max-w-7xl mx-auto">
                    <h1 className="text-xl font-bold text-slate-800 dark:text-white tracking-tight">Rekod Kehadiran</h1>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {new Date().toLocaleDateString("ms-MY", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
                    </p>
                </div>
            </div>

            <div className="p-4 md:p-8 max-w-7xl mx-auto pb-24">
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 md:gap-8">
                    {/* Left Column: Data & List */}
                    <div className="lg:col-span-2 space-y-8">
                        {/* Section 1: Session Info */}
                        <div>
                            <div className="flex items-center gap-3 mb-4">
                                <div className="w-10 h-10 bg-indigo-100 dark:bg-indigo-900/30 text-indigo-600 rounded-xl flex items-center justify-center">
                                    <span className="material-icons-round">class</span>
                                </div>
                                <h2 className="text-lg font-bold text-slate-800 dark:text-white">Maklumat Sesi</h2>
                            </div>
                            <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm p-6 md:p-8">
                                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Pilih Kelas</label>
                                <SearchableSelect
                                    options={kelasOptions}
                                    value={selectedKelas}
                                    onChange={handleKelasChange}
                                    placeholder="Cari Kelas..."
                                />
                            </section>
                        </div>

                        {/* Section 2: Student List */}
                        {selectedKelas && (
                            <div>
                                <div className="flex items-center gap-3 mb-4">
                                    <div className="w-10 h-10 bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 rounded-xl flex items-center justify-center">
                                        <span className="material-icons-round">groups</span>
                                    </div>
                                    <h2 className="text-lg font-bold text-slate-800 dark:text-white">Senarai Pelajar</h2>
                                </div>
                                <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
                                    {filteredPelajar.length === 0 ? (
                                        <div className="p-12 text-center">
                                            <div className="w-16 h-16 bg-slate-100 dark:bg-slate-800 rounded-full flex items-center justify-center mx-auto mb-4">
                                                <span className="material-icons-round text-3xl text-slate-400">person_off</span>
                                            </div>
                                            <p className="text-slate-500 dark:text-slate-400">Tiada pelajar dalam kelas ini</p>
                                        </div>
                                    ) : (
                                        <div className="divide-y divide-slate-100 dark:divide-slate-800">
                                            {filteredPelajar.map((pelajar, idx) => (
                                                <div
                                                    key={pelajar.id}
                                                    onClick={() => toggleKehadiran(pelajar.id)}
                                                    className={cn(
                                                        "p-4 flex items-center justify-between cursor-pointer transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/50",
                                                        kehadiran[pelajar.id] === "hadir" && "bg-emerald-50/50 dark:bg-emerald-900/10",
                                                        kehadiran[pelajar.id] === "tidak_hadir" && "bg-red-50/50 dark:bg-red-900/10"
                                                    )}
                                                >
                                                    <div className="flex items-center gap-4">
                                                        <div className="w-10 h-10 bg-slate-100 dark:bg-slate-800 rounded-full flex items-center justify-center text-sm font-bold text-slate-500">
                                                            {idx + 1}
                                                        </div>
                                                        <div>
                                                            <p className="font-bold text-slate-800 dark:text-white text-sm">{pelajar.nama}</p>
                                                            <p className="text-xs text-slate-500">Juzuk {pelajar.juzukSelesai || 0}</p>
                                                        </div>
                                                    </div>
                                                    <div className={cn(
                                                        "w-10 h-10 rounded-xl flex items-center justify-center transition-all",
                                                        kehadiran[pelajar.id] === "hadir" && "bg-emerald-500 text-white shadow-lg shadow-emerald-500/20",
                                                        kehadiran[pelajar.id] === "tidak_hadir" && "bg-red-500 text-white shadow-lg shadow-red-500/20",
                                                        !kehadiran[pelajar.id] && "bg-slate-100 dark:bg-slate-800 text-slate-300 dark:text-slate-600"
                                                    )}>
                                                        <span className="material-icons-round">
                                                            {kehadiran[pelajar.id] === "hadir" ? "check" :
                                                                kehadiran[pelajar.id] === "tidak_hadir" ? "close" : "remove"}
                                                        </span>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </section>
                            </div>
                        )}
                    </div>

                    {/* Right Column: Actions (Sticky) */}
                    <div className="lg:col-span-1">
                        <div className="sticky top-28 space-y-6">
                            {selectedKelas ? (
                                <div>
                                    <div className="flex items-center gap-3 mb-4">
                                        <div className="w-10 h-10 bg-blue-100 dark:bg-blue-900/30 text-blue-600 rounded-xl flex items-center justify-center">
                                            <span className="material-icons-round">flash_on</span>
                                        </div>
                                        <h2 className="text-lg font-bold text-slate-800 dark:text-white">Tindakan</h2>
                                    </div>
                                    <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm p-6 space-y-6">
                                        {/* Date Display */}
                                        <div className="p-4 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-100 dark:border-slate-800 text-center">
                                            <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Tarikh Hari Ini</p>
                                            <p className="text-sm font-bold text-slate-800 dark:text-white">
                                                {new Date().toLocaleDateString("ms-MY", { weekday: "long", day: "numeric", month: "short", year: "numeric" })}
                                            </p>
                                        </div>

                                        {/* Status Counts */}
                                        <div className="grid grid-cols-2 gap-4">
                                            <div className="p-4 bg-emerald-50 dark:bg-emerald-900/10 rounded-xl border border-emerald-100 dark:border-emerald-900/20 text-center">
                                                <p className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">{hadirCount}</p>
                                                <p className="text-[10px] font-bold text-emerald-600/60 uppercase">Hadir</p>
                                            </div>
                                            <div className="p-4 bg-red-50 dark:bg-red-900/10 rounded-xl border border-red-100 dark:border-red-900/20 text-center">
                                                <p className="text-2xl font-bold text-red-600 dark:text-red-400">{tidakHadirCount}</p>
                                                <p className="text-[10px] font-bold text-red-600/60 uppercase">Tidak Hadir</p>
                                            </div>
                                        </div>

                                        {/* Quick Actions */}
                                        <div className="space-y-3 pt-2">
                                            <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Tanda Pantas</p>
                                            <div className="grid grid-cols-2 gap-3">
                                                <button
                                                    onClick={markAllPresent}
                                                    className="py-3 px-2 bg-white dark:bg-slate-800 border-2 border-emerald-100 dark:border-emerald-900/30 hover:border-emerald-500 dark:hover:border-emerald-500 text-emerald-600 dark:text-emerald-400 font-bold rounded-xl text-xs transition-all flex flex-col items-center gap-1"
                                                >
                                                    <span className="material-icons-round text-lg">check_circle</span>
                                                    Semua Hadir
                                                </button>
                                                <button
                                                    onClick={markAllAbsent}
                                                    className="py-3 px-2 bg-white dark:bg-slate-800 border-2 border-red-100 dark:border-red-900/30 hover:border-red-500 dark:hover:border-red-500 text-red-600 dark:text-red-400 font-bold rounded-xl text-xs transition-all flex flex-col items-center gap-1"
                                                >
                                                    <span className="material-icons-round text-lg">cancel</span>
                                                    Semua T.Hadir
                                                </button>
                                            </div>
                                        </div>

                                        <div className="pt-2">
                                            <button
                                                onClick={handleSubmit}
                                                disabled={Object.keys(kehadiran).length === 0 || isSubmitting}
                                                className="w-full py-4 bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 dark:disabled:bg-slate-700 text-white font-bold rounded-xl shadow-lg shadow-emerald-500/20 disabled:shadow-none transition-all flex items-center justify-center gap-2"
                                            >
                                                {isSubmitting ? (
                                                    <>
                                                        <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                                                        Menyimpan...
                                                    </>
                                                ) : (
                                                    <>
                                                        <span className="material-icons-round">save</span>
                                                        Simpan Rekod
                                                    </>
                                                )}
                                            </button>
                                        </div>
                                    </section>
                                </div>
                            ) : (
                                <div className="hidden lg:block p-8 rounded-2xl border-2 border-dashed border-slate-200 dark:border-slate-800 text-center">
                                    <span className="material-icons-round text-4xl text-slate-300 mb-2">touch_app</span>
                                    <p className="text-sm text-slate-400">Pilih kelas di sebelah kiri untuk mula merekod kehadiran.</p>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>

            {/* Mobile Fixed Bottom Bar (Only visible on small screens) */}
            {selectedKelas && filteredPelajar.length > 0 && (
                <div className="lg:hidden fixed bottom-0 left-0 right-0 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 p-4 z-20 shadow-[0_-4px_6px_-1px_rgba(0,0,0,0.1)]">
                    <div className="flex items-center justify-between gap-4">
                        <div className="flex flex-col">
                            <span className="text-[10px] font-bold text-slate-400 uppercase">Ringkasan</span>
                            <div className="flex items-center gap-3">
                                <span className="text-sm font-bold text-emerald-600">{hadirCount} <span className="text-xs font-normal text-slate-400">Hadir</span></span>
                                <span className="text-sm font-bold text-red-600">{tidakHadirCount} <span className="text-xs font-normal text-slate-400">TH</span></span>
                            </div>
                        </div>
                        <button
                            onClick={handleSubmit}
                            disabled={Object.keys(kehadiran).length === 0 || isSubmitting}
                            className="flex-1 max-w-[200px] py-3 bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 dark:disabled:bg-slate-700 text-white font-bold rounded-xl shadow-lg shadow-emerald-500/20 disabled:shadow-none transition-all flex items-center justify-center gap-2"
                        >
                            {isSubmitting ? (
                                <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                            ) : (
                                <>
                                    <span className="material-icons-round">save</span>
                                    Simpan
                                </>
                            )}
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}

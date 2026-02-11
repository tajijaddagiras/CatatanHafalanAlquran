"use client";

import { useState, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { useAdminData } from "@/contexts/AdminDataContext";
import { useSidebar } from "@/contexts/SidebarContext";
import { Card, Button, Input, Select, SearchableSelect, GradeBadge } from "@/components/ui";
import { SURAH_LIST, JUZUK_LIST, GRED_OPTIONS } from "@/lib/constants";
import { db } from "@/lib/firebase";
import { collection, addDoc, serverTimestamp, doc, updateDoc, getDoc, query, where, orderBy, getDocs, deleteDoc, onSnapshot, QuerySnapshot, DocumentData } from "firebase/firestore";
import Link from "next/link";

export default function AdminTasmikFormPage() {
    const { user, userProfile } = useAuth();
    const { senaraiKelas, senaraiPelajar, isDataReady, syncing, tetapan } = useAdminData();
    const { toggleSidebar } = useSidebar();
    const router = useRouter();

    const [view, setView] = useState<"list" | "form" | "history">("list");
    const [searchQuery, setSearchQuery] = useState("");
    const [selectedKelasFilter, setSelectedKelasFilter] = useState("all");

    const [selectedKelas, setSelectedKelas] = useState("");
    const [selectedPelajar, setSelectedPelajar] = useState("");

    // Al-Quran State
    const [surah, setSurah] = useState("1");
    const [ayat, setAyat] = useState("");
    const [halaman, setHalaman] = useState("");
    const [juzuk, setJuzuk] = useState("1");

    // Iqra State & Type Toggle
    const [jenisBacaan, setJenisBacaan] = useState<"al-quran" | "iqra">("al-quran");
    const [iqraJilid, setIqraJilid] = useState("1");
    const [iqraHalaman, setIqraHalaman] = useState("");

    const [gred, setGred] = useState("");
    const [nota, setNota] = useState("");
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [selectedPelajarData, setSelectedPelajarData] = useState<any>(null);
    const [historyRecords, setHistoryRecords] = useState<any[]>([]);
    const [isLoadingHistory, setIsLoadingHistory] = useState(false);
    const [studentsWithRecords, setStudentsWithRecords] = useState<any[]>([]);
    const [isTableLoading, setIsTableLoading] = useState(true);
    const [isKhatam, setIsKhatam] = useState(false);

    // Determine Grading Format
    const formatGred = tetapan?.formatGred || 'mumtaz';

    // Dynamic Grade Options
    const gradeOptions = useMemo(() => {
        if (formatGred === 'ike') {
            return [
                { value: 'A', label: 'Inovatif', sublabel: 'Cemerlang', color: 'grade-a' },
                { value: 'B', label: 'Kreatif', sublabel: 'Baik', color: 'grade-b' },
                { value: 'C', label: 'Efektif', sublabel: 'Memuaskan', color: 'grade-c' },
            ];
        }
        return [
            { value: 'A', label: 'Mumtaz', sublabel: 'Lancar', color: 'grade-a' },
            { value: 'B', label: 'Jayyid Jiddan', sublabel: 'Sederhana', color: 'grade-b' },
            { value: 'C', label: 'Jayyid', sublabel: 'Lemah', color: 'grade-c' },
        ];
    }, [formatGred]);

    // Listen specifically to rekod_tasmik to build the table list
    useEffect(() => {
        if (!userProfile?.institutionId) {
            setStudentsWithRecords([]);
            setIsTableLoading(false);
            return;
        }

        // Reset state before fetching new data to prevent flickering from previous session
        setStudentsWithRecords([]);
        setIsTableLoading(true);

        const q = query(
            collection(db, "rekod_tasmik"),
            where("institutionId", "==", userProfile.institutionId),
            orderBy("tarikh", "desc")
        );
        const unsub = onSnapshot(q, (snapshot: QuerySnapshot<DocumentData>) => {
            const uniqueStudentsMap = new Map();

            snapshot.docs.forEach((docSnap) => {
                const data = docSnap.data();
                if (!uniqueStudentsMap.has(data.pelajarId)) {
                    // Ambil data pelajar asli untuk memastikan nama/kelas terbaru
                    const originalStudent = senaraiPelajar.find(p => p.id === data.pelajarId);

                    uniqueStudentsMap.set(data.pelajarId, {
                        id: data.pelajarId,
                        nama: originalStudent?.nama || data.pelajarNama,
                        kelasId: originalStudent?.kelasId || data.kelasId,
                        kelasNama: originalStudent?.kelas || data.kelasNama,
                        lastSurah: data.surah || data.surahNama,
                        lastAyat: data.ayat,
                        lastGred: data.gred,
                        tahapSemasa: data.jenisBacaan === "iqra" ? "Iqra'" : "Al-Quran",
                        fullPelajarData: originalStudent // Simpan data asli untuk aksi edit/riwayat
                    });
                }
            });

            setStudentsWithRecords(Array.from(uniqueStudentsMap.values()));
            setIsTableLoading(false);
        }, (error: Error) => {
            console.error("Error syncing records:", error);
            setIsTableLoading(false);
        });

        return () => unsub();
    }, [senaraiPelajar, userProfile?.institutionId]);

    // Filter students for the list view
    const studentsForList = useMemo(() => {
        // Gunakan daftar dari rekod tasmik, bukan dari biodata pelajar langsung
        let list = [...studentsWithRecords];

        if (selectedKelasFilter !== "all") {
            list = list.filter(p => p.kelasId === selectedKelasFilter);
        }
        if (searchQuery) {
            const query = searchQuery.toLowerCase();
            list = list.filter(p =>
                p.nama.toLowerCase().includes(query) ||
                p.noKadPengenalan?.includes(query)
            );
        }
        return list.sort((a, b) => a.nama.localeCompare(b.nama));
    }, [studentsWithRecords, searchQuery, selectedKelasFilter]);

    // Filter students by selected class (for the form)
    const filteredPelajar = useMemo(() => {
        if (!selectedKelas) return [];
        return senaraiPelajar.filter(p => p.kelasId === selectedKelas);
    }, [selectedKelas, senaraiPelajar]);

    // Prepare options for SearchableSelect
    const kelasOptions = senaraiKelas.map(k => ({ value: k.id, label: k.nama }));
    const classFilterOptions = [{ value: "all", label: "Semua Kelas" }, ...kelasOptions];
    const pelajarOptions = filteredPelajar.map(p => ({ value: p.id, label: p.nama }));
    const surahOptions = SURAH_LIST.map(s => ({ value: String(s.nombor), label: `${s.nombor}. ${s.namaRumi}` }));
    const juzukOptions = JUZUK_LIST.map(j => ({ value: String(j), label: `Juzuk ${j}` }));
    const iqraOptions = [1, 2, 3, 4, 5, 6].map(i => ({ value: String(i), label: `Iqra' ${i}` }));

    const handleTasmikAction = (pelajar: any) => {
        setSelectedPelajar(pelajar.id);
        setSelectedKelas(pelajar.kelasId || "");
        setSelectedPelajarData(pelajar);

        // Pre-fill based on student's current progress if available
        if (pelajar.tahapSemasa?.includes("Iqra")) {
            setJenisBacaan("iqra");
            const jilid = pelajar.tahapSemasa.split(" ")[1];
            if (jilid) setIqraJilid(jilid);
        } else {
            setJenisBacaan("al-quran");
            if (pelajar.lastJuzuk) setJuzuk(String(pelajar.lastJuzuk));
            const surahMatch = SURAH_LIST.find(s => s.namaRumi === pelajar.lastSurah);
            if (surahMatch) setSurah(String(surahMatch.nombor));
        }

        setView("form");
    };

    const handleHistoryAction = async (pelajar: any) => {
        setSelectedPelajar(pelajar.id);
        setSelectedPelajarData(pelajar);
        setView("history");
        setIsLoadingHistory(true);
        setHistoryRecords([]);

        try {
            const q = query(
                collection(db, "rekod_tasmik"),
                where("pelajarId", "==", pelajar.id),
                orderBy("tarikh", "desc")
            );
            const querySnapshot = await getDocs(q);
            const docs = querySnapshot.docs.map(doc => ({
                id: doc.id,
                ...doc.data()
            }));
            setHistoryRecords(docs);
        } catch (error) {
            console.error("Error fetching history:", error);
        } finally {
            setIsLoadingHistory(false);
        }
    };

    const handleResetTasmik = async (id: string, nama: string) => {
        if (!window.confirm(`Adakah anda pasti ingin menghapus SEMUA rekod tasmik pelajar "${nama}"? Data biodata pelajar tidak akan dipadam, tetapi kemajuan akan diset semula.`)) {
            return;
        }

        try {
            // 1. Cari dan hapus semua rekod tasmik pelajar ini
            const qTasmik = query(collection(db, "rekod_tasmik"), where("pelajarId", "==", id));
            const tasmikSnap = await getDocs(qTasmik);
            const deleteTasmikPromises = tasmikSnap.docs.map(doc => deleteDoc(doc.ref));

            await Promise.all(deleteTasmikPromises);

            // 2. Kemaskini profil pelajar (reset progress)
            const pelajarRef = doc(db, "pelajar", id);
            await updateDoc(pelajarRef, {
                lastSurah: "",
                lastAyat: "",
                lastJuzuk: 0,
                lastGred: "",
                juzukSelesai: 0,
                tahapSemasa: "Iqra' 1"
            });

            alert("Semua rekod tasmik pelajar berjaya dikosongkan.");
        } catch (error) {
            console.error("Error resetting tasmik:", error);
            alert("Gagal meroset data tasmik.");
        }
    };


    const handleSubmit = async () => {
        // Validation based on type
        if (!user || !userProfile?.institutionId || !selectedPelajar || !gred) return;
        if (jenisBacaan === 'al-quran' && !isKhatam && !ayat) return;
        if (jenisBacaan === 'iqra' && !iqraHalaman) return;

        setIsSubmitting(true);
        try {
            const instId = userProfile.institutionId;
            const pelajar = senaraiPelajar.find(p => p.id === selectedPelajar);
            const kelas = senaraiKelas.find(k => k.id === selectedKelas);

            let recordData: any = {
                pelajarId: selectedPelajar,
                pelajarNama: pelajar?.nama || "",
                guruId: user.uid,
                guruNama: user.displayName || "Admin",
                kelasId: selectedKelas,
                kelasNama: kelas?.nama || "",
                institutionId: instId,
                gred: gred,
                gredLabel: gradeOptions.find(g => g.value === gred)?.label || "",
                catatanGuru: nota,
                tarikh: serverTimestamp(),
                tarikhMasa: serverTimestamp(),
                disahkanIbuBapa: false,
                submittedByRole: "admin",
                jenisBacaan: jenisBacaan
            };

            // Populate specific fields
            if (jenisBacaan === 'al-quran') {
                if (isKhatam) {
                    recordData = {
                        ...recordData,
                        surahNombor: 114,
                        surahNama: "KHATAM AL-QURAN",
                        surah: "KHATAM AL-QURAN",
                        ayat: "Selesai",
                        halaman: 0,
                        juzuk: 30,
                        isKhatam: true,
                    };
                } else {
                    const surahData = SURAH_LIST.find(s => s.nombor === parseInt(surah));
                    recordData = {
                        ...recordData,
                        surahNombor: parseInt(surah),
                        surahNama: surahData?.namaRumi || "",
                        surah: surahData?.namaRumi || "",
                        ayat: ayat,
                        halaman: parseInt(halaman) || 0,
                        juzuk: parseInt(juzuk),
                        isKhatam: false,
                    };
                }
            } else {
                recordData = {
                    ...recordData,
                    surahNombor: 0, // 0 indicates Iqra
                    surahNama: `Iqra' ${iqraJilid}`,
                    surah: `Iqra' ${iqraJilid}`,
                    ayat: `Halaman ${iqraHalaman}`,
                    juzuk: 0,
                    iqraJilid: parseInt(iqraJilid),
                    iqraHalaman: parseInt(iqraHalaman)
                };
            }

            await addDoc(collection(db, "rekod_tasmik"), recordData);

            // Update student's progress
            const pelajarRef = doc(db, "pelajar", selectedPelajar);
            const pelajarDoc = await getDoc(pelajarRef);

            if (pelajarDoc.exists()) {
                const dataToUpdate: any = {};

                if (jenisBacaan === 'al-quran') {
                    if (isKhatam) {
                        dataToUpdate.juzukSelesai = 30;
                        dataToUpdate.juzukSemasa = 30;
                        dataToUpdate.progresKhatam = 100;
                        dataToUpdate.tahapSemasa = "Al-Quran";
                        dataToUpdate.lastJuzuk = 30;
                        dataToUpdate.lastSurah = "KHATAM AL-QURAN";
                        dataToUpdate.lastAyat = "Selesai";
                        dataToUpdate.isKhatam = true;
                    } else {
                        const currentJuzuk = parseInt(juzuk);
                        const existingJuzuk = pelajarDoc.data().juzukSelesai || 0;

                        // Update progress if current juzuk is further than before
                        if (currentJuzuk > existingJuzuk) {
                            dataToUpdate.juzukSelesai = currentJuzuk;
                            dataToUpdate.juzukSemasa = currentJuzuk;
                            dataToUpdate.progresKhatam = Math.round((currentJuzuk / 30) * 100);
                        }

                        dataToUpdate.tahapSemasa = "Al-Quran";
                        dataToUpdate.lastJuzuk = currentJuzuk;
                        const surahData = SURAH_LIST.find(s => s.nombor === parseInt(surah));
                        dataToUpdate.lastSurah = surahData?.namaRumi || "";
                        dataToUpdate.lastAyat = ayat;
                    }
                } else {
                    // Update Iqra progress
                    const tahapBaru = `Iqra' ${iqraJilid}`;
                    dataToUpdate.tahapSemasa = tahapBaru;
                    dataToUpdate.lastSurah = tahapBaru;
                    dataToUpdate.lastAyat = `Halaman ${iqraHalaman}`;
                    dataToUpdate.lastJuzuk = 0; // Reset juzuk if they are on Iqra
                }

                if (Object.keys(dataToUpdate).length > 0) {
                    await updateDoc(pelajarRef, dataToUpdate);
                }
            }

            // Notify parent
            if (pelajar?.ibuBapaId) {
                const bacaanText = jenisBacaan === 'al-quran'
                    ? `${recordData.surahNama} (${recordData.ayat})`
                    : `${recordData.surahNama} (Halaman ${recordData.iqraHalaman})`;

                await addDoc(collection(db, "notifikasi"), {
                    userId: pelajar.ibuBapaId,
                    institutionId: instId,
                    jenis: "tasmik",
                    tajuk: "Rekod Tasmik Baru (Admin)",
                    mesej: `Admin telah mengemaskini bacaan ${pelajar.nama}: ${bacaanText} dengan gred ${gred}.`,
                    dibaca: false,
                    tarikhMasa: serverTimestamp(),
                    linkTo: "/admin/pelajar",
                });
            }

            alert("Rekod berjaya disimpan!");

            // Reset state dan kembali ke senarai
            setAyat("");
            setHalaman("");
            setIqraHalaman("");
            setNota("");
            setGred("");
            setIsKhatam(false);
            setSelectedPelajar("");
            setSelectedKelas("");
            setSelectedPelajarData(null);
            setView("list");
        } catch (error) {
            console.error("Error submitting tasmik:", error);
            alert("Ralat menyimpan rekod.");
        } finally {
            setIsSubmitting(false);
        }
    };

    if (!isDataReady && syncing) {
        return (
            <div className="flex items-center justify-center min-h-[50vh]">
                <div className="animate-spin w-8 h-8 border-2 border-emerald-500 border-t-transparent rounded-full"></div>
            </div>
        );
    }

    return (
        <div className="min-h-screen">
            {/* Header */}
            <div className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-4 py-3 md:px-8 md:py-4 sticky top-0 z-10">
                <div className="max-w-7xl mx-auto flex items-center justify-between">
                    <div className="flex items-center gap-4">
                        <button
                            onClick={toggleSidebar}
                            className="lg:hidden p-2 -ml-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
                        >
                            <span className="material-icons-round text-2xl">menu</span>
                        </button>
                        <div>
                            <h1 className="text-xl font-bold text-slate-800 dark:text-white tracking-tight">Rekod Tasmik</h1>
                            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Kemaskini bacaan mana-mana pelajar</p>
                        </div>
                    </div>

                    {view === "list" && (
                        <button
                            onClick={() => {
                                setSelectedPelajar("");
                                setSelectedKelas("");
                                setSelectedPelajarData(null);
                                setView("form");
                            }}
                            className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 md:px-5 md:py-2.5 rounded-xl text-xs md:text-sm font-bold transition-all shadow-lg shadow-emerald-500/20 whitespace-nowrap"
                        >
                            Tasmik Baru
                        </button>
                    )}
                </div>
            </div>

            <div className="p-4 md:p-8 max-w-7xl mx-auto pb-24">
                {view === "list" && (
                    <div className="space-y-6">
                        {/* Search and Filter Bar */}
                        <div className="flex flex-col md:flex-row gap-4 bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
                            <div className="relative flex-1">
                                <span className="material-icons-round absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">search</span>
                                <input
                                    type="text"
                                    placeholder="Cari nama pelajar atau IC..."
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    className="w-full pl-10 pr-4 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm outline-none focus:ring-2 focus:ring-emerald-500 transition-all"
                                />
                            </div>
                            <div className="w-full md:w-64">
                                <Select
                                    options={classFilterOptions}
                                    value={selectedKelasFilter}
                                    onChange={(e) => setSelectedKelasFilter(e.target.value)}
                                    className="w-full"
                                />
                            </div>
                        </div>

                        {/* Student Table */}
                        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
                            <div className="overflow-x-auto">
                                <table className="w-full text-left border-collapse">
                                    <thead>
                                        <tr className="bg-slate-50 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-800">
                                            <th className="px-6 py-4 text-[10px] font-bold text-slate-500 uppercase tracking-wider">Pelajar</th>
                                            <th className="px-6 py-4 text-[10px] font-bold text-slate-500 uppercase tracking-wider">Kelas</th>
                                            <th className="px-6 py-4 text-[10px] font-bold text-slate-500 uppercase tracking-wider">Tahap</th>
                                            <th className="px-6 py-4 text-[10px] font-bold text-slate-500 uppercase tracking-wider">Bacaan Terkini</th>
                                            <th className="px-6 py-4 text-[10px] font-bold text-slate-500 uppercase tracking-wider">Gred</th>
                                            <th className="px-6 py-4 text-right text-[10px] font-bold text-slate-500 uppercase tracking-wider">Tindakan</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                        {isTableLoading ? (
                                            <tr>
                                                <td colSpan={6} className="px-6 py-12 text-center">
                                                    <div className="flex flex-col items-center">
                                                        <div className="w-8 h-8 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin mb-3"></div>
                                                        <p className="text-sm text-slate-500 font-medium">Memuatkan rekod tasmik...</p>
                                                    </div>
                                                </td>
                                            </tr>
                                        ) : studentsForList.length > 0 ? (
                                            studentsForList.map((pelajar) => (
                                                <tr key={pelajar.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors group">
                                                    <td className="px-6 py-4">
                                                        <div className="flex items-center gap-3">
                                                            <div className="w-8 h-8 bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 rounded-full flex items-center justify-center font-bold text-xs">
                                                                {pelajar.nama.charAt(0)}
                                                            </div>
                                                            <span className="font-bold text-slate-800 dark:text-white text-sm">{pelajar.nama}</span>
                                                        </div>
                                                    </td>
                                                    <td className="px-6 py-4">
                                                        <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">{pelajar.kelasNama || "Tiada Kelas"}</span>
                                                    </td>
                                                    <td className="px-6 py-4">
                                                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${pelajar.tahapSemasa === "Iqra'"
                                                            ? "bg-blue-100 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400"
                                                            : "bg-emerald-100 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-400"
                                                            }`}>
                                                            {pelajar.tahapSemasa}
                                                        </span>
                                                    </td>
                                                    <td className="px-6 py-4">
                                                        <div className="flex items-center gap-2">
                                                            <span className="material-icons-round text-slate-400 text-sm">menu_book</span>
                                                            <span className="text-sm font-bold text-slate-700 dark:text-slate-200">
                                                                {pelajar.lastSurah || "-"} {pelajar.lastAyat ? `(${pelajar.lastAyat})` : ""}
                                                            </span>
                                                        </div>
                                                    </td>
                                                    <td className="px-6 py-4">
                                                        {pelajar.lastGred && (
                                                            <GradeBadge gred={pelajar.lastGred} size="xs" showLabel={false} />
                                                        )}
                                                    </td>
                                                    <td className="px-6 py-4 text-right">
                                                        <div className="flex items-center justify-end gap-2">
                                                            <button
                                                                onClick={() => handleHistoryAction(pelajar.fullPelajarData || pelajar)}
                                                                className="p-2 text-slate-400 hover:text-emerald-500 hover:bg-emerald-50 dark:hover:bg-emerald-900/20 rounded-lg transition-colors"
                                                                title="Riwayat Tasmik"
                                                            >
                                                                <span className="material-icons-round text-lg">history</span>
                                                            </button>
                                                            <button
                                                                onClick={() => handleTasmikAction(pelajar.fullPelajarData || pelajar)}
                                                                className="p-2 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-900/20 rounded-lg transition-all"
                                                                title="Kemaskini"
                                                            >
                                                                <span className="material-symbols-outlined text-xl">edit_square</span>
                                                            </button>
                                                            <button
                                                                onClick={() => handleResetTasmik(pelajar.id, pelajar.nama)}
                                                                className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-all"
                                                                title="Kosongkan Rekod"
                                                            >
                                                                <span className="material-symbols-outlined text-xl">delete</span>
                                                            </button>
                                                        </div>
                                                    </td>
                                                </tr>
                                            ))
                                        ) : (
                                            <tr>
                                                <td colSpan={6} className="px-6 py-12 text-center text-slate-500">
                                                    <span className="material-icons-round text-4xl text-slate-200 mb-2">find_in_page</span>
                                                    <p className="text-sm text-slate-400">Tiada rekod tasmik ditemui.</p>
                                                </td>
                                            </tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>
                )}

                {view === "form" && (
                    <div className="space-y-6">
                        <div className="flex items-center justify-between mb-2">
                            <button
                                onClick={() => setView("list")}
                                className="flex items-center gap-2 text-slate-500 hover:text-slate-800 dark:hover:text-white transition-colors group"
                            >
                                <span className="material-icons-round transition-transform group-hover:-translate-x-1">arrow_back</span>
                                <span className="text-sm font-bold uppercase tracking-wider">Kembali ke Senarai</span>
                            </button>
                            {selectedPelajarData && (
                                <div className="text-right">
                                    <h2 className="text-sm font-bold text-slate-800 dark:text-white">{selectedPelajarData.nama}</h2>
                                    <p className="text-[10px] text-slate-500 dark:text-slate-400 uppercase font-bold">{selectedPelajarData.kelasNama}</p>
                                </div>
                            )}
                        </div>

                        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 md:gap-8">
                            {/* Left Column: Maklumat Utama */}
                            <div className="lg:col-span-2 space-y-6 md:space-y-8">
                                {/* Card 1: Maklumat Pelajar */}
                                <div>
                                    <div className="flex items-center gap-3 mb-4">
                                        <div className="w-10 h-10 bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 rounded-xl flex items-center justify-center">
                                            <span className="material-icons-round">school</span>
                                        </div>
                                        <h2 className="text-lg font-bold text-slate-800 dark:text-white">Maklumat Pelajar</h2>
                                    </div>
                                    <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm p-6 md:p-8">
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                            <div>
                                                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Pilih Kelas</label>
                                                <SearchableSelect
                                                    options={kelasOptions}
                                                    value={selectedKelas}
                                                    onChange={(val) => {
                                                        setSelectedKelas(val);
                                                        setSelectedPelajar("");
                                                    }}
                                                    placeholder="Cari Kelas..."
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Pilih Pelajar</label>
                                                <SearchableSelect
                                                    options={pelajarOptions}
                                                    value={selectedPelajar}
                                                    onChange={setSelectedPelajar}
                                                    placeholder="Cari Pelajar..."
                                                    disabled={!selectedKelas}
                                                />
                                            </div>
                                        </div>
                                    </section>
                                </div>

                                {/* Card 2: Maklumat Bacaan */}
                                <div>
                                    <div className="flex items-center gap-3 mb-4">
                                        <div className="w-10 h-10 bg-blue-100 dark:bg-blue-900/30 text-blue-600 rounded-xl flex items-center justify-center">
                                            <span className="material-icons-round">menu_book</span>
                                        </div>
                                        <h2 className="text-lg font-bold text-slate-800 dark:text-white">Maklumat Bacaan</h2>
                                    </div>
                                    <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm p-6 md:p-8">
                                        <div className="space-y-6">
                                            {/* Toggle Jenis Bacaan */}
                                            <div className="flex p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
                                                <button
                                                    onClick={() => setJenisBacaan("al-quran")}
                                                    className={`flex-1 py-2 text-sm font-bold rounded-lg transition-all ${jenisBacaan === "al-quran"
                                                        ? "bg-white dark:bg-slate-700 text-emerald-600 shadow-sm"
                                                        : "text-slate-500 hover:text-slate-700 dark:text-slate-400"
                                                        }`}
                                                >
                                                    Al-Quran
                                                </button>
                                                <button
                                                    onClick={() => setJenisBacaan("iqra")}
                                                    className={`flex-1 py-2 text-sm font-bold rounded-lg transition-all ${jenisBacaan === "iqra"
                                                        ? "bg-white dark:bg-slate-700 text-emerald-600 shadow-sm"
                                                        : "text-slate-500 hover:text-slate-700 dark:text-slate-400"
                                                        }`}
                                                >
                                                    Iqra'
                                                </button>
                                            </div>

                                            {jenisBacaan === "al-quran" ? (
                                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                                    <div>
                                                        <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Surah</label>
                                                        <SearchableSelect
                                                            options={surahOptions}
                                                            value={surah}
                                                            onChange={setSurah}
                                                            placeholder="Pilih Surah"
                                                            disabled={isKhatam}
                                                        />
                                                    </div>
                                                    <div>
                                                        <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Ayat Bacaan</label>
                                                        <input
                                                            type="text"
                                                            value={ayat}
                                                            onChange={(e) => setAyat(e.target.value)}
                                                            placeholder="cth: 1-10"
                                                            disabled={isKhatam}
                                                            className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-800 dark:text-white placeholder:text-slate-400 focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition-all disabled:opacity-50 disabled:bg-slate-100 dark:disabled:bg-slate-800/50"
                                                        />
                                                    </div>
                                                    <div>
                                                        <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Jumlah Halaman</label>
                                                        <input
                                                            type="number"
                                                            value={halaman}
                                                            onChange={(e) => setHalaman(e.target.value)}
                                                            placeholder="cth: 1"
                                                            disabled={isKhatam}
                                                            className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-800 dark:text-white placeholder:text-slate-400 focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition-all disabled:opacity-50 disabled:bg-slate-100 dark:disabled:bg-slate-800/50"
                                                        />
                                                    </div>
                                                    <div>
                                                        <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Juzuk Semasa</label>
                                                        <SearchableSelect
                                                            options={juzukOptions}
                                                            value={juzuk}
                                                            onChange={setJuzuk}
                                                            placeholder="Pilih Juzuk"
                                                            disabled={isKhatam}
                                                        />
                                                    </div>
                                                    <div className="md:col-span-2 flex items-center gap-3 p-4 bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-100 dark:border-emerald-800/50 rounded-xl">
                                                        <input
                                                            type="checkbox"
                                                            id="khatam-checkbox"
                                                            checked={isKhatam}
                                                            onChange={(e) => setIsKhatam(e.target.checked)}
                                                            className="w-5 h-5 accent-emerald-600 rounded cursor-pointer"
                                                        />
                                                        <label htmlFor="khatam-checkbox" className="text-sm font-bold text-emerald-800 dark:text-emerald-400 cursor-pointer">
                                                            Murid Ini Sudah Khatam Al-Quran
                                                        </label>
                                                    </div>
                                                </div>
                                            ) : (
                                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                                    <div>
                                                        <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Jilid Iqra'</label>
                                                        <Select
                                                            options={iqraOptions}
                                                            value={iqraJilid}
                                                            onChange={(e) => setIqraJilid(e.target.value)}
                                                            className="w-full"
                                                        />
                                                    </div>
                                                    <div>
                                                        <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Halaman</label>
                                                        <input
                                                            type="number"
                                                            value={iqraHalaman}
                                                            onChange={(e) => setIqraHalaman(e.target.value)}
                                                            placeholder="cth: 5"
                                                            className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-800 dark:text-white placeholder:text-slate-400 focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition-all"
                                                        />
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    </section>
                                </div>
                            </div>

                            {/* Right Column: Penilaian */}
                            <div className="lg:col-span-1 space-y-6 md:space-y-8">
                                <div className="h-full flex flex-col">
                                    <div className="flex items-center gap-3 mb-4">
                                        <div className="w-10 h-10 bg-amber-100 dark:bg-amber-900/30 text-amber-600 rounded-xl flex items-center justify-center">
                                            <span className="material-icons-round">grade</span>
                                        </div>
                                        <h2 className="text-lg font-bold text-slate-800 dark:text-white">Penilaian & Catatan</h2>
                                    </div>
                                    <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm p-6 md:p-8 flex flex-col flex-1">
                                        <div className="space-y-6 flex-1">
                                            <div>
                                                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-3">Gred Bacaan</label>
                                                <div className="grid grid-cols-1 gap-3">
                                                    {gradeOptions.map((g) => (
                                                        <button
                                                            key={g.value}
                                                            onClick={() => setGred(g.value)}
                                                            className={`p-4 rounded-xl border transition-all flex items-center justify-between group ${gred === g.value
                                                                ? g.value === 'A' ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-900/10 ring-1 ring-emerald-500'
                                                                    : g.value === 'B' ? 'border-amber-500 bg-amber-50 dark:bg-amber-900/10 ring-1 ring-amber-500'
                                                                        : 'border-red-500 bg-red-50 dark:bg-red-900/10 ring-1 ring-red-500'
                                                                : 'border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                                                                }`}
                                                        >
                                                            <div className="flex items-center gap-3">
                                                                <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-sm ${g.value === 'A' ? 'bg-emerald-100 text-emerald-600 dark:bg-emerald-900/50 dark:text-emerald-400' :
                                                                    g.value === 'B' ? 'bg-amber-100 text-amber-600 dark:bg-amber-900/50 dark:text-amber-400' :
                                                                        'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                                                                    }`}>
                                                                    {g.value}
                                                                </div>
                                                                <div className="text-left">
                                                                    <div className={`font-bold ${gred === g.value ? 'text-slate-800 dark:text-white' : 'text-slate-600 dark:text-slate-400'}`}>
                                                                        {g.label}
                                                                    </div>
                                                                    <div className="text-[10px] text-slate-400 font-medium uppercase tracking-wider">{g.sublabel}</div>
                                                                </div>
                                                            </div>
                                                            {gred === g.value && (
                                                                <span className="material-icons-round text-emerald-500">check_circle</span>
                                                            )}
                                                        </button>
                                                    ))}
                                                </div>
                                            </div>

                                            <div>
                                                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Nota Guru (Opsional)</label>
                                                <textarea
                                                    value={nota}
                                                    onChange={(e) => setNota(e.target.value)}
                                                    placeholder="Tulis catatan..."
                                                    rows={4}
                                                    className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-800 dark:text-white placeholder:text-slate-400 focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition-all resize-none text-sm"
                                                />
                                            </div>
                                        </div>

                                        <div className="pt-6 mt-6 border-t border-slate-100 dark:border-slate-800">
                                            <button
                                                onClick={handleSubmit}
                                                disabled={
                                                    !selectedPelajar ||
                                                    (jenisBacaan === 'al-quran' && !isKhatam && (!ayat || !halaman)) ||
                                                    (jenisBacaan === 'iqra' && !iqraHalaman) ||
                                                    !gred ||
                                                    isSubmitting
                                                }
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
                            </div>
                        </div>
                    </div>
                )}

                {view === "history" && (
                    <div className="space-y-6">
                        <div className="flex items-center justify-between mb-4">
                            <button
                                onClick={() => setView("list")}
                                className="flex items-center gap-2 text-slate-500 hover:text-slate-800 dark:hover:text-white transition-colors group"
                            >
                                <span className="material-icons-round transition-transform group-hover:-translate-x-1">arrow_back</span>
                                <span className="text-sm font-bold uppercase tracking-wider">Kembali ke Senarai</span>
                            </button>
                            {selectedPelajarData && (
                                <div className="text-right">
                                    <h2 className="text-sm font-bold text-slate-800 dark:text-white">{selectedPelajarData.nama}</h2>
                                    <p className="text-[10px] text-slate-500 dark:text-slate-400 uppercase font-bold">{selectedPelajarData.kelasNama}</p>
                                </div>
                            )}
                        </div>

                        {isLoadingHistory ? (
                            <div className="flex flex-col items-center justify-center py-20">
                                <div className="animate-spin w-8 h-8 border-2 border-emerald-500 border-t-transparent rounded-full mb-4"></div>
                                <p className="text-sm text-slate-500">Memuatkan sejarah tasmik...</p>
                            </div>
                        ) : historyRecords.length > 0 ? (
                            <div className="relative">
                                {/* Timeline Line */}
                                <div className="absolute left-4 md:left-8 top-0 bottom-0 w-0.5 bg-slate-100 dark:bg-slate-800"></div>

                                <div className="space-y-8">
                                    {historyRecords.map((record, index) => {
                                        const tarikh = record.tarikh?.toDate ? record.tarikh.toDate() : new Date();
                                        const dateStr = tarikh.toLocaleDateString('ms-MY', { day: '2-digit', month: 'short', year: 'numeric' });

                                        return (
                                            <div key={record.id} className="relative pl-12 md:pl-20">
                                                {/* Timeline Dot */}
                                                <div className="absolute left-[13px] md:left-[29px] top-0 w-2.5 h-2.5 rounded-full bg-emerald-500 border-4 border-white dark:border-slate-900 box-content z-10"></div>

                                                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm hover:shadow-md transition-shadow">
                                                    <div className="flex flex-col md:flex-row md:items-center justify-between mb-4 gap-2">
                                                        <div className="flex items-center gap-3">
                                                            <div className="bg-slate-50 dark:bg-slate-800 px-3 py-1 rounded-lg border border-slate-100 dark:border-slate-700">
                                                                <span className="text-xs font-bold text-slate-600 dark:text-slate-300">{dateStr}</span>
                                                            </div>
                                                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${record.jenisBacaan === "iqra"
                                                                ? "bg-blue-100 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400"
                                                                : "bg-emerald-100 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-400"
                                                                }`}>
                                                                {record.jenisBacaan === "iqra" ? "Iqra'" : "Al-Quran"}
                                                            </span>
                                                        </div>
                                                        <div className="flex items-center gap-2">
                                                            <GradeBadge gred={record.gred} />
                                                        </div>
                                                    </div>

                                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                                        <div className="flex items-start gap-3">
                                                            <span className="material-icons-round text-slate-400">menu_book</span>
                                                            <div>
                                                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Bacaan</p>
                                                                <p className="font-bold text-slate-700 dark:text-slate-200">
                                                                    {record.surah} {record.ayat ? `(${record.ayat})` : ""}
                                                                </p>
                                                                {record.jenisBacaan !== "iqra" && record.juzuk && (
                                                                    <div className="flex flex-wrap gap-2 mt-1">
                                                                        <span className="text-[10px] font-bold bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400 px-2 py-0.5 rounded">Juzuk {record.juzuk}</span>
                                                                        {record.halaman && <span className="text-[10px] font-bold bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400 px-2 py-0.5 rounded">{record.halaman} Halaman</span>}
                                                                    </div>
                                                                )}
                                                                {record.jenisBacaan === "iqra" && record.iqraHalaman && (
                                                                    <p className="text-[10px] font-bold text-blue-600 dark:text-blue-400 mt-0.5">Halaman {record.iqraHalaman}</p>
                                                                )}
                                                            </div>
                                                        </div>
                                                        {record.catatanGuru && (
                                                            <div className="flex items-start gap-3">
                                                                <span className="material-icons-round text-slate-400">notes</span>
                                                                <div>
                                                                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Catatan Guru</p>
                                                                    <p className="text-sm text-slate-600 dark:text-slate-400 italic">"{record.catatanGuru}"</p>
                                                                </div>
                                                            </div>
                                                        )}
                                                    </div>

                                                    <div className="mt-4 pt-4 border-t border-slate-50 dark:border-slate-800 flex items-center justify-between">
                                                        <div className="flex items-center gap-2">
                                                            <div className="w-6 h-6 bg-slate-100 dark:bg-slate-800 rounded-full flex items-center justify-center">
                                                                <span className="material-icons-round text-[14px] text-slate-400">person</span>
                                                            </div>
                                                            <span className="text-[10px] font-medium text-slate-500">Oleh: {record.guruNama}</span>
                                                        </div>
                                                        {record.disahkanIbuBapa && (
                                                            <div className="flex items-center gap-1 text-emerald-500">
                                                                <span className="material-icons-round text-sm">verified</span>
                                                                <span className="text-[10px] font-bold">Disahkan</span>
                                                            </div>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        ) : (
                            <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm p-12 flex flex-col items-center justify-center text-slate-400 min-h-[300px]">
                                <span className="material-icons-round text-5xl mb-3">history</span>
                                <p className="font-medium text-lg">Tiada sejarah rekod</p>
                                <p className="text-sm mt-1">Pelajar ini belum mempunyai sebarang rekod tasmik.</p>
                                <button
                                    onClick={() => handleTasmikAction(selectedPelajarData)}
                                    className="mt-6 px-6 py-2 bg-emerald-600 text-white rounded-xl font-bold text-sm hover:bg-emerald-700 transition-colors"
                                >
                                    Mula Tasmik Sekarang
                                </button>
                            </div>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
}

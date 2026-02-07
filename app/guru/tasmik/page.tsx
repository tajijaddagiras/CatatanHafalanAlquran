"use client";

import { useState, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { useGuruData } from "@/contexts/GuruDataContext";
import { Card, Button, Input, Select, SearchableSelect, GradeBadge } from "@/components/ui";
import { SURAH_LIST, JUZUK_LIST, GRED_OPTIONS } from "@/lib/constants";
import { db } from "@/lib/firebase";
import { collection, addDoc, serverTimestamp, doc, updateDoc, getDoc } from "firebase/firestore";

export default function TasmikFormPage() {
    const { user } = useAuth();
    const { senaraiKelas, senaraiPelajar, isDataReady, syncing } = useGuruData();
    const router = useRouter();

    const [selectedKelas, setSelectedKelas] = useState("");
    const [selectedPelajar, setSelectedPelajar] = useState("");
    const [surah, setSurah] = useState("1");
    const [ayat, setAyat] = useState("");
    const [juzuk, setJuzuk] = useState("1");
    const [gred, setGred] = useState("A");
    const [nota, setNota] = useState("");
    const [isSubmitting, setIsSubmitting] = useState(false);

    // Auto-select first class
    useEffect(() => {
        if (senaraiKelas.length === 1 && !selectedKelas) {
            setSelectedKelas(senaraiKelas[0].id);
        }
    }, [senaraiKelas, selectedKelas]);

    // Filter students by selected class
    const filteredPelajar = useMemo(() => {
        if (!selectedKelas) return [];
        return senaraiPelajar.filter(p => p.kelasId === selectedKelas);
    }, [selectedKelas, senaraiPelajar]);

    // Prepare options for SearchableSelect
    const kelasOptions = senaraiKelas.map(k => ({ value: k.id, label: k.nama }));
    const pelajarOptions = filteredPelajar.map(p => ({ value: p.id, label: p.nama }));
    const surahOptions = SURAH_LIST.map(s => ({ value: String(s.nombor), label: `${s.nombor}. ${s.namaRumi}` }));
    const juzukOptions = JUZUK_LIST.map(j => ({ value: String(j), label: `Juzuk ${j}` }));
    const gredOptions = GRED_OPTIONS.map(g => ({ value: g.value, label: `${g.value} - ${g.label}` }));

    const handleSubmit = async () => {
        if (!user || !selectedPelajar || !ayat) return;

        setIsSubmitting(true);
        try {
            const pelajar = filteredPelajar.find(p => p.id === selectedPelajar);
            const kelas = senaraiKelas.find(k => k.id === selectedKelas);
            const surahData = SURAH_LIST.find(s => s.nombor === parseInt(surah));

            const newRecord = {
                pelajarId: selectedPelajar,
                pelajarNama: pelajar?.nama || "",
                guruId: user.uid,
                kelasId: selectedKelas,
                kelasNama: kelas?.nama || "",
                surahNombor: parseInt(surah),
                surahNama: surahData?.namaRumi || "",
                surah: surahData?.namaRumi || "",
                ayat: ayat,
                juzuk: parseInt(juzuk),
                gred: gred,
                gredLabel: GRED_OPTIONS.find(g => g.value === gred)?.label || "",
                catatanGuru: nota,
                tarikh: serverTimestamp(),
                tarikhMasa: serverTimestamp(),
                disahkanIbuBapa: false,
            };

            await addDoc(collection(db, "rekod_tasmik"), newRecord);

            // Update student's juzuk progress
            const pelajarRef = doc(db, "pelajar", selectedPelajar);
            const currentJuzuk = parseInt(juzuk);
            const pelajarDoc = await getDoc(pelajarRef);
            if (pelajarDoc.exists()) {
                const existingJuzuk = pelajarDoc.data().juzukSelesai || 0;
                if (currentJuzuk > existingJuzuk) {
                    await updateDoc(pelajarRef, {
                        juzukSelesai: currentJuzuk,
                        juzukSemasa: currentJuzuk,
                        progresKhatam: Math.round((currentJuzuk / 30) * 100)
                    });
                }
            }

            // Notify parent
            if (pelajar?.ibuBapaId) {
                await addDoc(collection(db, "notifikasi"), {
                    userId: pelajar.ibuBapaId,
                    jenis: "tasmik",
                    tajuk: "Rekod Tasmik Baru",
                    mesej: `${pelajar.nama} telah menyelesaikan bacaan ${surahData?.namaRumi} (${ayat}) dengan gred ${gred}.`,
                    dibaca: false,
                    tarikhMasa: serverTimestamp(),
                    linkTo: "/ibu-bapa",
                });
            }

            router.push("/guru");
        } catch (error) {
            console.error("Error submitting tasmik:", error);
        } finally {
            setIsSubmitting(false);
        }
    };

    if (!isDataReady) {
        return (
            <div className="min-h-screen bg-[#f8fafc] dark:bg-[#0f172a] p-8">
                <div className="max-w-3xl mx-auto space-y-6">
                    <div className="h-10 bg-slate-200 dark:bg-slate-800 rounded-xl w-1/3 animate-pulse"></div>
                    <div className="h-[600px] bg-slate-200 dark:bg-slate-800 rounded-2xl animate-pulse"></div>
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
            <div className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-4 py-4 md:px-8 md:py-6">
                <div className="max-w-7xl mx-auto">
                    <h1 className="text-xl font-bold text-slate-800 dark:text-white tracking-tight">Rekod Tasmik</h1>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Rekod bacaan dan hafazan pelajar</p>
                </div>
            </div>

            <div className="p-4 md:p-8 max-w-7xl mx-auto pb-24">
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
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                    <div>
                                        <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Surah</label>
                                        <SearchableSelect
                                            options={surahOptions}
                                            value={surah}
                                            onChange={setSurah}
                                            placeholder="Pilih Surah"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Ayat Bacaan</label>
                                        <input
                                            type="text"
                                            value={ayat}
                                            onChange={(e) => setAyat(e.target.value)}
                                            placeholder="cth: 1-10"
                                            className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-800 dark:text-white placeholder:text-slate-400 focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition-all"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Juzuk Semasa</label>
                                        <SearchableSelect
                                            options={juzukOptions}
                                            value={juzuk}
                                            onChange={setJuzuk}
                                            placeholder="Pilih Juzuk"
                                        />
                                    </div>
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
                                            {GRED_OPTIONS.map((g) => (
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
                                                        <GradeBadge gred={g.value as 'A' | 'B' | 'C'} showLabel={false} size="sm" />
                                                        <span className={`font-bold ${gred === g.value ? 'text-slate-800 dark:text-white' : 'text-slate-600 dark:text-slate-400'}`}>
                                                            {g.label}
                                                        </span>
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
                                        disabled={!selectedPelajar || !ayat || isSubmitting}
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
        </div>
    );
}

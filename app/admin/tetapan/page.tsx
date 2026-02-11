"use client";

import { useState, useEffect } from "react";
import { doc, getDoc, setDoc, serverTimestamp } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/contexts/AuthContext";
import { useAdminData } from "@/contexts/AdminDataContext";
import { useSidebar } from "@/contexts/SidebarContext";
import Link from "next/link";

export default function TetapanSistemPage() {
    const { user, userProfile } = useAuth();
    const { tetapan: globalTetapan, syncing } = useAdminData();
    const { toggleSidebar } = useSidebar();
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);

    // Track only local changes to avoid initialization flicker
    const [localChanges, setLocalChanges] = useState<any>({});

    // Compute display data: global data + local overrides
    const displayData = {
        namaInstitusi: globalTetapan?.namaInstitusi || "",
        alamat: globalTetapan?.alamat || "",
        emelRasmi: globalTetapan?.emelRasmi || "",
        noTelefon: globalTetapan?.noTelefon || "",
        notifikasiWhatsApp: globalTetapan?.notifikasiWhatsApp ?? false,
        rakamanSuaraAktif: globalTetapan?.rakamanSuaraAktif ?? false,
        formatGred: globalTetapan?.formatGred || "mumtaz",
        ...localChanges
    };

    // Simpan tetapan ke Firestore
    const handleSave = async () => {
        if (!userProfile?.institutionId) return;
        setSaving(true);
        try {
            const docRef = doc(db, "tetapan", userProfile.institutionId);
            // Merge display data with existing fields
            await setDoc(docRef, {
                ...displayData,
                institutionId: userProfile.institutionId,
                updatedAt: serverTimestamp(),
                updatedBy: user?.uid || "unknown"
            }, { merge: true });

            // Clear local changes after successful save
            setLocalChanges({});
            alert("Tetapan berjaya disimpan!");
        } catch (error) {
            console.error("Error saving tetapan:", error);
            alert("Gagal menyimpan tetapan. Sila cuba lagi.");
        } finally {
            setSaving(false);
        }
    };

    // Toggle handler untuk switch
    const toggleSetting = (key: string) => {
        setLocalChanges((prev: any) => ({
            ...prev,
            [key]: !displayData[key as keyof typeof displayData]
        }));
    };

    const updateField = (key: string, value: any) => {
        setLocalChanges((prev: any) => ({ ...prev, [key]: value }));
    };

    return (
        <div className="bg-slate-50 dark:bg-slate-950 min-h-screen flex flex-col">
            {syncing && (
                <div className="fixed top-20 right-8 z-50 flex items-center gap-3 bg-white/90 dark:bg-slate-800/90 backdrop-blur-sm px-4 py-2 rounded-xl shadow-lg border border-slate-100 dark:border-slate-700 animate-in fade-in slide-in-from-right-4 duration-300">
                    <div className="w-4 h-4 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin"></div>
                    <span className="text-xs font-bold text-slate-600 dark:text-slate-300">Mengemas kini...</span>
                </div>
            )}
            {/* Custom Header */}
            <header className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 sticky top-0 z-10 transition-colors duration-200 px-4 py-3 md:px-8 md:py-4">
                <div className="flex flex-col gap-4 max-w-7xl mx-auto">
                    <div className="flex flex-row items-center justify-between gap-4">
                        <div className="flex items-center gap-4">
                            <button
                                onClick={toggleSidebar}
                                className="lg:hidden p-2 -ml-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
                            >
                                <span className="material-icons-round text-2xl">menu</span>
                            </button>
                            <div>
                                <h1 className="text-xl font-bold text-slate-800 dark:text-white tracking-tight line-clamp-1">Tetapan Institusi</h1>
                                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Konfigurasi sistem dan aplikasi</p>
                            </div>
                        </div>
                        <div className="flex items-center gap-2">
                            <Link
                                href="/admin"
                                className="px-3 py-2 md:px-5 md:py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-all text-sm"
                            >
                                Kembali
                            </Link>
                            <button
                                onClick={handleSave}
                                disabled={saving}
                                className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 md:px-5 md:py-2.5 rounded-xl font-semibold shadow-lg shadow-emerald-600/20 transition-all flex items-center gap-2 disabled:opacity-70 disabled:cursor-not-allowed text-sm whitespace-nowrap"
                            >
                                {saving && <span className="material-symbols-outlined animate-spin text-sm">sync</span>}
                                {saving ? "Menyimpan..." : "Simpan"}
                            </button>
                        </div>
                    </div>
                </div>
            </header>

            <div className="p-8 max-w-7xl mx-auto w-full">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                    {/* Left Column: Profil Institusi */}
                    <div className="lg:col-span-5 space-y-6">
                        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
                            <div className="p-6 border-b border-slate-100 dark:border-slate-800">
                                <h3 className="text-lg font-bold text-slate-800 dark:text-white">Profil Institusi</h3>
                                <p className="text-sm text-slate-500 dark:text-slate-400">Maklumat pusat tahfiz atau sekolah.</p>
                            </div>
                            <div className="p-6 space-y-6">

                                <div className="space-y-4">
                                    <div>
                                        <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1">Nama Pusat Tahfiz / Sekolah</label>
                                        <input
                                            className="w-full rounded-xl border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 focus:border-emerald-600 focus:ring-emerald-600/20 transition-all text-slate-900 dark:text-white p-3 border"
                                            type="text"
                                            value={displayData.namaInstitusi}
                                            onChange={(e) => updateField("namaInstitusi", e.target.value)}
                                            placeholder="Masukkan nama institusi..."
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1">Alamat</label>
                                        <textarea
                                            className="w-full rounded-xl border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 focus:border-emerald-600 focus:ring-emerald-600/20 transition-all text-slate-900 dark:text-white p-3 border"
                                            rows={4}
                                            value={displayData.alamat}
                                            onChange={(e) => updateField("alamat", e.target.value)}
                                            placeholder="Masukkan alamat penuh..."
                                        ></textarea>
                                    </div>
                                    <div>
                                        <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1">E-mel Rasmi</label>
                                        <input
                                            className="w-full rounded-xl border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 focus:border-emerald-600 focus:ring-emerald-600/20 transition-all text-slate-900 dark:text-white p-3 border"
                                            type="email"
                                            value={displayData.emelRasmi}
                                            onChange={(e) => updateField("emelRasmi", e.target.value)}
                                            placeholder="contoh@institusi.edu.my"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1">No. Telefon</label>
                                        <input
                                            className="w-full rounded-xl border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 focus:border-emerald-600 focus:ring-emerald-600/20 transition-all text-slate-900 dark:text-white p-3 border"
                                            type="tel"
                                            value={displayData.noTelefon}
                                            onChange={(e) => updateField("noTelefon", e.target.value)}
                                            placeholder="+60 3-xxxx xxxx"
                                        />
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Right Column: Konfigurasi Tasmik */}
                    <div className="lg:col-span-7 space-y-6">
                        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
                            <div className="p-6 border-b border-slate-100 dark:border-slate-800">
                                <h3 className="text-lg font-bold text-slate-800 dark:text-white">Konfigurasi Tasmik</h3>
                                <p className="text-sm text-slate-500 dark:text-slate-400">Tetapan spesifik untuk pengurusan hafazan dan pembelajaran.</p>
                            </div>
                            <div className="p-6 space-y-8">
                                <div>
                                    <h4 className="text-sm font-bold text-slate-800 dark:text-white uppercase tracking-wider mb-4">Sistem Penilaian</h4>
                                    <div>
                                        <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-3">Format Gred Utama</label>
                                        <div className="relative">
                                            <select
                                                className="w-full rounded-xl border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 focus:border-emerald-600 focus:ring-emerald-600/20 transition-all appearance-none pr-10 p-3 border text-slate-900 dark:text-white"
                                                value={displayData.formatGred}
                                                onChange={(e) => updateField("formatGred", e.target.value)}
                                            >
                                                <option value="mumtaz">Jayyid Jiddan (Mumtaz, Jayyid Jiddan, Jayyid)</option>
                                                <option value="ike">IKE (Inovatif, Kreatif, Efektif)</option>
                                            </select>
                                            <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-4 text-slate-500">
                                                <span className="material-symbols-outlined">expand_more</span>
                                            </div>
                                        </div>
                                        <p className="text-xs text-slate-500 mt-2">Format ini akan digunakan dalam semua laporan prestasi pelajar.</p>
                                    </div>
                                </div>


                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}

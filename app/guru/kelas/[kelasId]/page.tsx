"use client";

import { useParams } from "next/navigation";
import Link from "next/link";
import { useGuruData } from "@/contexts/GuruDataContext";
import { Badge } from "@/components/ui";
import { cn } from "@/lib/utils";
import { useMemo } from "react";

export default function DetailKelasGuruPage() {
    const { kelasId } = useParams();
    const { senaraiKelas, senaraiPelajar, isDataReady, syncing } = useGuruData();

    const kelas = useMemo(() => {
        return senaraiKelas.find(k => k.id === kelasId);
    }, [senaraiKelas, kelasId]);

    const pelajarDiKelas = useMemo(() => {
        return senaraiPelajar.filter(p => p.kelasId === kelasId);
    }, [senaraiPelajar, kelasId]);

    // Stats
    const stats = useMemo(() => {
        const total = pelajarDiKelas.length;
        const khatam = pelajarDiKelas.filter(p => (p.progresKhatam || 0) >= 100).length;
        const khatamPercent = total > 0 ? Math.round((khatam / total) * 100) : 0;
        return { total, khatam, khatamPercent };
    }, [pelajarDiKelas]);

    if (!isDataReady) {
        return (
            <div className="min-h-screen bg-[#f8fafc] dark:bg-[#0f172a] p-8">
                <div className="max-w-7xl mx-auto space-y-6">
                    <div className="h-10 bg-slate-200 dark:bg-slate-800 rounded-xl w-1/3 animate-pulse"></div>
                    <div className="grid grid-cols-2 gap-4">
                        {[1, 2].map(i => (
                            <div key={i} className="h-20 bg-slate-200 dark:bg-slate-800 rounded-xl animate-pulse"></div>
                        ))}
                    </div>
                    <div className="h-80 bg-slate-200 dark:bg-slate-800 rounded-xl animate-pulse"></div>
                </div>
            </div>
        );
    }

    if (!kelas) {
        return (
            <div className="min-h-screen bg-[#f8fafc] dark:bg-[#0f172a] flex items-center justify-center p-8">
                <div className="text-center">
                    <div className="w-16 h-16 bg-slate-100 dark:bg-slate-800 rounded-full flex items-center justify-center mx-auto mb-4">
                        <span className="material-icons-round text-3xl text-slate-400">search_off</span>
                    </div>
                    <h2 className="text-lg font-bold text-slate-800 dark:text-white mb-2">Kelas Tidak Ditemui</h2>
                    <p className="text-sm text-slate-500 dark:text-slate-400 mb-6">Kelas yang anda cari tidak wujud.</p>
                    <Link
                        href="/guru/kelas"
                        className="inline-flex items-center gap-2 px-5 py-2.5 bg-emerald-600 text-white font-bold rounded-xl hover:bg-emerald-700 transition-colors text-sm"
                    >
                        <span className="material-icons-round text-lg">arrow_back</span>
                        Kembali
                    </Link>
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
            <header className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 transition-colors duration-200 px-4 py-4 md:px-8 md:py-5">
                <div className="flex items-center justify-between max-w-7xl mx-auto">
                    <div>
                        <h1 className="text-xl font-bold text-slate-800 dark:text-white tracking-tight">{kelas.nama}</h1>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{kelas.deskripsi || "Kelas Tasmik Al-Quran"}</p>
                    </div>
                    <Link
                        href="/guru/tasmik"
                        className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg transition-colors flex items-center gap-2 text-sm"
                    >
                        <span className="material-icons-round text-lg">edit_note</span>
                        <span className="hidden sm:inline">Rekod Tasmik</span>
                    </Link>
                </div>
            </header>

            <div className="p-4 md:p-8 max-w-7xl mx-auto space-y-6 pb-24">
                {/* Stats - Compact Inline */}
                <div className="grid grid-cols-2 gap-3">
                    <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center gap-3">
                        <div className="w-10 h-10 bg-blue-100 dark:bg-blue-900/20 text-blue-600 rounded-lg flex items-center justify-center">
                            <span className="material-icons-round">people</span>
                        </div>
                        <div>
                            <p className="text-lg font-bold text-slate-800 dark:text-white leading-none">{stats.total}</p>
                            <p className="text-[10px] text-slate-400 uppercase tracking-wider mt-0.5">Total Pelajar</p>
                        </div>
                    </div>
                    <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center gap-3">
                        <div className="w-10 h-10 bg-emerald-100 dark:bg-emerald-900/20 text-emerald-600 rounded-lg flex items-center justify-center">
                            <span className="material-icons-round">verified</span>
                        </div>
                        <div>
                            <p className="text-lg font-bold text-slate-800 dark:text-white leading-none">{stats.khatam} <span className="text-xs text-slate-400 font-normal">({stats.khatamPercent}%)</span></p>
                            <p className="text-[10px] text-slate-400 uppercase tracking-wider mt-0.5">Sudah Khatam</p>
                        </div>
                    </div>
                </div>

                {/* Student List */}
                <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                    <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                        <h3 className="text-sm font-bold text-slate-800 dark:text-white uppercase tracking-wide">Senarai Pelajar</h3>
                        <Badge variant="info" size="sm">{pelajarDiKelas.length} orang</Badge>
                    </div>

                    {pelajarDiKelas.length === 0 ? (
                        <div className="py-12 text-center">
                            <span className="material-icons-round text-3xl text-slate-300 dark:text-slate-700 mb-2">person_off</span>
                            <p className="text-sm text-slate-400">Tiada pelajar dalam kelas ini</p>
                        </div>
                    ) : (
                        <div className="divide-y divide-slate-100 dark:divide-slate-800">
                            {pelajarDiKelas
                                .sort((a, b) => (b.juzukSelesai || 0) - (a.juzukSelesai || 0))
                                .map((pelajar, idx) => (
                                    <div
                                        key={pelajar.id}
                                        className="px-5 py-3 flex items-center justify-between hover:bg-slate-50 dark:hover:bg-slate-800/30 transition-colors group"
                                    >
                                        <div className="flex items-center gap-3">
                                            <div className="w-8 h-8 bg-slate-100 dark:bg-slate-800 rounded-full flex items-center justify-center text-xs font-bold text-slate-500">
                                                {idx + 1}
                                            </div>
                                            <div>
                                                <p className="font-bold text-slate-800 dark:text-white text-sm group-hover:text-emerald-600 transition-colors">{pelajar.nama}</p>
                                                <p className="text-[10px] text-slate-400">
                                                    Juzuk {pelajar.juzukSelesai || 0} • {pelajar.progresKhatam || 0}%
                                                </p>
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <div className="w-16 h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                                                <div
                                                    className="h-full bg-emerald-500 transition-all duration-700"
                                                    style={{ width: `${Math.min(pelajar.progresKhatam || 0, 100)}%` }}
                                                ></div>
                                            </div>
                                            {(pelajar.progresKhatam || 0) >= 100 ? (
                                                <Badge variant="success" size="xs">Khatam</Badge>
                                            ) : (pelajar.juzukSelesai || 0) > 15 ? (
                                                <Badge variant="info" size="xs">Lancar</Badge>
                                            ) : (
                                                <Badge variant="warning" size="xs">Berusaha</Badge>
                                            )}
                                        </div>
                                    </div>
                                ))}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}

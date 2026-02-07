"use client";

import Link from "next/link";
import { useGuruData } from "@/contexts/GuruDataContext";
import { Badge } from "@/components/ui";
import { cn } from "@/lib/utils";
import { useMemo } from "react";

export default function SenaraiKelasGuruPage() {
    const { senaraiKelas, senaraiPelajar, isDataReady, syncing } = useGuruData();

    // Calculate student count per class
    const kelasWithCounts = useMemo(() => {
        return senaraiKelas.map(kelas => {
            const count = senaraiPelajar.filter(p => p.kelasId === kelas.id).length;
            return { ...kelas, pelajarCount: count };
        });
    }, [senaraiKelas, senaraiPelajar]);

    // Helper to format schedule
    const formatJadual = (kelas: typeof kelasWithCounts[0]) => {
        // Case 1: jadual is a string
        if (typeof kelas.jadual === 'string' && kelas.jadual) {
            return { days: kelas.jadual, time: kelas.masa || kelas.masaMula || "-" };
        }
        // Case 2: jadual is an array with items
        if (Array.isArray(kelas.jadual) && kelas.jadual.length > 0) {
            const days = kelas.jadual.map(j => j.hari).join(", ");
            const time = kelas.jadual[0].masaMula && kelas.jadual[0].masaTamat
                ? `${kelas.jadual[0].masaMula} - ${kelas.jadual[0].masaTamat}`
                : (kelas.masa || "-");
            return { days, time };
        }
        // Case 3: Fallback to direct fields on kelas
        const days = kelas.hari || "Setiap hari";
        const time = kelas.masa || (kelas.masaMula && kelas.masaTamat ? `${kelas.masaMula} - ${kelas.masaTamat}` : "-");
        return { days, time };
    };

    if (!isDataReady) {
        return (
            <div className="min-h-screen bg-[#f8fafc] dark:bg-[#0f172a] p-8">
                <div className="max-w-7xl mx-auto space-y-6">
                    <div className="h-10 bg-slate-200 dark:bg-slate-800 rounded-xl w-1/4 animate-pulse"></div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        {[1, 2, 3, 4].map(i => (
                            <div key={i} className="h-40 bg-slate-200 dark:bg-slate-800 rounded-2xl animate-pulse"></div>
                        ))}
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
                    <h1 className="text-xl font-bold text-slate-800 dark:text-white tracking-tight">Kelas Saya</h1>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Urus kelas dan senarai pelajar</p>
                </div>
            </div>

            <div className="p-4 md:p-8 max-w-7xl mx-auto pb-24">
                {kelasWithCounts.length === 0 ? (
                    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 text-center py-16">
                        <div className="w-20 h-20 bg-slate-100 dark:bg-slate-800 rounded-full flex items-center justify-center mx-auto mb-4">
                            <span className="material-icons-round text-4xl text-slate-400">meeting_room</span>
                        </div>
                        <p className="text-slate-500 dark:text-slate-400 mb-2">Tiada kelas ditemui</p>
                        <p className="text-sm text-slate-400">Hubungi admin untuk pendaftaran kelas.</p>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        {kelasWithCounts.map((kelas) => {
                            const schedule = formatJadual(kelas);
                            return (
                                <Link
                                    key={kelas.id}
                                    href={`/guru/kelas/${kelas.id}`}
                                    className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 hover:shadow-lg hover:border-emerald-500/30 transition-all group"
                                >
                                    <div className="flex items-center justify-between mb-3">
                                        <div className="flex items-center gap-3">
                                            <div className="w-10 h-10 bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 rounded-lg flex items-center justify-center group-hover:scale-105 transition-transform">
                                                <span className="material-icons-round text-xl">class</span>
                                            </div>
                                            <div>
                                                <h3 className="text-sm font-bold text-slate-800 dark:text-white group-hover:text-emerald-600 transition-colors leading-tight">
                                                    {kelas.nama}
                                                </h3>
                                                <p className="text-[10px] text-slate-400">{kelas.pelajarCount} Pelajar</p>
                                            </div>
                                        </div>
                                        <span className="material-icons-round text-slate-300 dark:text-slate-700 group-hover:text-emerald-500 transition-colors text-lg">
                                            chevron_right
                                        </span>
                                    </div>

                                    <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center gap-4 text-[10px] text-slate-500">
                                        <div className="flex items-center gap-1">
                                            <span className="material-icons-round text-xs text-slate-400">calendar_today</span>
                                            <span>{schedule.days}</span>
                                        </div>
                                        <div className="flex items-center gap-1">
                                            <span className="material-icons-round text-xs text-slate-400">schedule</span>
                                            <span>{schedule.time}</span>
                                        </div>
                                    </div>
                                </Link>
                            );
                        })}
                    </div>
                )}
            </div>
        </div>
    );
}


"use client";

import { useState, useMemo, useEffect } from "react";
import { useGuruData } from "@/contexts/GuruDataContext";
import { useAuth } from "@/contexts/AuthContext";
import { Badge, SearchableSelect } from "@/components/ui";
import { cn } from "@/lib/utils";
import { db } from "@/lib/firebase";
import { collection, query, where, getDocs, orderBy, limit } from "firebase/firestore";
import { RekodTasmik } from "@/types";

export default function LaporanGuruPage() {
    const { user } = useAuth();
    const { senaraiKelas, senaraiPelajar, isDataReady, syncing, rekodSejarah } = useGuruData();
    const [selectedKelas, setSelectedKelas] = useState("semua");

    // Filter students based on selected class
    const filteredPelajar = useMemo(() => {
        if (selectedKelas === "semua") return senaraiPelajar;
        return senaraiPelajar.filter(p => p.kelasId === selectedKelas);
    }, [selectedKelas, senaraiPelajar]);

    // Filter rekod based on selected class
    const filteredRekod = useMemo(() => {
        if (selectedKelas === "semua") return rekodSejarah;
        return rekodSejarah.filter(r => r.kelasId === selectedKelas);
    }, [selectedKelas, rekodSejarah]);

    // Calculate stats
    const stats = useMemo(() => {
        const totalPelajar = filteredPelajar.length;
        const totalJuzuk = filteredPelajar.reduce((acc, p) => acc + (p.juzukSelesai || 0), 0);
        const avgJuzuk = totalPelajar > 0 ? (totalJuzuk / totalPelajar).toFixed(1) : "0";
        const khatamCount = filteredPelajar.filter(p => (p.progresKhatam || 0) >= 100).length;
        const khatamPercent = totalPelajar > 0 ? Math.round((khatamCount / totalPelajar) * 100) : 0;

        return { totalPelajar, avgJuzuk, khatamCount, khatamPercent };
    }, [filteredPelajar]);

    // Grade distribution data (from actual rekod_tasmik)
    const gradeDistribution = useMemo(() => {
        const totalRekod = filteredRekod.length;
        const mumtazCount = filteredRekod.filter(r => r.gred === "A").length;
        const jayyidCount = filteredRekod.filter(r => r.gred === "B").length;
        const bimbinganCount = filteredRekod.filter(r => r.gred === "C").length;

        return [
            {
                name: "Mumtaz",
                gred: "A",
                count: mumtazCount,
                percent: totalRekod > 0 ? Math.round((mumtazCount / totalRekod) * 100) : 0,
                color: "emerald"
            },
            {
                name: "Jayyid",
                gred: "B",
                count: jayyidCount,
                percent: totalRekod > 0 ? Math.round((jayyidCount / totalRekod) * 100) : 0,
                color: "blue"
            },
            {
                name: "Perlu Bimbingan",
                gred: "C",
                count: bimbinganCount,
                percent: totalRekod > 0 ? Math.round((bimbinganCount / totalRekod) * 100) : 0,
                color: "amber"
            }
        ];
    }, [filteredRekod]);

    const totalGradePercent = gradeDistribution.reduce((acc, g) => acc + g.percent, 0);

    if (!isDataReady) {
        return (
            <div className="min-h-screen bg-[#f8fafc] dark:bg-[#0f172a] p-8">
                <div className="max-w-7xl mx-auto">
                    <div className="h-10 bg-slate-200 dark:bg-slate-800 rounded-xl w-1/4 mb-10 animate-pulse"></div>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
                        {[1, 2, 3, 4].map(i => (
                            <div key={i} className="h-24 bg-slate-200 dark:bg-slate-800 rounded-xl animate-pulse"></div>
                        ))}
                    </div>
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                        <div className="h-72 bg-slate-200 dark:bg-slate-800 rounded-xl animate-pulse"></div>
                        <div className="h-72 bg-slate-200 dark:bg-slate-800 rounded-xl animate-pulse"></div>
                    </div>
                </div>
            </div>
        );
    }

    const kelasOptions = [
        { value: "semua", label: "Semua Kelas" },
        ...senaraiKelas.map(k => ({ value: k.id, label: k.nama }))
    ];

    return (
        <div className="min-h-screen bg-[#f8fafc] dark:bg-[#0f172a] transition-colors duration-200">
            {/* Syncing Indicator */}
            {syncing && (
                <div className="fixed top-20 right-8 z-50 flex items-center gap-3 bg-white/90 dark:bg-slate-800/90 backdrop-blur-sm px-4 py-2 rounded-xl shadow-lg border border-slate-100 dark:border-slate-700">
                    <div className="w-4 h-4 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin"></div>
                    <span className="text-xs font-bold text-slate-600 dark:text-slate-300">Mengemas kini data...</span>
                </div>
            )}

            {/* Header */}
            <div className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 transition-colors duration-200 px-4 py-4 md:px-8 md:py-6">
                <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
                    <div>
                        <h1 className="text-xl font-bold text-slate-800 dark:text-white tracking-tight">Laporan Prestasi</h1>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Analisis pencapaian pelajar anda</p>
                    </div>
                    <div className="w-48 lg:w-56">
                        <SearchableSelect
                            options={kelasOptions}
                            value={selectedKelas}
                            onChange={setSelectedKelas}
                            placeholder="Filter Kelas"
                        />
                    </div>
                </div>
            </div>

            <div className="p-4 md:p-8 space-y-6 max-w-7xl mx-auto pb-24">
                {/* Summary Stats - Compact Row */}
                <div className="grid grid-cols-3 gap-3">
                    {[
                        { label: "Total Pelajar", value: stats.totalPelajar, icon: "people", color: "blue" },
                        { label: "Pelajar Khatam", value: stats.khatamCount, icon: "verified", color: "emerald" },
                        { label: "Total Rekod", value: filteredRekod.length, icon: "history_edu", color: "purple" },
                    ].map((s, i) => (
                        <div key={i} className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center gap-3 group hover:border-emerald-500/30 transition-all">
                            <div className={cn(
                                "w-10 h-10 rounded-lg flex items-center justify-center",
                                s.color === 'blue' && "bg-blue-100 dark:bg-blue-900/20 text-blue-600",
                                s.color === 'emerald' && "bg-emerald-100 dark:bg-emerald-900/20 text-emerald-600",
                                s.color === 'amber' && "bg-amber-100 dark:bg-amber-900/20 text-amber-600",
                                s.color === 'purple' && "bg-purple-100 dark:bg-purple-900/20 text-purple-600",
                            )}>
                                <span className="material-icons-round text-xl">{s.icon}</span>
                            </div>
                            <div>
                                <p className="text-lg font-bold text-slate-900 dark:text-white leading-none">{s.value}</p>
                                <p className="text-[10px] text-slate-400 uppercase tracking-wider mt-0.5">{s.label}</p>
                            </div>
                        </div>
                    ))}
                </div>

                {/* Charts Row */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    {/* Grade Distribution (Taburan Kualiti) */}
                    <div className="bg-white dark:bg-slate-900 p-5 rounded-xl border border-slate-200 dark:border-slate-800">
                        <div className="flex items-center gap-2 mb-4">
                            <span className="material-icons-round text-emerald-500 text-lg">grade</span>
                            <h3 className="text-sm font-bold text-slate-800 dark:text-white uppercase tracking-wide">Taburan Kualiti</h3>
                        </div>

                        {filteredRekod.length === 0 ? (
                            <div className="py-8 text-center">
                                <span className="material-icons-round text-3xl text-slate-300 dark:text-slate-700">assessment</span>
                                <p className="text-sm text-slate-400 mt-2">Tiada rekod tasmik</p>
                            </div>
                        ) : (
                            <div className="flex items-center gap-6">
                                {/* Donut Chart */}
                                <div className="relative w-32 h-32 flex-shrink-0">
                                    <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
                                        <circle className="text-slate-100 dark:text-slate-800" cx="50" cy="50" fill="transparent" r="40" stroke="currentColor" strokeWidth="14" />
                                        {gradeDistribution.map((grade, i) => {
                                            const offset = gradeDistribution.slice(0, i).reduce((acc, g) => acc + g.percent, 0);
                                            const adjustedPercent = totalGradePercent > 0 ? (grade.percent / totalGradePercent) * 100 : 0;
                                            const adjustedOffset = gradeDistribution.slice(0, i).reduce((acc, g) => acc + (totalGradePercent > 0 ? (g.percent / totalGradePercent) * 100 : 0), 0);
                                            return (
                                                <circle
                                                    key={i}
                                                    className={cn(
                                                        grade.color === 'emerald' && "text-emerald-500",
                                                        grade.color === 'blue' && "text-blue-500",
                                                        grade.color === 'amber' && "text-amber-500",
                                                    )}
                                                    cx="50" cy="50" fill="transparent" r="40" stroke="currentColor"
                                                    strokeWidth="14" strokeDasharray={`${adjustedPercent * 2.512} 251.2`}
                                                    strokeDashoffset={-adjustedOffset * 2.512}
                                                    style={{ transition: 'all 0.7s ease-out' }}
                                                />
                                            );
                                        })}
                                    </svg>
                                    <div className="absolute inset-0 flex items-center justify-center">
                                        <div className="text-center">
                                            <p className="text-xl font-bold text-slate-800 dark:text-white">{filteredRekod.length}</p>
                                            <p className="text-[9px] text-slate-400 uppercase">Rekod</p>
                                        </div>
                                    </div>
                                </div>

                                {/* Legend */}
                                <div className="flex-1 space-y-3">
                                    {gradeDistribution.map((grade, i) => (
                                        <div key={i} className="flex items-center justify-between">
                                            <div className="flex items-center gap-2">
                                                <div className={cn(
                                                    "w-3 h-3 rounded-sm",
                                                    grade.color === 'emerald' && "bg-emerald-500",
                                                    grade.color === 'blue' && "bg-blue-500",
                                                    grade.color === 'amber' && "bg-amber-500",
                                                )}></div>
                                                <span className="text-xs text-slate-600 dark:text-slate-400">{grade.name}</span>
                                            </div>
                                            <span className="text-sm font-bold text-slate-800 dark:text-white">{grade.percent}%</span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Khatam Index */}
                    <div className="bg-white dark:bg-slate-900 p-5 rounded-xl border border-slate-200 dark:border-slate-800">
                        <div className="flex items-center gap-2 mb-4">
                            <span className="material-icons-round text-blue-500 text-lg">verified</span>
                            <h3 className="text-sm font-bold text-slate-800 dark:text-white uppercase tracking-wide">Index Khatam Kelas</h3>
                        </div>

                        {filteredPelajar.length === 0 ? (
                            <div className="py-8 text-center">
                                <span className="material-icons-round text-3xl text-slate-300 dark:text-slate-700">school</span>
                                <p className="text-sm text-slate-400 mt-2">Tiada pelajar</p>
                            </div>
                        ) : (
                            <div className="flex items-center gap-6">
                                {/* Circular Progress */}
                                <div className="relative w-32 h-32 flex-shrink-0">
                                    <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
                                        <circle className="text-slate-100 dark:text-slate-800" cx="50" cy="50" fill="transparent" r="40" stroke="currentColor" strokeWidth="14" />
                                        <circle
                                            className="text-blue-500"
                                            cx="50" cy="50" fill="transparent" r="40" stroke="currentColor"
                                            strokeWidth="14" strokeDasharray={`${stats.khatamPercent * 2.512} 251.2`}
                                            strokeLinecap="round"
                                            style={{ transition: 'all 0.7s ease-out' }}
                                        />
                                    </svg>
                                    <div className="absolute inset-0 flex items-center justify-center">
                                        <div className="text-center">
                                            <p className="text-2xl font-bold text-slate-800 dark:text-white">{stats.khatamPercent}%</p>
                                            <p className="text-[9px] text-slate-400 uppercase">Khatam</p>
                                        </div>
                                    </div>
                                </div>

                                {/* Stats */}
                                <div className="flex-1 space-y-3">
                                    <div className="flex items-center justify-between">
                                        <span className="text-xs text-slate-500">Sudah Khatam</span>
                                        <Badge variant="success" size="xs">{stats.khatamCount} pelajar</Badge>
                                    </div>
                                    <div className="flex items-center justify-between">
                                        <span className="text-xs text-slate-500">Belum Khatam</span>
                                        <Badge variant="default" size="xs" className="bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">{stats.totalPelajar - stats.khatamCount} pelajar</Badge>
                                    </div>
                                    <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                                        <div className="flex items-center justify-between">
                                            <span className="text-xs text-slate-500">Total</span>
                                            <span className="text-sm font-bold text-slate-800 dark:text-white">{stats.totalPelajar} pelajar</span>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                </div>

                {/* Performance Table */}
                <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                    <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                        <h3 className="text-sm font-bold text-slate-800 dark:text-white uppercase tracking-wide">Senarai Prestasi Individu</h3>
                        <Badge variant="info" size="sm">{filteredPelajar.length} pelajar</Badge>
                    </div>
                    <div className="overflow-x-auto">
                        <table className="w-full text-left">
                            <thead>
                                <tr className="bg-slate-50 dark:bg-slate-800/50">
                                    <th className="px-5 py-3 text-[10px] font-bold text-slate-500 uppercase tracking-wider">Nama Pelajar</th>
                                    <th className="px-5 py-3 text-[10px] font-bold text-slate-500 uppercase tracking-wider text-center">Juzuk</th>
                                    <th className="px-5 py-3 text-[10px] font-bold text-slate-500 uppercase tracking-wider text-center">Status</th>
                                    <th className="px-5 py-3 text-[10px] font-bold text-slate-500 uppercase tracking-wider text-right">Kemajuan</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                {filteredPelajar.length > 0 ? (
                                    filteredPelajar.sort((a, b) => (b.juzukSelesai || 0) - (a.juzukSelesai || 0)).map((p) => (
                                        <tr key={p.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/30 transition-colors group">
                                            <td className="px-5 py-3">
                                                <p className="font-bold text-slate-800 dark:text-slate-100 text-sm group-hover:text-emerald-600 transition-colors">{p.nama}</p>
                                                <p className="text-[10px] text-slate-400">{p.kelas || "Tiada Kelas"}</p>
                                            </td>
                                            <td className="px-5 py-3 text-center">
                                                <span className="text-sm font-bold text-slate-700 dark:text-slate-300">{p.juzukSelesai || 0}</span>
                                            </td>
                                            <td className="px-5 py-3 text-center">
                                                {(p.progresKhatam || 0) >= 100 ? (
                                                    <Badge variant="success" size="xs">Khatam</Badge>
                                                ) : (p.juzukSelesai || 0) > 15 ? (
                                                    <Badge variant="info" size="xs">Lancar</Badge>
                                                ) : (
                                                    <Badge variant="warning" size="xs">Berusaha</Badge>
                                                )}
                                            </td>
                                            <td className="px-5 py-3 text-right">
                                                <div className="flex items-center justify-end gap-2">
                                                    <div className="w-16 h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                                                        <div
                                                            className="h-full bg-emerald-500 transition-all duration-700"
                                                            style={{ width: `${Math.min(p.progresKhatam || 0, 100)}%` }}
                                                        ></div>
                                                    </div>
                                                    <span className="text-[10px] font-bold text-slate-500 w-7">{p.progresKhatam || 0}%</span>
                                                </div>
                                            </td>
                                        </tr>
                                    ))
                                ) : (
                                    <tr>
                                        <td colSpan={4} className="py-12 text-center">
                                            <span className="material-icons-round text-3xl text-slate-300 dark:text-slate-700 mb-2">search_off</span>
                                            <p className="text-sm text-slate-400">Tiada data untuk kelas ini</p>
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        </div>
    );
}

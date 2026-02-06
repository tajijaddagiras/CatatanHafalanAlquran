"use client";

import { useEffect, useState } from "react";
import { Header } from "@/components/layout";
import { Card, CardContent, Badge, ProgressBar } from "@/components/ui";
import { useAuth } from "@/contexts/AuthContext";
import { db } from "@/lib/firebase";
import { collection, query, where, getDocs } from "firebase/firestore";
import { Kelas, Pelajar, RekodTasmik } from "@/types";

export default function LaporanGuruPage() {
    const { user } = useAuth();
    const [loading, setLoading] = useState(true);
    const [stats, setStats] = useState({
        totalPelajar: 0,
        totalSesi: 0,
        avgKhatam: 0,
        gredCounts: { A: 0, B: 0, C: 0 }
    });
    const [lowPerformers, setLowPerformers] = useState<Pelajar[]>([]);

    useEffect(() => {
        if (!user) return;

        const fetchData = async () => {
            try {
                // 1. Get Guru's Classes
                const qKelas = query(collection(db, "kelas"), where("guruId", "==", user.uid));
                const snapKelas = await getDocs(qKelas);
                const kelasIds = snapKelas.docs.map(d => d.id);
                const kelasNames = snapKelas.docs.map(d => d.data().nama); // For legacy fallback

                if (kelasIds.length === 0) {
                    setLoading(false);
                    return;
                }

                // 2. Get Students in these classes
                // Firestore 'in' query supports up to 10 values. If more, we need multiple queries or client-side filtering.
                // Assuming < 10 classes for now.
                let pelajars: Pelajar[] = [];

                // Fetch by ID
                const qPelajarId = query(collection(db, "pelajar"), where("kelasId", "in", kelasIds));
                const snapPelajarId = await getDocs(qPelajarId);

                // Fetch by Name (Legacy Fallback) - only if needed or just merge results
                // To be safe, let's stick to ID first as we migrated data. 
                // If legacy is critical, we'd add it.

                pelajars = snapPelajarId.docs.map(doc => {
                    const data = doc.data() as Pelajar;
                    // Auto-calculate progress if missing/zero but juzuk exists
                    const currentJuzuk = data.juzukSelesai || 0;
                    const calculatedProgress = Math.round((currentJuzuk / 30) * 100);

                    return {
                        ...data,
                        id: doc.id,
                        progresKhatam: calculatedProgress // Prefer calculated to ensure consistency
                    };
                });

                // 3. Get Tasmik Records for these students
                // We want to count TOTAL sessions and calculate Grade Distribution
                // Naive approach: Fetch all records where 'guruId' == user.uid (This is faster/easier)
                const qRekod = query(collection(db, "rekod_tasmik"), where("guruId", "==", user.uid));
                const snapRekod = await getDocs(qRekod);

                // Filter records to ensure they belong to CURRENT valid students (ghost cleanup logic)
                const validRekods = snapRekod.docs
                    .map(d => d.data() as RekodTasmik)
                    .filter(r => pelajars.some(p => p.id === r.pelajarId));

                // 4. Calculate Stats
                const totalPelajar = pelajars.length;
                const totalSesi = validRekods.length;

                // Avg Khatam
                const totalKhatam = pelajars.reduce((sum, p) => sum + (p.progresKhatam || 0), 0);
                const avgKhatam = totalPelajar > 0 ? Math.round(totalKhatam / totalPelajar) : 0;

                // Grade Distribution
                const gredCounts = { A: 0, B: 0, C: 0 };
                validRekods.forEach(r => {
                    const g = (r.gred || 'C').toUpperCase() as 'A' | 'B' | 'C';
                    if (gredCounts[g] !== undefined) gredCounts[g]++;
                });

                // 5. Identify Low Performers (Filter: Max Juzuk 10 aka Gred C)
                const sortedPelajar = [...pelajars]
                    .filter(p => (p.juzukSelesai || 0) <= 10) // Only show those who really need help (Grade C range)
                    .sort((a, b) => (a.juzukSelesai || 0) - (b.juzukSelesai || 0));

                const bottom5 = sortedPelajar.slice(0, 5);

                setStats({
                    totalPelajar,
                    totalSesi,
                    avgKhatam,
                    gredCounts
                });
                setLowPerformers(bottom5);

            } catch (error) {
                console.error("Error fetching report data:", error);
            } finally {
                setLoading(false);
            }
        };

        fetchData();
    }, [user]);

    if (loading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-slate-50">
                <div className="text-center">
                    <div className="w-12 h-12 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
                    <p className="text-slate-600 font-medium">Memuatkan laporan...</p>
                </div>
            </div>
        );
    }

    const totalRated = stats.gredCounts.A + stats.gredCounts.B + stats.gredCounts.C;
    const getPercent = (val: number) => totalRated > 0 ? Math.round((val / totalRated) * 100) : 0;

    return (
        <div>
            <Header title="Laporan Prestasi" showBack />

            <div className="px-4 py-4 space-y-6 pb-24">

                {/* Summary Cards */}
                <div className="grid grid-cols-2 gap-3">
                    <Card className="bg-emerald-600 text-white border-none">
                        <div className="text-3xl font-bold mb-1">{stats.totalPelajar}</div>
                        <div className="text-xs text-emerald-100 uppercase tracking-wide opacity-80">Total Pelajar</div>
                    </Card>
                    <Card className="bg-blue-600 text-white border-none">
                        <div className="text-3xl font-bold mb-1">{stats.totalSesi}</div>
                        <div className="text-xs text-blue-100 uppercase tracking-wide opacity-80">Sesi Tasmik</div>
                    </Card>
                </div>

                {/* Indeks Khatam */}
                <Card>
                    <div className="flex items-center justify-between mb-4">
                        <h3 className="font-bold text-slate-800 flex items-center gap-2">
                            <span className="text-xl">📈</span> Indeks Khatam Kelas
                        </h3>
                        <Badge variant="success" size="md">{stats.avgKhatam}%</Badge>
                    </div>
                    <div className="space-y-2">
                        <ProgressBar value={stats.avgKhatam} className="h-3" />
                        <p className="text-xs text-slate-500 text-center italic">
                            Purata kemajuan khatam untuk semua pelajar di bawah seliaan anda.
                        </p>
                    </div>
                </Card>

                {/* Taburan Kualiti Bacaan */}
                <Card>
                    <h3 className="font-bold text-slate-800 mb-4 flex items-center gap-2">
                        <span className="text-xl">📊</span> Taburan Kualiti
                    </h3>
                    <div className="space-y-4">
                        <div>
                            <div className="flex justify-between text-sm mb-1">
                                <span className="font-medium text-emerald-700">Mumtaz (A)</span>
                                <span className="font-bold text-slate-700">{getPercent(stats.gredCounts.A)}%</span>
                            </div>
                            <div className="w-full bg-slate-100 rounded-full h-2.5 overflow-hidden">
                                <div className="bg-emerald-500 h-2.5 rounded-full transition-all duration-500" style={{ width: `${getPercent(stats.gredCounts.A)}%` }}></div>
                            </div>
                        </div>
                        <div>
                            <div className="flex justify-between text-sm mb-1">
                                <span className="font-medium text-amber-600">Jayyid (B)</span>
                                <span className="font-bold text-slate-700">{getPercent(stats.gredCounts.B)}%</span>
                            </div>
                            <div className="w-full bg-slate-100 rounded-full h-2.5 overflow-hidden">
                                <div className="bg-amber-500 h-2.5 rounded-full transition-all duration-500" style={{ width: `${getPercent(stats.gredCounts.B)}%` }}></div>
                            </div>
                        </div>
                        <div>
                            <div className="flex justify-between text-sm mb-1">
                                <span className="font-medium text-red-600">Perlu Bimbingan (C)</span>
                                <span className="font-bold text-slate-700">{getPercent(stats.gredCounts.C)}%</span>
                            </div>
                            <div className="w-full bg-slate-100 rounded-full h-2.5 overflow-hidden">
                                <div className="bg-red-500 h-2.5 rounded-full transition-all duration-500" style={{ width: `${getPercent(stats.gredCounts.C)}%` }}></div>
                            </div>
                        </div>
                    </div>
                </Card>

                {/* Pelajar Perlu Perhatian */}
                <div>
                    <h3 className="font-bold text-slate-800 mb-3 px-1">Perlu Perhatian (Juzuk Rendah)</h3>
                    <div className="space-y-3">
                        {lowPerformers.length > 0 ? (
                            lowPerformers.map((p) => (
                                <Card key={p.id} className="border-l-4 border-l-red-400">
                                    <div className="flex items-center justify-between">
                                        <div className="flex items-center gap-3">
                                            <div className="w-10 h-10 bg-red-50 text-red-600 rounded-full flex items-center justify-center font-bold text-sm">
                                                !
                                            </div>
                                            <div>
                                                <div className="font-bold text-slate-800">{p.nama}</div>
                                                <div className="text-xs text-slate-500">
                                                    Juzuk {p.juzukSelesai || 0} • {p.progresKhatam || 0}% Khatam
                                                </div>
                                            </div>
                                        </div>
                                        <Badge variant="warning">Bimbing</Badge>
                                    </div>
                                </Card>
                            ))
                        ) : (
                            <div className="text-center py-8 text-slate-400 bg-slate-50 rounded-2xl border border-dashed">
                                Tiada pelajar yang memerlukan perhatian khusus.
                            </div>
                        )}
                    </div>
                </div>

            </div>
        </div>
    );
}

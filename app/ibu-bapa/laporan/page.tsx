"use client";

import { useEffect, useState, useMemo } from "react";
import { Header } from "@/components/layout";
import { Card } from "@/components/ui";
import { useAuth } from "@/contexts/AuthContext";
import { getPelajarByPenjagaId, getRekodTasmikByPelajarId } from "@/lib/db";
import { Pelajar, RekodTasmik } from "@/types";

export default function LaporanPage() {
    const { user } = useAuth();
    const [senaraiAnak, setSenaraiAnak] = useState<Pelajar[]>([]);
    const [selectedAnak, setSelectedAnak] = useState<Pelajar | null>(null);
    const [rekodTasmik, setRekodTasmik] = useState<RekodTasmik[]>([]);
    const [loading, setLoading] = useState(true);

    // 1. Fetch Anak
    useEffect(() => {
        if (!user) return;
        const fetchAnak = async () => {
            try {
                const data = await getPelajarByPenjagaId(user.uid);
                setSenaraiAnak(data);
                if (data.length > 0) setSelectedAnak(data[0]);
            } catch (err) {
                console.error("Gagal ambil data anak:", err);
            } finally {
                setLoading(false);
            }
        };
        fetchAnak();
    }, [user]);

    // 2. Fetch Rekod Tasmik Realtime
    useEffect(() => {
        if (!selectedAnak) return;
        const unsubscribe = getRekodTasmikByPelajarId(selectedAnak.id, (data) => {
            setRekodTasmik(data);
        });
        return () => unsubscribe();
    }, [selectedAnak]);

    // 3. Calculate Stats
    const stats = useMemo(() => {
        if (rekodTasmik.length === 0) return null;

        const totalSesi = rekodTasmik.length;
        let totalAyat = 0;
        const gradeCounts = { A: 0, B: 0, C: 0, D: 0, E: 0, F: 0 };
        const gradeMap: Record<string, number> = { A: 5, B: 4, C: 3, D: 2, E: 1, F: 0 }; // Bobot nilai
        let totalScore = 0;

        rekodTasmik.forEach(r => {
            // Hitung ayat (asumsi format "1-10")
            if (r.ayat && r.ayat.includes("-")) {
                const [start, end] = r.ayat.split("-").map(Number);
                if (!isNaN(start) && !isNaN(end)) totalAyat += (end - start + 1);
            } else {
                totalAyat += 1; // Default 1 ayat jika format lain
            }

            // Hitung Gred
            const g = r.gred as keyof typeof gradeCounts;
            if (gradeCounts[g] !== undefined) gradeCounts[g]++;

            // Score untuk rata-rata
            totalScore += (gradeMap[r.gred] || 0);
        });

        const avgScore = totalScore / totalSesi;
        let gredPurata = "C";
        if (avgScore >= 4.5) gredPurata = "A";
        else if (avgScore >= 3.5) gredPurata = "B";

        return {
            totalSesi,
            totalAyat,
            kehadiran: 100, // Placeholder, belum ada modul kehadiran
            gredPurata,
            pecahanGred: {
                A: Math.round((gradeCounts.A / totalSesi) * 100),
                B: Math.round((gradeCounts.B / totalSesi) * 100),
                C: Math.round(((gradeCounts.C + gradeCounts.D + gradeCounts.E) / totalSesi) * 100),
            }
        };
    }, [rekodTasmik]);

    if (!selectedAnak && !loading) return <div className="p-8 text-center text-slate-500">Tiada data anak.</div>;

    return (
        <div>
            <Header title={`Laporan: ${selectedAnak?.nama || '...'}`} showBack />

            <div className="px-4 py-4">
                {/* Anak Selector */}
                {senaraiAnak.length > 1 && (
                    <div className="flex gap-2 mb-6 overflow-x-auto pb-2 scrollbar-none">
                        {senaraiAnak.map((anak) => (
                            <button
                                key={anak.id}
                                onClick={() => setSelectedAnak(anak)}
                                className={`px-4 py-2 rounded-full text-xs font-semibold whitespace-nowrap transition-all ${selectedAnak?.id === anak.id
                                    ? "bg-emerald-600 text-white shadow-md shadow-emerald-200"
                                    : "bg-white text-slate-500 border border-slate-200"
                                    }`}
                            >
                                {anak.nama}
                            </button>
                        ))}
                    </div>
                )}

                {!stats ? (
                    <div className="py-20 text-center text-slate-400 italic">Belum ada data rekod tasmik yang mencukupi untuk laporan.</div>
                ) : (
                    <>
                        {/* Header Info */}
                        <Card className="mb-4 bg-gradient-to-r from-emerald-500 to-emerald-600 text-white border-0">
                            <div className="flex items-center gap-3 mb-2">
                                <div className="w-12 h-12 bg-white/20 rounded-full flex items-center justify-center">
                                    <span className="text-2xl">👤</span>
                                </div>
                                <div>
                                    <div className="font-semibold text-lg">{selectedAnak?.nama}</div>
                                    <div className="text-emerald-100">{selectedAnak?.kelas}</div>
                                </div>
                            </div>
                        </Card>

                        {/* Ringkasan */}
                        <Card className="mb-4">
                            <h3 className="font-semibold text-slate-800 mb-4">📋 Ringkasan Prestasi</h3>
                            <div className="space-y-3">
                                <div className="flex justify-between items-center py-2 border-b border-slate-100">
                                    <span className="text-slate-600">Sesi Tasmik</span>
                                    <span className="font-semibold text-slate-800">{stats.totalSesi} kali</span>
                                </div>
                                <div className="flex justify-between items-center py-2 border-b border-slate-100">
                                    <span className="text-slate-600">Ayat Dihafal (Anggaran)</span>
                                    <span className="font-semibold text-slate-800">{stats.totalAyat} ayat</span>
                                </div>
                                <div className="flex justify-between items-center py-2 border-b border-slate-100">
                                    <span className="text-slate-600">Gred Purata</span>
                                    <span className="font-bold text-lg text-emerald-600">{stats.gredPurata}</span>
                                </div>
                            </div>
                        </Card>

                        {/* Pecahan Gred */}
                        <Card className="mb-4">
                            <h3 className="font-semibold text-slate-800 mb-4">📊 Pecahan Gred</h3>
                            <div className="space-y-4">
                                <div>
                                    <div className="flex justify-between items-center mb-1">
                                        <span className="text-sm text-slate-600">🏆 Mumtaz (A)</span>
                                        <span className="text-sm font-semibold text-emerald-600">{stats.pecahanGred.A}%</span>
                                    </div>
                                    <div className="h-3 bg-slate-200 rounded-full overflow-hidden">
                                        <div
                                            className="h-full bg-gradient-to-r from-emerald-500 to-emerald-400 rounded-full"
                                            style={{ width: `${stats.pecahanGred.A}%` }}
                                        />
                                    </div>
                                </div>
                                <div>
                                    <div className="flex justify-between items-center mb-1">
                                        <span className="text-sm text-slate-600">⭐ Jayyid (B)</span>
                                        <span className="text-sm font-semibold text-amber-600">{stats.pecahanGred.B}%</span>
                                    </div>
                                    <div className="h-3 bg-slate-200 rounded-full overflow-hidden">
                                        <div
                                            className="h-full bg-gradient-to-r from-amber-400 to-amber-300 rounded-full"
                                            style={{ width: `${stats.pecahanGred.B}%` }}
                                        />
                                    </div>
                                </div>
                                <div>
                                    <div className="flex justify-between items-center mb-1">
                                        <span className="text-sm text-slate-600">📚 Perlu Bimbingan (C-F)</span>
                                        <span className="text-sm font-semibold text-orange-600">{stats.pecahanGred.C}%</span>
                                    </div>
                                    <div className="h-3 bg-slate-200 rounded-full overflow-hidden">
                                        <div
                                            className="h-full bg-gradient-to-r from-orange-400 to-orange-300 rounded-full"
                                            style={{ width: `${stats.pecahanGred.C}%` }}
                                        />
                                    </div>
                                </div>
                            </div>
                        </Card>

                        {/* Download Button */}
                        <button className="w-full py-4 bg-slate-100 text-slate-700 font-medium rounded-xl hover:bg-slate-200 transition-colors flex items-center justify-center gap-2 opacity-50 cursor-not-allowed" disabled>
                            <span className="text-lg">📄</span>
                            Muat Turun PDF (Akan Datang)
                        </button>
                    </>
                )}
            </div>
        </div>
    );
}

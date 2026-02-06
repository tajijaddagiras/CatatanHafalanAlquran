"use client";

import { useState, useEffect } from "react";
import { Header } from "@/components/layout";
import { Card, Badge, ProgressBar, Button } from "@/components/ui";
import { collection, getDocs, query, orderBy, limit } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { Pelajar, RekodTasmik } from "@/types";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

export default function LaporanPage() {
    const [loading, setLoading] = useState(true);
    const [stats, setStats] = useState({
        totalPelajar: 0,
        totalTasmik: 0,
        purataGred: "-",
        khatamPercentage: 0,
        gredCounts: { A: 0, B: 0, C: 0 },
        pencapaianGred: { A: 0, B: 0, C: 0 }
    });
    const [topPelajar, setTopPelajar] = useState<{ nama: string, juzuk: number, gred: string }[]>([]);

    useEffect(() => {
        const fetchLaporanData = async () => {
            try {
                // 1. Fetch Rekod Tasmik
                const rekodSnap = await getDocs(collection(db, "rekod_tasmik"));
                const rekods = rekodSnap.docs.map(doc => ({
                    id: doc.id,
                    ...doc.data()
                } as RekodTasmik));

                // 2. Fetch Pelajar
                const pelajarSnap = await getDocs(collection(db, "pelajar"));
                const pelajars = pelajarSnap.docs.map(doc => {
                    const data = doc.data() as Pelajar;
                    const calculatedProgress = data.juzukSelesai ? Math.round((data.juzukSelesai / 30) * 100) : 0;
                    return {
                        ...data,
                        id: doc.id,
                        progresKhatam: calculatedProgress // Gunakan hitungan otomatis untuk akurasi
                    } as Pelajar;
                });

                // 3. Filter Rekod & Hitung Stats
                const validRekods = rekods.filter(r => pelajars.some(p => p.id === r.pelajarId));
                const totalTasmik = validRekods.length;
                const totalPelajar = pelajars.length;

                // Gred Counts
                const gredCounts = { A: 0, B: 0, C: 0 };
                validRekods.forEach((r) => {
                    const g = (r.gred || 'C').toUpperCase() as 'A' | 'B' | 'C';
                    if (gredCounts[g] !== undefined) gredCounts[g]++;
                });

                // Pencapaian Persen
                const totalGred = totalTasmik || 1;
                const pencapaianGred = {
                    A: Math.round((gredCounts.A / totalGred) * 100),
                    B: Math.round((gredCounts.B / totalGred) * 100),
                    C: Math.round((gredCounts.C / totalGred) * 100),
                };

                // Purata Gred Global
                let purataGred = "-";
                if (pencapaianGred.A >= 60) purataGred = "A";
                else if (pencapaianGred.A + pencapaianGred.B >= 60) purataGred = "B";
                else if (totalTasmik > 0) purataGred = "C";

                // Indeks Khatam
                const totalProgres = pelajars.reduce((acc, p) => acc + (p.progresKhatam || 0), 0);
                const khatamPercentage = totalPelajar > 0 ? Math.round(totalProgres / totalPelajar) : 0;

                // Pelajar Terbaik
                const sortedPelajar = [...pelajars]
                    .sort((a, b) => (b.juzukSelesai || 0) - (a.juzukSelesai || 0))
                    .slice(0, 3)
                    .map(p => ({
                        nama: p.nama,
                        juzuk: p.juzukSelesai || 0,
                        gred: (p.juzukSelesai || 0) > 20 ? "A" : (p.juzukSelesai || 0) > 10 ? "B" : "C"
                    }));

                setStats({
                    totalPelajar,
                    totalTasmik,
                    purataGred,
                    khatamPercentage,
                    gredCounts,
                    pencapaianGred
                });
                setTopPelajar(sortedPelajar);

            } catch (error) {
                console.error("Error fetching statistics:", error);
            } finally {
                setLoading(false);
            }
        };

        fetchLaporanData();
    }, []);

    const handleDownloadPDF = () => {
        const doc = new jsPDF();

        // Header
        doc.setFontSize(18);
        doc.text("LAPORAN PRESTASI TASMIK", 105, 20, { align: "center" });
        doc.setFontSize(10);
        doc.text(`Dicetak pada: ${new Date().toLocaleDateString("ms-MY")}`, 105, 28, { align: "center" });

        // Summary
        doc.setDrawColor(16, 185, 129);
        doc.line(14, 35, 196, 35);

        const summaryData = [
            ["Jumlah Pelajar", stats.totalPelajar.toString(), "Indeks Khatam", `${stats.khatamPercentage}%`],
            ["Jumlah Sesi Tasmik", stats.totalTasmik.toString(), "Purata Gred", stats.purataGred]
        ];

        autoTable(doc, {
            startY: 40,
            body: summaryData,
            theme: 'plain',
            styles: { fontSize: 10, cellPadding: 3 },
            columnStyles: { 0: { fontStyle: 'bold' }, 2: { fontStyle: 'bold' } }
        });

        // Quality Table
        let finalY = (doc as any).lastAutoTable.finalY + 10;
        doc.text("Taburan Kualiti Bacaan", 14, finalY);

        const qualityData = [
            ["Mumtaz (A)", stats.gredCounts.A, `${stats.pencapaianGred.A}%`],
            ["Jayyid (B)", stats.gredCounts.B, `${stats.pencapaianGred.B}%`],
            ["Perlu Bimbingan (C)", stats.gredCounts.C, `${stats.pencapaianGred.C}%`]
        ];

        autoTable(doc, {
            startY: finalY + 5,
            head: [['Gred', 'Jumlah Pelajar', 'Peratus']],
            body: qualityData,
            theme: 'striped',
            headStyles: { fillColor: [16, 185, 129] }
        });

        // Top Students
        finalY = (doc as any).lastAutoTable.finalY + 10;
        doc.text("Pelajar Terbaik", 14, finalY);

        const studentData = topPelajar.map((p, i) => [i + 1, p.nama, `${p.juzuk} Juzuk`, p.gred]);

        autoTable(doc, {
            startY: finalY + 5,
            head: [['No', 'Nama', 'Pencapaian', 'Gred']],
            body: studentData,
            theme: 'grid',
            headStyles: { fillColor: [245, 158, 11] }
        });

        doc.save("Laporan_Tasmik_Admin.pdf");
    };

    if (loading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-slate-50">
                <div className="text-center">
                    <div className="w-12 h-12 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
                    <p className="text-slate-600 font-medium">Memuatkan data laporan...</p>
                </div>
            </div>
        );
    }

    return (
        <div>
            <Header title="Laporan Keseluruhan" showBack />

            <div className="px-4 py-4 space-y-4">
                {/* Ringkasan Eksekutif */}
                <div className="grid grid-cols-2 gap-3">
                    <Card className="bg-emerald-600 text-white border-0">
                        <div className="text-3xl font-bold">{stats.totalTasmik}</div>
                        <div className="text-xs text-emerald-100">Jumlah Sesi Tasmik</div>
                    </Card>
                    <Card className="bg-amber-500 text-white border-0">
                        <div className="text-3xl font-bold">{stats.purataGred}</div>
                        <div className="text-xs text-amber-50">Purata Gred Sekolah</div>
                    </Card>
                </div>

                {/* Progres Khatam Keseluruhan */}
                <Card>
                    <h3 className="font-semibold text-slate-800 mb-3">📈 Indeks Khatam Sekolah</h3>
                    <ProgressBar value={stats.khatamPercentage} label="Purata Progres Pelajar" size="lg" />
                    <p className="text-xs text-slate-500 mt-2 text-center italic">
                        "{stats.khatamPercentage >= 80 ? "Tahniah! Sekolah dalam landasan tepat." : "Tingkatkan usaha tasmik bagi mencapai sasaran khatam."}"
                    </p>
                </Card>

                {/* Taburan Gred */}
                <Card>
                    <h3 className="font-semibold text-slate-800 mb-4">📊 Taburan Kualiti Bacaan</h3>
                    <div className="space-y-4">
                        <div>
                            <div className="flex justify-between items-center mb-1">
                                <span className="text-sm text-slate-600">🏆 Mumtaz ({stats.pencapaianGred.A}%)</span>
                                <span className="text-xs text-emerald-600 font-bold">LANCAR</span>
                            </div>
                            <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                                <div className="h-full bg-emerald-500" style={{ width: `${stats.pencapaianGred.A}%` }}></div>
                            </div>
                        </div>
                        <div>
                            <div className="flex justify-between items-center mb-1">
                                <span className="text-sm text-slate-600">⭐ Jayyid ({stats.pencapaianGred.B}%)</span>
                                <span className="text-xs text-amber-600 font-bold">SEDERHANA</span>
                            </div>
                            <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                                <div className="h-full bg-amber-500" style={{ width: `${stats.pencapaianGred.B}%` }}></div>
                            </div>
                        </div>
                        <div>
                            <div className="flex justify-between items-center mb-1">
                                <span className="text-sm text-slate-600">📖 Perlu Bimbingan ({stats.pencapaianGred.C}%)</span>
                                <span className="text-xs text-red-600 font-bold">LEMAH</span>
                            </div>
                            <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                                <div className="h-full bg-red-400" style={{ width: `${stats.pencapaianGred.C}%` }}></div>
                            </div>
                        </div>
                    </div>
                </Card>

                {/* Top Performers */}
                <Card>
                    <h3 className="font-semibold text-slate-800 mb-3">🌟 Pelajar Terbaik</h3>
                    <div className="divide-y divide-slate-100">
                        {topPelajar.map((p, i) => (
                            <div key={i} className="flex items-center justify-between py-2">
                                <div className="flex items-center gap-3">
                                    <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-sm ${i === 0 ? 'bg-amber-100 text-amber-600' : 'bg-slate-100 text-slate-600'}`}>
                                        {i + 1}
                                    </div>
                                    <span className="text-sm font-medium text-slate-700">{p.nama}</span>
                                </div>
                                <div className="flex items-center gap-2">
                                    <span className="text-xs font-semibold text-emerald-600">{p.juzuk} Juzuk</span>
                                    <Badge variant="success" size="sm">{p.gred}</Badge>
                                </div>
                            </div>
                        ))}
                    </div>
                </Card>

                <Button variant="secondary" className="w-full py-4 text-emerald-700 font-semibold" onClick={handleDownloadPDF}>
                    📥 Jana Laporan PDF (Tahunan)
                </Button>
            </div>
        </div>
    );
}

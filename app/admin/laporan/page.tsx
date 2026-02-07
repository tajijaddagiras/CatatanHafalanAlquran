"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { collection, getDocs, query, where, orderBy } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/contexts/AuthContext";
import { useAdminData } from "@/contexts/AdminDataContext";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

export default function LaporanPage() {
    const { user } = useAuth();
    const { senaraiPelajar, senaraiKelas: rawKelas, senaraiGuru, syncing } = useAdminData();
    const [loading, setLoading] = useState(false);
    const [dateRange, setDateRange] = useState({
        startDate: new Date(new Date().getFullYear(), new Date().getMonth(), 1),
        endDate: new Date()
    });
    const [showDatePicker, setShowDatePicker] = useState(false);
    const [senaraiTasmik, setSenaraiTasmik] = useState<any[]>([]);
    const [senaraiKehadiran, setSenaraiKehadiran] = useState<any[]>([]);

    const formatDateForInput = (date: Date) => {
        return date.toISOString().split('T')[0];
    };

    const handleDateChange = (type: 'start' | 'end', value: string) => {
        const newDate = new Date(value);
        if (!isNaN(newDate.getTime())) {
            setDateRange(prev => ({
                ...prev,
                [type === 'start' ? 'startDate' : 'endDate']: newDate
            }));
        }
    };

    const fetchData = async () => {
        setLoading(true);
        try {
            const parseFirestoreDate = (val: any) => {
                if (!val) return new Date();
                if (typeof val.toDate === 'function') return val.toDate();
                if (val.seconds) return new Date(val.seconds * 1000);
                const d = new Date(val);
                return isNaN(d.getTime()) ? new Date() : d;
            };

            const tasmikSnap = await getDocs(collection(db, "rekod_tasmik"));
            const allTasmik = tasmikSnap.docs.map(doc => {
                const data = doc.data();
                const rawDate = data.tarikh || data.tarikhMasa || data.createdAt;
                return { id: doc.id, ...data, date: parseFirestoreDate(rawDate) } as any;
            }).sort((a, b) => b.date.getTime() - a.date.getTime());

            const kehadiranSnap = await getDocs(collection(db, "kehadiran"));
            const allKehadiran = kehadiranSnap.docs.map(doc => {
                const data = doc.data();
                return {
                    id: doc.id,
                    ...data,
                    date: parseFirestoreDate(data.tarikh)
                } as any;
            });

            setSenaraiTasmik(allTasmik);
            setSenaraiKehadiran(allKehadiran);
        } catch (error) {
            console.error("Error fetching report data:", error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchData();
    }, []);

    const stats = useMemo(() => {
        const filteredTasmik = senaraiTasmik.filter(t => {
            const d = new Date(t.date);
            d.setHours(0, 0, 0, 0);
            const start = new Date(dateRange.startDate); start.setHours(0, 0, 0, 0);
            const end = new Date(dateRange.endDate); end.setHours(23, 59, 59, 999);
            return d >= start && d <= end;
        });

        const filteredKehadiran = senaraiKehadiran.filter(k => {
            const d = new Date(k.date);
            d.setHours(0, 0, 0, 0);
            const start = new Date(dateRange.startDate); start.setHours(0, 0, 0, 0);
            const end = new Date(dateRange.endDate); end.setHours(23, 59, 59, 999);
            return d >= start && d <= end;
        });

        const idsWithJuz30FromProfile = senaraiPelajar.filter(p => (parseInt(p.juzukSelesai) || 0) >= 30).map(p => p.id);
        const idsWithJuz30FromRecords = senaraiTasmik.filter(t => (parseInt(t.juzuk) || 0) >= 30).map(t => t.pelajarId);
        const khatamCount = new Set([...idsWithJuz30FromProfile, ...idsWithJuz30FromRecords]).size;

        let mumtazCount = 0;
        let jayyidCount = 0;
        let bimbinganCount = 0;

        filteredTasmik.forEach(record => {
            const gred = (record.gred || 'C').toUpperCase();
            if (gred === 'A') mumtazCount++;
            else if (gred === 'B') jayyidCount++;
            else bimbinganCount++;
        });

        const totalHadir = filteredKehadiran.filter(k => k.status === "hadir").length;
        const avgKehadiran = filteredKehadiran.length > 0 ? (totalHadir / filteredKehadiran.length) * 100 : 0;

        const totalHalaman = filteredTasmik.reduce((acc, curr) => acc + (parseFloat(curr.halaman) || 0), 0);
        const avgHafalanValue = filteredTasmik.length > 0 ? (totalHalaman / filteredTasmik.length) : 0;

        const monthlyData = Array(12).fill(0);
        const currentYear = new Date().getFullYear();

        filteredTasmik.forEach(t => {
            const tDate = t.date instanceof Date ? t.date : new Date(t.date);
            if (tDate.getFullYear() === currentYear) {
                monthlyData[tDate.getMonth()]++;
            }
        });

        return {
            totalAlQuran: khatamCount,
            avgHafalan: parseFloat(avgHafalanValue.toFixed(1)),
            kehadiran: Math.round(avgKehadiran),
            totalPelajar: senaraiPelajar.length,
            mumtazCount,
            jayyidCount,
            bimbinganCount,
            totalSessions: filteredTasmik.length,
            monthlyData
        };
    }, [senaraiTasmik, senaraiKehadiran, senaraiPelajar, dateRange]);

    const senaraiKelasFiltered = useMemo(() => {
        const gData: Record<string, any> = {};
        senaraiGuru.forEach(g => { gData[g.id] = g; });

        return rawKelas.map(kelas => {
            const studentsInClass = senaraiPelajar.filter(p => p.kelasId === kelas.id || p.kelas === kelas.nama);
            const count = studentsInClass.length;

            let totalProgress = 0;
            studentsInClass.forEach(pelajar => {
                const latestRecord = senaraiTasmik.find(t => t.pelajarId === pelajar.id);
                const currentJuzuk = latestRecord?.juzuk || pelajar.juzukSelesai || 0;
                const studentProgress = (parseInt(currentJuzuk) / 30) * 100;
                totalProgress += Math.min(studentProgress, 100);
            });

            const averageProgress = count > 0 ? Math.round(totalProgress / count) : 0;

            return {
                ...kelas,
                pelajarCount: count,
                progress: averageProgress,
                guruData: gData[kelas.guruId] || { nama: kelas.guru || "Tiada Guru", photoURL: null }
            };
        }).sort((a, b) => b.progress - a.progress);
    }, [rawKelas, senaraiPelajar, senaraiGuru, senaraiTasmik]);

    const handleExportPDF = () => {
        const doc = new jsPDF();
        doc.setFontSize(22);
        doc.setTextColor(5, 150, 105);
        doc.text("LAPORAN ANALITIK TASMIK PRO", 105, 20, { align: "center" });

        doc.setFontSize(10);
        doc.setTextColor(100, 116, 139);
        doc.text(`Dicetak pada: ${new Date().toLocaleDateString("ms-MY")} | Oleh: ${user?.displayName || "Admin"}`, 105, 28, { align: "center" });
        doc.text(`Periode Laporan: ${dateRange.startDate.toLocaleDateString("ms-MY")} - ${dateRange.endDate.toLocaleDateString("ms-MY")}`, 105, 33, { align: "center" });

        doc.setDrawColor(241, 245, 249);
        doc.setFillColor(248, 250, 252);
        doc.roundedRect(14, 35, 182, 30, 3, 3, "FD");

        doc.setFontSize(10);
        doc.setTextColor(100, 116, 139);
        doc.text("Pelajar Al-Quran", 35, 45);
        doc.text("Rata-rata Hafalan", 105, 45, { align: "center" });
        doc.text("Kehadiran Global", 175, 45, { align: "right" });

        doc.setFontSize(16);
        doc.setTextColor(15, 23, 42);
        doc.text(`${stats.totalAlQuran} Pelajar`, 35, 55);
        doc.text(`${stats.avgHafalan} Hal/Sesi`, 105, 55, { align: "center" });
        doc.text(`${stats.kehadiran}%`, 175, 55, { align: "right" });

        doc.setFontSize(14);
        doc.setTextColor(15, 23, 42);
        doc.text("Prestasi Mengikut Kelas", 14, 80);

        const tableData = senaraiKelasFiltered.map((k, i) => [
            i + 1,
            k.nama,
            k.guruData?.nama || k.guru || "-",
            k.pelajarCount,
            `${k.progress}%`
        ]);

        autoTable(doc, {
            startY: 85,
            head: [['No', 'Kelas', 'Guru Pembimbing', 'Bil. Pelajar', 'Purata Progres']],
            body: tableData,
            theme: 'grid',
            headStyles: { fillColor: [5, 150, 105], fontSize: 10 },
            styles: { fontSize: 9, cellPadding: 3 },
            columnStyles: { 0: { cellWidth: 10 }, 4: { fontStyle: 'bold', textColor: [5, 150, 105] } }
        });

        const finalY = (doc as any).lastAutoTable.finalY + 15;
        doc.setFontSize(14);
        doc.text("Ringkasan Distribusi Bulanan (Tahun Ini)", 14, finalY);

        const bulanNama = ["Januari", "Februari", "Mac", "April", "Mei", "Jun", "Julai", "Ogos", "September", "Oktober", "November", "Disember"];
        const distributionData = stats.monthlyData.map((val, idx) => [bulanNama[idx], `${val} Sesi`]);

        autoTable(doc, {
            startY: finalY + 5,
            body: distributionData,
            theme: 'plain',
            styles: { fontSize: 10 },
            columnStyles: { 0: { fontStyle: 'bold', cellWidth: 40 } }
        });

        doc.save(`Laporan_Analitik_${new Date().toISOString().split('T')[0]}.pdf`);
    };

    return (
        <div className="min-h-screen bg-[#f8fafc] dark:bg-[#0f172a] transition-colors duration-200">
            {syncing && (
                <div className="fixed top-20 right-8 z-50 flex items-center gap-3 bg-white/90 dark:bg-slate-800/90 backdrop-blur-sm px-4 py-2 rounded-xl shadow-lg border border-slate-100 dark:border-slate-700 animate-in fade-in slide-in-from-right-4 duration-300">
                    <div className="w-4 h-4 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin"></div>
                    <span className="text-xs font-bold text-slate-600 dark:text-slate-300">Mengemas kini analitik...</span>
                </div>
            )}
            {/* Header */}
            <header className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 sticky top-0 z-10 transition-colors duration-200 px-4 py-4 md:px-8 md:py-6">
                <div className="flex flex-col gap-4 max-w-7xl mx-auto">
                    <div className="lg:hidden flex items-center gap-2">
                        <div className="w-8 h-8 bg-emerald-600 rounded-lg flex items-center justify-center">
                            <span className="material-symbols-outlined text-white text-sm">menu_book</span>
                        </div>
                        <span className="font-bold text-slate-800 dark:text-white">Tasmik Pro</span>
                    </div>
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <h1 className="text-xl font-bold text-slate-800 dark:text-white tracking-tight">Laporan Tasmik</h1>
                        <div className="flex items-center gap-2 flex-wrap">

                            {/* Date Picker Button */}
                            <div className="relative">
                                <button
                                    onClick={() => setShowDatePicker(!showDatePicker)}
                                    className="flex items-center bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-2.5 whitespace-nowrap hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
                                >
                                    <span className="material-symbols-outlined text-slate-400 mr-2 text-lg md:text-xl">calendar_today</span>
                                    <span className="text-xs md:text-sm font-medium text-slate-600 dark:text-slate-300">
                                        {dateRange.startDate.toLocaleDateString('ms-MY', { day: 'numeric', month: 'short' })} - {dateRange.endDate.toLocaleDateString('ms-MY', { day: 'numeric', month: 'short' })}
                                    </span>
                                    <span className="material-symbols-outlined text-slate-400 ml-2 text-lg md:text-xl">expand_more</span>
                                </button>

                                {/* Date Input Popover */}
                                {showDatePicker && (
                                    <>
                                        <div className="fixed inset-0 z-40" onClick={() => setShowDatePicker(false)}></div>
                                        <div className="absolute top-full right-0 mt-2 p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-xl z-50 w-[280px] xs:w-[300px] animate-in fade-in zoom-in-95 duration-200 min-w-[280px]">
                                            <div className="space-y-4">
                                                <div>
                                                    <label className="text-xs font-bold text-slate-500 uppercase mb-1 block">Dari Tarikh</label>
                                                    <input
                                                        type="date"
                                                        className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-500 outline-none"
                                                        value={formatDateForInput(dateRange.startDate)}
                                                        onChange={(e) => handleDateChange('start', e.target.value)}
                                                    />
                                                </div>
                                                <div>
                                                    <label className="text-xs font-bold text-slate-500 uppercase mb-1 block">Hingga Tarikh</label>
                                                    <input
                                                        type="date"
                                                        className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-500 outline-none"
                                                        value={formatDateForInput(dateRange.endDate)}
                                                        onChange={(e) => handleDateChange('end', e.target.value)}
                                                    />
                                                </div>
                                                <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex justify-end">
                                                    <button
                                                        onClick={() => setShowDatePicker(false)}
                                                        className="text-xs font-bold text-emerald-600 hover:text-emerald-700 px-3 py-1.5 rounded-lg hover:bg-emerald-50 dark:hover:bg-emerald-900/20"
                                                    >
                                                        Selesai
                                                    </button>
                                                </div>
                                            </div>
                                        </div>
                                    </>
                                )}
                            </div>
                            <button
                                onClick={handleExportPDF}
                                className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 md:px-5 md:py-2.5 rounded-xl font-semibold flex items-center shadow-lg shadow-emerald-600/20 transition-all active:scale-95 text-xs md:text-sm whitespace-nowrap"
                            >
                                <span className="material-symbols-outlined mr-2 text-lg md:text-xl">download</span>
                                Export
                            </button>
                        </div>
                    </div>
                </div>
            </header>

            <div className="p-8 space-y-8 max-w-7xl mx-auto">
                {/* Summary Stats */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex items-center space-x-4 transition-transform hover:scale-[1.02]">
                        <div className="w-12 h-12 bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 rounded-xl flex items-center justify-center">
                            <span className="material-symbols-outlined text-2xl">verified</span>
                        </div>
                        <div>
                            <p className="text-sm font-medium text-slate-500 dark:text-slate-400">Pelajar Khatam (30 Juz)</p>
                            <h3 className="text-2xl font-bold text-slate-800 dark:text-white">{stats.totalAlQuran} Pelajar</h3>
                        </div>
                    </div>
                    <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex items-center space-x-4">
                        <div className="w-12 h-12 bg-blue-100 dark:bg-blue-900/30 text-blue-600 rounded-xl flex items-center justify-center">
                            <span className="material-symbols-outlined text-2xl">menu_book</span>
                        </div>
                        <div>
                            <p className="text-sm font-medium text-slate-500 dark:text-slate-400">Rata-rata Hafalan</p>
                            <h3 className="text-2xl font-bold text-slate-800 dark:text-white">{stats.avgHafalan} Halaman/Sesi</h3>
                        </div>
                    </div>
                    <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex items-center space-x-4">
                        <div className="w-12 h-12 bg-amber-100 dark:bg-amber-900/30 text-amber-600 rounded-xl flex items-center justify-center">
                            <span className="material-symbols-outlined text-2xl">check_circle</span>
                        </div>
                        <div>
                            <p className="text-sm font-medium text-slate-500 dark:text-slate-400">Kehadiran Keseluruhan</p>
                            <h3 className="text-2xl font-bold text-slate-800 dark:text-white">{stats.kehadiran}%</h3>
                        </div>
                    </div>
                </div>

                {/* Analytical Charts */}
                <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
                    <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
                        <div className="flex items-center justify-between mb-8">
                            <h3 className="text-lg font-bold text-slate-800 dark:text-white">Kemajuan Bulanan</h3>
                            <div className="flex items-center space-x-2">
                                <span className="w-2 h-2 bg-emerald-600 rounded-full"></span>
                                <span className="text-[10px] font-bold text-slate-500 uppercase">Tahun {new Date().getFullYear()}</span>
                            </div>
                        </div>
                        <div className="h-64 flex gap-4 uppercase relative">
                            {/* Y-Axis Labels - Sesuai dengan pembagian skala 5 segment */}
                            <div className="flex flex-col justify-between text-[10px] font-bold text-slate-400 h-[85%] mb-6 pr-2 border-r border-slate-100 dark:border-slate-800">
                                {[...Array(6)].map((_, i) => {
                                    const maxValData = Math.max(...stats.monthlyData, 10);
                                    const step = Math.ceil(maxValData / 5);
                                    const chartMax = step * 5;
                                    const label = (5 - i) * step;
                                    return <span key={i}>{label}</span>;
                                })}
                            </div>

                            {/* Chart Area with Grid Lines */}
                            <div className="flex-1 h-full flex items-end justify-between relative px-2 gap-1 uppercase">
                                {/* Horizontal Grid Lines */}
                                <div className="absolute inset-0 h-[85%] w-full flex flex-col justify-between pointer-events-none">
                                    {[...Array(6)].map((_, i) => (
                                        <div key={i} className="border-t border-slate-100 dark:border-slate-800/50 w-full"></div>
                                    ))}
                                </div>

                                {stats.monthlyData.map((val, idx) => {
                                    const bulanNama = ["Jan", "Feb", "Mac", "Apr", "Mei", "Jun", "Jul", "Ogo", "Sep", "Okt", "Nov", "Dis"];
                                    const maxValData = Math.max(...stats.monthlyData, 10);
                                    const step = Math.ceil(maxValData / 5);
                                    const chartMax = step * 5; // Skala maksimal yang digunakan di Axis Y

                                    return (
                                        <div key={idx} className="flex flex-col items-center flex-1 group relative h-full z-10">
                                            <div className="bg-emerald-100 dark:bg-emerald-900/10 w-full rounded-t-lg relative h-[85%] mb-1 flex items-end">
                                                <div
                                                    className="bg-emerald-600 w-full rounded-t-lg transition-all duration-700 ease-out"
                                                    style={{ height: `${(val / chartMax) * 100}%` }}
                                                ></div>
                                                <div className="opacity-0 group-hover:opacity-100 absolute -top-10 left-1/2 -translate-x-1/2 bg-slate-800 text-white text-[10px] px-2 py-1 rounded transition-all duration-200 whitespace-nowrap z-20 pointer-events-none shadow-xl">
                                                    {bulanNama[idx]}: {val} Sesi
                                                </div>
                                            </div>
                                            <span className="text-[9px] mt-2 text-slate-400 font-bold uppercase">{bulanNama[idx]}</span>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    </div>

                    <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
                        <h3 className="text-lg font-bold text-slate-800 dark:text-white mb-8">Distribusi Kualitas Bacaan</h3>
                        <div className="flex flex-col md:flex-row items-center justify-center md:justify-around h-64 gap-6">
                            <div className="relative w-48 h-48">
                                <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
                                    {/* Donut Chart Background */}
                                    <circle className="text-slate-200 dark:text-slate-700" cx="50" cy="50" fill="transparent" r="40" stroke="currentColor" strokeWidth="12" />

                                    {/* Donut Chart Segments */}
                                    {/* Bimbingan (Slate) */}
                                    <circle
                                        className="text-slate-400 dark:text-slate-500" cx="50" cy="50" fill="transparent" r="40" stroke="currentColor"
                                        strokeWidth="12" strokeDasharray="251.2"
                                        strokeDashoffset="0"
                                    />
                                    {/* Jayyid + Mumtaz (Amber) */}
                                    <circle
                                        className="text-amber-500" cx="50" cy="50" fill="transparent" r="40" stroke="currentColor"
                                        strokeWidth="12" strokeDasharray="251.2"
                                        strokeDashoffset={251.2 - (251.2 * ((stats.mumtazCount + stats.jayyidCount) / (stats.totalSessions || 1)))}
                                        style={{ transition: 'stroke-dashoffset 1s ease-out' }}
                                    />
                                    {/* Mumtaz (Emerald) */}
                                    <circle
                                        className="text-emerald-600" cx="50" cy="50" fill="transparent" r="40" stroke="currentColor"
                                        strokeWidth="12" strokeDasharray="251.2"
                                        strokeDashoffset={251.2 - (251.2 * (stats.mumtazCount / (stats.totalSessions || 1)))}
                                        style={{ transition: 'stroke-dashoffset 1s ease-out' }}
                                    />
                                </svg>
                                {/* Removed center text as requested */}
                            </div>
                            <div className="space-y-4">
                                <div className="flex items-center group">
                                    <div className="w-3 h-3 bg-emerald-600 rounded-full mr-3 group-hover:scale-125 transition-transform"></div>
                                    <div>
                                        <p className="text-xs font-bold text-slate-700 dark:text-slate-300">Mumtaz (A)</p>
                                        <p className="text-[10px] text-slate-500 font-medium">({Math.round((stats.mumtazCount / (stats.totalSessions || 1)) * 100)}%)</p>
                                    </div>
                                </div>
                                <div className="flex items-center group">
                                    <div className="w-3 h-3 bg-amber-500 rounded-full mr-3 group-hover:scale-125 transition-transform"></div>
                                    <div>
                                        <p className="text-xs font-bold text-slate-700 dark:text-slate-300">Jayyid (B)</p>
                                        <p className="text-[10px] text-slate-500 font-medium">({Math.round((stats.jayyidCount / (stats.totalSessions || 1)) * 100)}%)</p>
                                    </div>
                                </div>
                                <div className="flex items-center group">
                                    <div className="w-3 h-3 bg-slate-400 rounded-full mr-3 group-hover:scale-125 transition-transform"></div>
                                    <div>
                                        <p className="text-xs font-bold text-slate-700 dark:text-slate-300">Perlu Bimbingan (C)</p>
                                        <p className="text-[10px] text-slate-500 font-medium">({Math.round((stats.bimbinganCount / (stats.totalSessions || 1)) * 100)}%)</p>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Main Table */}
                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden animate-in fade-in slide-in-from-bottom-4 duration-1000">
                    <div className="px-6 py-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-white dark:bg-slate-900 sticky left-0">
                        <h3 className="text-lg font-bold text-slate-800 dark:text-white">Kelas Berprestasi Tinggi</h3>
                        <Link href="/admin/kelas" className="text-emerald-600 text-sm font-bold hover:underline">Lihat Semua</Link>
                    </div>
                    <div className="overflow-x-auto">
                        <table className="w-full text-left">
                            <thead>
                                <tr className="bg-slate-50 dark:bg-slate-800/50">
                                    <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Nama Kelas</th>
                                    <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Guru Pembimbing</th>
                                    <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Bil. Pelajar</th>
                                    <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Purata Pencapaian</th>
                                    <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider text-center">Trend</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                {senaraiKelasFiltered.slice(0, 5).map((kelas) => (
                                    <tr key={kelas.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors group">
                                        <td className="px-6 py-4">
                                            <span className="font-bold text-slate-800 dark:text-slate-200">{kelas.nama}</span>
                                        </td>
                                        <td className="px-6 py-4">
                                            <div className="flex items-center">
                                                <div className="w-7 h-7 rounded-full overflow-hidden mr-3 border border-slate-200 dark:border-slate-700 bg-slate-100 flex items-center justify-center">
                                                    {kelas.guruData?.photoURL ? (
                                                        <img src={kelas.guruData.photoURL} alt="Avatar" className="w-full h-full object-cover" />
                                                    ) : (
                                                        <span className="text-[10px] font-bold text-slate-400">{kelas.guruData?.nama?.substring(0, 2).toUpperCase()}</span>
                                                    )}
                                                </div>
                                                <span className="text-sm font-medium text-slate-600 dark:text-slate-400">{kelas.guruData?.nama || "Tiada Guru"}</span>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4 text-sm font-medium text-slate-600 dark:text-slate-400">{kelas.pelajarCount} Pelajar</td>
                                        <td className="px-6 py-4">
                                            <div className="flex items-center space-x-3">
                                                <div className="flex-1 h-2 bg-slate-100 dark:bg-slate-800 rounded-full max-w-[100px]">
                                                    <div
                                                        className="bg-emerald-600 h-full rounded-full transition-all duration-1000 ease-out"
                                                        style={{ width: `${kelas.progress}%` }}
                                                    ></div>
                                                </div>
                                                <span className="text-sm font-bold text-emerald-600">{kelas.progress}%</span>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4 text-center">
                                            <span className={`material-symbols-outlined ${kelas.progress > 70 ? 'text-emerald-500' : 'text-slate-400'}`}>
                                                {kelas.progress > 70 ? 'trending_up' : (kelas.progress > 40 ? 'trending_flat' : 'trending_down')}
                                            </span>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        </div>
    );
}

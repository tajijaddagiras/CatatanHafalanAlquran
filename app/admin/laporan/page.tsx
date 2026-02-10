"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { db } from "@/lib/firebase";
import { useAuth } from "@/contexts/AuthContext";
import { useAdminData } from "@/contexts/AdminDataContext";
import { useSidebar } from "@/contexts/SidebarContext";
import { Badge } from "@/components/ui";
import { cn } from "@/lib/utils";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

export default function LaporanPage() {
    const { user } = useAuth();
    const {
        senaraiPelajar,
        senaraiKelas: rawKelas,
        senaraiGuru,
        senaraiTasmik,
        senaraiKehadiran,
        syncing,
        tetapan
    } = useAdminData();
    const { toggleSidebar } = useSidebar();
    const [dateRange, setDateRange] = useState({
        startDate: new Date(new Date().getFullYear(), new Date().getMonth(), 1),
        endDate: new Date()
    });
    const [showDatePicker, setShowDatePicker] = useState(false);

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

    // Data now comes from AdminDataContext for instant navigation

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

        // --- Perbaikan Kelestarian Data Khatam ---
        const idsWithJuz30FromProfile = senaraiPelajar.filter(p => (parseInt(p.juzukSelesai) || 0) >= 30).map(p => p.id);
        const idsWithJuz30FromRecords = senaraiTasmik.filter(t => (parseInt(t.juzuk) || 0) >= 30).map(t => t.pelajarId);
        const khatamCount = new Set([...idsWithJuz30FromProfile, ...idsWithJuz30FromRecords]).size;

        // --- Perbaikan Distribusi Gred ---
        const formatGred = tetapan?.formatGred || 'abc';
        let gradeStats = {
            primary: { count: 0, label: "Mumtaz", color: "text-emerald-600", bg: "bg-emerald-600", stroke: "text-emerald-500" },
            secondary: { count: 0, label: "Jayyid Jiddan", color: "text-amber-500", bg: "bg-amber-500", stroke: "text-amber-500" },
            tertiary: { count: 0, label: "Jayyid", color: "text-slate-400", bg: "bg-slate-400", stroke: "text-slate-400" }
        };

        if (formatGred === 'ike') {
            gradeStats.primary.label = "Inovatif";
            gradeStats.secondary.label = "Kreatif";
            gradeStats.tertiary.label = "Efektif";
        }

        filteredTasmik.forEach(record => {
            const g = (record.gred || '').toUpperCase();
            if (g === 'A') gradeStats.primary.count++;
            else if (g === 'B') gradeStats.secondary.count++;
            else gradeStats.tertiary.count++;
        });

        // --- Perbaikan Index Khatam ---
        const totalPelajar = senaraiPelajar.length;
        const khatamCountStats = khatamCount;
        const khatamPercent = totalPelajar > 0 ? Math.round((khatamCountStats / totalPelajar) * 100) : 0;

        // --- Senarai Prestasi Individu ---
        const senaraiPrestasi = senaraiPelajar.map(p => {
            const latest = senaraiTasmik.find(t => t.pelajarId === p.id);
            const juzuk = parseInt(latest?.juzuk || p.juzukSelesai || 0);
            const progres = Math.min(Math.round((juzuk / 30) * 100), 100);
            return { ...p, juzuk, progres };
        }).sort((a, b) => b.juzuk - a.juzuk);

        // --- Perbaikan Kehadiran (Tasmik = Hadir) ---
        // Pelajar dianggap hadir jika ada di koleksi kehadiran 'hadir' OR melakukan tasmik pada hari itu
        const uniqueHadirDays = new Set();

        // Dari koleksi kehadiran
        filteredKehadiran.forEach(k => {
            if (k.status === "hadir") {
                const dateKey = `${k.pelajarId}_${new Date(k.date).toDateString()}`;
                uniqueHadirDays.add(dateKey);
            }
        });

        // Dari koleksi tasmik (melakukan tasmik berati hadir)
        filteredTasmik.forEach(t => {
            const dateKey = `${t.pelajarId}_${new Date(t.date).toDateString()}`;
            uniqueHadirDays.add(dateKey);
        });

        // Purata kehadiran berdasarkan jumlah hari tasmik/kehadiran yang direkodkan vs jumlah hari unik dalam range
        // Untuk memudahkan, kita guna formula: Jumlah pelajar hadir (tasmik/absensi) / (Jumlah Pelajar * Hari Unik)
        // Namun UI mengharapkan percentage sederhana. Mari gunakan pendekatan yang selaras dengan data:
        const totalPossibleAttendance = senaraiPelajar.length > 0 ? (filteredKehadiran.length > 0 ? filteredKehadiran.length : filteredTasmik.length) : 1;
        const actualAttendance = uniqueHadirDays.size;
        const avgKehadiran = totalPossibleAttendance > 0 ? (actualAttendance / totalPossibleAttendance) * 100 : 0;

        // --- Perbaikan Jumlah Halaman ---
        const totalHafalanValue = filteredTasmik.reduce((acc, curr) => {
            // Check for iqraHalaman first, then halaman (legacy/future), then parse from ayat string if necessary
            let val = parseFloat(curr.iqraHalaman) || parseFloat(curr.halaman) || 0;

            // Jika masih 0 dan jenis bacaan Al-Quran, mungkin kita boleh kira beza ayat? 
            // Tapi user minta "halaman", mari fokus pada field halaman dulu.
            return acc + val;
        }, 0);

        const monthlyData = Array(12).fill(0);
        const currentYear = new Date().getFullYear();

        filteredTasmik.forEach(t => {
            const tDate = t.date instanceof Date ? t.date : new Date(t.date);
            if (tDate.getFullYear() === currentYear) {
                monthlyData[tDate.getMonth()]++;
            }
        });

        // --- Rumusan Bacaan Tasmik (Tahun vs Gred vs Tahap) ---
        const rumusanBacaan: Record<string, any> = {};
        const tahunList = ["1", "2", "3", "4", "5", "6"];

        tahunList.forEach(thn => {
            rumusanBacaan[thn] = {
                'Inovatif': Array(12).fill(0), // 6 Iqra + 6 Juz Blocks
                'Kreatif': Array(12).fill(0),
                'Efektif': Array(12).fill(0),
                'Keseluruhan': Array(12).fill(0)
            };
        });

        senaraiPelajar.forEach(p => {
            const tahun = p.tahun || "";
            if (!rumusanBacaan[tahun]) return;

            const latest = senaraiTasmik.find(t => t.pelajarId === p.id);
            const gred = (latest?.gred || p.lastGred || "C").toUpperCase();

            let gKey = 'Efektif';
            if (gred === 'A') gKey = 'Inovatif';
            else if (gred === 'B') gKey = 'Kreatif';

            let colIdx = -1;
            const isIqra = !latest ? (p.tahapSemasa?.startsWith("Iqra") || true) : (latest.jenisBacaan === "iqra");

            if (isIqra) {
                const jilid = latest?.iqraJilid || parseInt(p.tahapSemasa?.replace(/\D/g, '') || "1");
                colIdx = Math.min(Math.max(jilid - 1, 0), 5); // 0-5
            } else {
                const juz = latest?.juzuk || p.lastJuzuk || p.juzukSelesai || 1;
                if (juz <= 5) colIdx = 6;
                else if (juz <= 10) colIdx = 7;
                else if (juz <= 15) colIdx = 8;
                else if (juz <= 20) colIdx = 9;
                else if (juz <= 25) colIdx = 10;
                else colIdx = 11;
            }

            if (colIdx !== -1) {
                rumusanBacaan[tahun][gKey][colIdx]++;
                rumusanBacaan[tahun]['Keseluruhan'][colIdx]++;
            }
        });

        return {
            totalAlQuran: khatamCount,
            totalHafalan: parseFloat(totalHafalanValue.toFixed(1)),
            kehadiran: Math.min(Math.round(avgKehadiran), 100),
            totalPelajar,
            khatamCountStats,
            khatamPercent,
            gradeStats,
            totalSessions: filteredTasmik.length,
            monthlyData,
            senaraiPrestasi,
            rumusanBacaan
        };
    }, [senaraiTasmik, senaraiKehadiran, senaraiPelajar, dateRange, tetapan]);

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
        // Use Landscape orientation to fit many columns
        const doc = new jsPDF({ orientation: 'l', unit: 'mm', format: 'a4' });

        // --- 1. Header Section ---
        doc.setFontSize(22);
        doc.setTextColor(5, 150, 105);
        doc.setFont("helvetica", "bold");
        doc.text("LAPORAN ANALITIK TASMIK PRO", 14, 20);

        doc.setFontSize(10);
        doc.setTextColor(100, 116, 139);
        doc.setFont("helvetica", "normal");
        doc.text(`Dicetak pada: ${new Date().toLocaleDateString("ms-MY")} | Oleh: ${user?.displayName || "Admin"}`, 14, 28);
        doc.text(`Periode Laporan: ${dateRange.startDate.toLocaleDateString("ms-MY")} - ${dateRange.endDate.toLocaleDateString("ms-MY")}`, 14, 33);

        // --- 2. Summary Stats Section ---
        doc.setDrawColor(241, 245, 249);
        doc.setFillColor(248, 250, 252);
        doc.roundedRect(14, 38, 269, 25, 3, 3, "FD");

        doc.setFontSize(9);
        doc.setTextColor(100, 116, 139);
        doc.text("Khatam / Al-Quran", 35, 46);
        doc.text("Jumlah Halaman", 105, 46, { align: "center" });
        doc.text("Total Sesi Tasmik", 175, 46, { align: "center" });
        doc.text("Kehadiran Global", 245, 46, { align: "right" });

        doc.setFontSize(14);
        doc.setTextColor(15, 23, 42);
        doc.setFont("helvetica", "bold");
        doc.text(`${stats.totalAlQuran} Pelajar`, 35, 54);
        doc.text(`${stats.totalHafalan} Halaman`, 105, 54, { align: "center" });
        doc.text(`${stats.totalSessions} Sesi`, 175, 54, { align: "center" });
        doc.text(`${stats.kehadiran}%`, 245, 54, { align: "right" });

        // --- 3. Rumusan Bacaan Tasmik (The Main Matrix) ---
        doc.setFontSize(14);
        doc.setTextColor(15, 23, 42);
        doc.text("Rumusan Bacaan Tasmik", 14, 75);

        const tableHead = [['KELAS', 'IQRA 1', 'IQRA 2', 'IQRA 3', 'IQRA 4', 'IQRA 5', 'IQRA 6', 'JUZ 1-5', 'JUZ 6-10', 'JUZ 11-15', 'JUZ 16-20', 'JUZ 21-25', 'JUZ 26-30']];
        const tableBody: any[] = [];

        const tahunLabels: Record<string, string> = {
            "1": "TAHUN SATU", "2": "TAHUN DUA", "3": "TAHUN TIGA",
            "4": "TAHUN EMPAT", "5": "TAHUN LIMA", "6": "TAHUN ENAM"
        };

        const formatValue = (v: number) => v === 0 ? "-" : v.toString();

        ["1", "2", "3", "4", "5", "6"].forEach(thn => {
            const data = stats.rumusanBacaan[thn];
            // Check if any data exists for this year
            const totalInYear = data.Keseluruhan.reduce((a: number, b: number) => a + b, 0);
            if (totalInYear === 0) return;

            // Section Header (Year Name)
            tableBody.push([{ content: tahunLabels[thn], colSpan: 13, styles: { fillColor: [248, 250, 252], fontStyle: 'bold', textColor: [15, 23, 42] } }]);

            // Grades Rows
            ['Inovatif', 'Kreatif', 'Efektif'].forEach(gKey => {
                tableBody.push([
                    { content: gKey, styles: { textColor: gKey === 'Inovatif' ? [16, 185, 129] : (gKey === 'Kreatif' ? [59, 130, 246] : [100, 116, 139]), fontStyle: 'bold' } },
                    ...data[gKey].map(formatValue)
                ]);
            });

            // Overall Row for the year
            tableBody.push([
                { content: 'KESELURUHAN', styles: { textColor: [185, 28, 28], fontStyle: 'bold' } },
                ...data.Keseluruhan.map((v: number) => ({ content: formatValue(v), styles: { fontStyle: 'bold', textColor: [185, 28, 28] } }))
            ]);
        });

        autoTable(doc, {
            startY: 80,
            head: tableHead,
            body: tableBody,
            theme: 'grid',
            headStyles: { fillColor: [248, 250, 252], textColor: [15, 23, 42], fontSize: 8, fontStyle: 'bold', halign: 'center' },
            styles: { fontSize: 8, cellPadding: 2, halign: 'center' },
            columnStyles: { 0: { halign: 'left', cellWidth: 35 } },
            margin: { left: 14, right: 14 }
        });

        // --- 4. Prestasi Mengikut Kelas (Secondary Table) ---
        const finalY = (doc as any).lastAutoTable.finalY + 15;
        if (finalY < 180) { // Only if there's space on same page
            doc.setFontSize(14);
            doc.setTextColor(15, 23, 42);
            doc.setFont("helvetica", "bold");
            doc.text("Prestasi Mengikut Kelas", 14, finalY);

            const classTableData = senaraiKelasFiltered.map((k, i) => [
                i + 1,
                k.nama,
                k.guruData?.nama || k.guru || "-",
                k.pelajarCount,
                `${k.progress}%`
            ]);

            autoTable(doc, {
                startY: finalY + 5,
                head: [['No', 'Kelas', 'Guru Pembimbing', 'Bil. Pelajar', 'Purata Progres']],
                body: classTableData,
                theme: 'grid',
                headStyles: { fillColor: [5, 150, 105], fontSize: 9 },
                styles: { fontSize: 8, cellPadding: 2.5 },
                columnStyles: { 0: { cellWidth: 10 }, 4: { fontStyle: 'bold', textColor: [5, 150, 105] } }
            });
        }

        doc.save(`Laporan_Analitik_Pro_${new Date().toISOString().split('T')[0]}.pdf`);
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
            <header className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 sticky top-0 z-40 transition-colors duration-200 px-4 py-3 md:px-8 md:py-4">
                <div className="flex flex-col gap-4 max-w-7xl mx-auto">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div className="flex items-center gap-4">
                            <button
                                onClick={toggleSidebar}
                                className="lg:hidden p-2 -ml-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
                            >
                                <span className="material-icons-round text-2xl">menu</span>
                            </button>
                            <div>
                                <h1 className="text-xl font-bold text-slate-800 dark:text-white tracking-tight">Laporan Tasmik</h1>
                                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Analisis pencapaian tasmik bulanan</p>
                            </div>
                        </div>

                    </div>
                </div>
            </header>

            <div className="p-8 space-y-8 max-w-7xl mx-auto">
                {/* Summary Stats */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6">
                    <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex items-center space-x-4 transition-transform hover:scale-[1.02]">
                        <div className="w-12 h-12 bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 rounded-xl flex items-center justify-center">
                            <span className="material-symbols-outlined text-2xl">verified</span>
                        </div>
                        <div>
                            <p className="text-2xl font-bold text-slate-900 dark:text-white">{stats.totalAlQuran}</p>
                            <p className="text-xs text-slate-500 font-medium">Pelajar Khatam</p>
                        </div>
                    </div>

                    <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex items-center space-x-4 transition-transform hover:scale-[1.02]">
                        <div className="w-12 h-12 bg-blue-100 dark:bg-blue-900/30 text-blue-600 rounded-xl flex items-center justify-center">
                            <span className="material-symbols-outlined text-2xl">menu_book</span>
                        </div>
                        <div>
                            <p className="text-2xl font-bold text-slate-900 dark:text-white">{stats.totalHafalan}</p>
                            <p className="text-xs text-slate-500 font-medium">Jumlah Halaman</p>
                        </div>
                    </div>

                    <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex items-center space-x-4 transition-transform hover:scale-[1.02]">
                        <div className="w-12 h-12 bg-purple-100 dark:bg-purple-900/30 text-purple-600 rounded-xl flex items-center justify-center">
                            <span className="material-symbols-outlined text-2xl">history_edu</span>
                        </div>
                        <div>
                            <p className="text-2xl font-bold text-slate-900 dark:text-white">{stats.totalSessions}</p>
                            <p className="text-xs text-slate-500 font-medium">Total Rekod</p>
                        </div>
                    </div>

                    <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex items-center space-x-4 transition-transform hover:scale-[1.02]">
                        <div className="w-12 h-12 bg-amber-100 dark:bg-amber-900/30 text-amber-600 rounded-xl flex items-center justify-center">
                            <span className="material-symbols-outlined text-2xl">event_available</span>
                        </div>
                        <div>
                            <p className="text-2xl font-bold text-slate-900 dark:text-white">{stats.kehadiran}%</p>
                            <p className="text-xs text-slate-500 font-medium">Kehadiran</p>
                        </div>
                    </div>
                </div>

                <div className="flex flex-col md:flex-row items-center justify-end gap-4">
                    <div className="flex items-center gap-2 w-full md:w-auto">
                        {/* Date Picker Button */}
                        <div className="relative flex-1 md:flex-none">
                            <button
                                onClick={() => setShowDatePicker(!showDatePicker)}
                                className="w-full md:w-auto flex items-center justify-center bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-2.5 whitespace-nowrap hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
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
                                    <div className="absolute top-full left-0 right-0 md:left-auto md:right-0 mt-2 p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-xl z-50 w-full md:w-[300px] animate-in fade-in zoom-in-95 duration-200 min-w-[280px]">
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
                            className="flex-1 md:flex-none justify-center bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 md:px-5 md:py-2.5 rounded-xl font-semibold flex items-center shadow-lg shadow-emerald-600/20 transition-all active:scale-95 text-xs md:text-sm whitespace-nowrap"
                        >
                            <span className="material-symbols-outlined mr-2 text-lg md:text-xl">download</span>
                            Export
                        </button>
                    </div>
                </div>

                {/* Analytical Charts */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
                        <div className="flex items-center justify-between mb-8">
                            <h3 className="text-lg font-bold text-slate-800 dark:text-white">Kemajuan Bulanan</h3>
                            <div className="flex items-center space-x-2">
                                <span className="w-2 h-2 bg-emerald-600 rounded-full"></span>
                                <span className="text-[10px] font-bold text-slate-500 uppercase">Tahun {new Date().getFullYear()}</span>
                            </div>
                        </div>
                        <div className="h-64 flex gap-0 uppercase relative overflow-x-auto pb-4">
                            {/* Y-Axis Labels - Sesuai dengan pembagian skala 5 segment */}
                            <div className="flex flex-col justify-between text-[10px] font-bold text-slate-400 h-[85%] mb-6 pr-1 border-r border-slate-100 dark:border-slate-800 sticky left-0 bg-white dark:bg-slate-900 z-30">
                                {[...Array(6)].map((_, i) => {
                                    const maxValData = Math.max(...stats.monthlyData, 10);
                                    const step = Math.ceil(maxValData / 5);
                                    const chartMax = step * 5;
                                    const label = (5 - i) * step;
                                    return <span key={i}>{label}</span>;
                                })}
                            </div>

                            {/* Chart Area with Grid Lines */}
                            <div className="flex-1 h-full flex items-end justify-between relative pr-2 gap-1 uppercase min-w-[500px]">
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
                        <div className="flex flex-col items-center justify-center h-auto gap-6 py-4">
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
                                    {/* Jayyid + Mumtaz (Amber) - or Secondary + Primary */}
                                    <circle
                                        className={stats.gradeStats.secondary.color} cx="50" cy="50" fill="transparent" r="40" stroke="currentColor"
                                        strokeWidth="12" strokeDasharray="251.2"
                                        strokeDashoffset={251.2 - (251.2 * ((stats.gradeStats.primary.count + stats.gradeStats.secondary.count) / (stats.totalSessions || 1)))}
                                        style={{ transition: 'stroke-dashoffset 1s ease-out' }}
                                    />
                                    {/* Mumtaz (Emerald) - or Primary */}
                                    <circle
                                        className={stats.gradeStats.primary.color} cx="50" cy="50" fill="transparent" r="40" stroke="currentColor"
                                        strokeWidth="12" strokeDasharray="251.2"
                                        strokeDashoffset={251.2 - (251.2 * (stats.gradeStats.primary.count / (stats.totalSessions || 1)))}
                                        style={{ transition: 'stroke-dashoffset 1s ease-out' }}
                                    />
                                </svg>
                                {/* Removed center text as requested */}
                            </div>
                            <div className="flex flex-wrap items-center justify-center gap-4 w-full px-2">
                                <div className="flex items-center group bg-slate-50 dark:bg-slate-800/50 px-3 py-1.5 rounded-lg border border-slate-100 dark:border-slate-800">
                                    <div className={`w-3 h-3 ${stats.gradeStats.primary.bg} rounded-full mr-2 group-hover:scale-125 transition-transform`}></div>
                                    <div className="flex items-baseline gap-1.5">
                                        <p className="text-xs font-bold text-slate-700 dark:text-slate-300">{stats.gradeStats.primary.label}</p>
                                        <p className="text-[10px] text-slate-500 font-medium">({Math.round((stats.gradeStats.primary.count / (stats.totalSessions || 1)) * 100)}%)</p>
                                    </div>
                                </div>
                                {stats.gradeStats.secondary.label && (
                                    <div className="flex items-center group bg-slate-50 dark:bg-slate-800/50 px-3 py-1.5 rounded-lg border border-slate-100 dark:border-slate-800">
                                        <div className={`w-3 h-3 ${stats.gradeStats.secondary.bg} rounded-full mr-2 group-hover:scale-125 transition-transform`}></div>
                                        <div className="flex items-baseline gap-1.5">
                                            <p className="text-xs font-bold text-slate-700 dark:text-slate-300">{stats.gradeStats.secondary.label}</p>
                                            <p className="text-[10px] text-slate-500 font-medium">({Math.round((stats.gradeStats.secondary.count / (stats.totalSessions || 1)) * 100)}%)</p>
                                        </div>
                                    </div>
                                )}
                                <div className="flex items-center group bg-slate-50 dark:bg-slate-800/50 px-3 py-1.5 rounded-lg border border-slate-100 dark:border-slate-800">
                                    <div className={`w-3 h-3 ${stats.gradeStats.tertiary.bg} rounded-full mr-2 group-hover:scale-125 transition-transform`}></div>
                                    <div className="flex items-baseline gap-1.5">
                                        <p className="text-xs font-bold text-slate-700 dark:text-slate-300">{stats.gradeStats.tertiary.label}</p>
                                        <p className="text-[10px] text-slate-500 font-medium">({Math.round((stats.gradeStats.tertiary.count / (stats.totalSessions || 1)) * 100)}%)</p>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Index Khatam Chart */}
                    <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col">
                        <div className="flex items-center justify-between mb-8">
                            <h3 className="text-lg font-bold text-slate-800 dark:text-white">Index Khatam</h3>
                            <div className="flex items-center space-x-2">
                                <span className="w-2 h-2 bg-blue-600 rounded-full"></span>
                                <span className="text-[10px] font-bold text-slate-500 uppercase">Peratusan Global</span>
                            </div>
                        </div>

                        <div className="flex-1 flex flex-col items-center justify-center">
                            <div className="relative w-40 h-40 mb-6 transition-transform hover:scale-110 duration-500">
                                <svg className="w-full h-full transform -rotate-90 group" viewBox="0 0 100 100">
                                    <circle className="text-slate-100 dark:text-slate-800" cx="50" cy="50" fill="transparent" r="40" stroke="currentColor" strokeWidth="14" />
                                    <circle
                                        className="text-blue-500 transition-all duration-1000 ease-out"
                                        cx="50" cy="50" fill="transparent" r="40" stroke="currentColor"
                                        strokeWidth="14"
                                        strokeDasharray="251.2"
                                        strokeDashoffset={251.2 - (251.2 * stats.khatamPercent) / 100}
                                        strokeLinecap="round"
                                    />
                                </svg>
                                <div className="absolute inset-0 flex flex-col items-center justify-center">
                                    <span className="text-3xl font-black text-slate-800 dark:text-white leading-none">{stats.khatamPercent}%</span>
                                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">Khatam</span>
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-4 w-full px-2">
                                <div className="bg-slate-50 dark:bg-slate-800/50 p-3 rounded-xl border border-slate-100 dark:border-slate-800 text-center">
                                    <p className="text-lg font-black text-emerald-600">{stats.khatamCountStats}</p>
                                    <p className="text-[10px] font-bold text-slate-500 uppercase">Sudah</p>
                                </div>
                                <div className="bg-slate-50 dark:bg-slate-800/50 p-3 rounded-xl border border-slate-100 dark:border-slate-800 text-center">
                                    <p className="text-lg font-black text-slate-400">{stats.totalPelajar - stats.khatamCountStats}</p>
                                    <p className="text-[10px] font-bold text-slate-500 uppercase">Belum</p>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Performance Table Section */}
                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden border-t-4 border-t-emerald-500">
                    <div className="p-6 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/50 dark:bg-slate-800/50">
                        <div>
                            <h3 className="text-lg font-bold text-slate-800 dark:text-white">Senarai Prestasi Individu</h3>
                            <p className="text-xs text-slate-500">Ranking pelajar berdasarkan juzuk terakhir</p>
                        </div>
                        <Badge variant="outline" className="bg-white dark:bg-slate-900">{stats.totalPelajar} Pelajar</Badge>
                    </div>
                    <div className="overflow-x-auto max-h-[500px] overflow-y-auto">
                        <table className="w-full text-left">
                            <thead className="bg-white dark:bg-slate-900 sticky top-0 z-10">
                                <tr>
                                    <th className="px-6 py-4 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Nama Pelajar</th>
                                    <th className="px-6 py-4 text-[10px] font-bold text-slate-400 uppercase tracking-widest text-center">Tahun</th>
                                    <th className="px-6 py-4 text-[10px] font-bold text-slate-400 uppercase tracking-widest text-center">Juzuk</th>
                                    <th className="px-6 py-4 text-[10px] font-bold text-slate-400 uppercase tracking-widest text-center">Status</th>
                                    <th className="px-6 py-4 text-[10px] font-bold text-slate-400 uppercase tracking-widest text-right">Kemajuan</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                {stats.senaraiPrestasi.slice(0, 50).map((p, idx) => (
                                    <tr key={p.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/30 transition-colors group">
                                        <td className="px-6 py-4">
                                            <div className="flex items-center gap-3">
                                                <div className="w-8 h-8 rounded-lg bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 flex items-center justify-center font-bold text-xs">
                                                    {idx + 1}
                                                </div>
                                                <div>
                                                    <p className="font-bold text-slate-800 dark:text-slate-200 text-sm line-clamp-1">{p.nama}</p>
                                                    <p className="text-[10px] text-slate-400 font-medium">{p.kelas || "Tiada Kelas"}</p>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4 text-center">
                                            <span className="text-xs font-bold text-slate-500 px-2 py-1 bg-slate-100 dark:bg-slate-800 rounded-md">Tahun {p.tahun}</span>
                                        </td>
                                        <td className="px-6 py-4 text-center">
                                            <span className="text-sm font-black text-slate-700 dark:text-slate-300">{p.juzuk}</span>
                                        </td>
                                        <td className="px-6 py-4 text-center">
                                            {p.progres >= 100 ? (
                                                <Badge variant="success" size="xs">Khatam</Badge>
                                            ) : p.juzuk > 15 ? (
                                                <Badge variant="info" size="xs">Lancar</Badge>
                                            ) : (
                                                <Badge variant="warning" size="xs">Berusaha</Badge>
                                            )}
                                        </td>
                                        <td className="px-6 py-4 text-right">
                                            <div className="flex items-center justify-end gap-3">
                                                <div className="hidden sm:block w-20 h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                                                    <div
                                                        className="h-full bg-emerald-500 rounded-full transition-all duration-1000"
                                                        style={{ width: `${p.progres}%` }}
                                                    ></div>
                                                </div>
                                                <span className="text-[10px] font-black text-slate-600 w-8">{p.progres}%</span>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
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

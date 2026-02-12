"use client";

import React, { useState, useEffect, useMemo } from "react";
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

        // --- Perbaikan Logika Khatam (Manual Checkbox) ---
        const khatamCount = senaraiPelajar.filter(p => p.isKhatam === true).length;

        // --- Perbaikan Logika Penguasaan (Iqra 4 - Al-Quran Juz 30) ---
        const masteryCount = senaraiPelajar.filter(p => {
            if (p.isKhatam) return false; // Bukan penguasaan jika sudah khatam
            const tahap = p.tahapSemasa || "";
            if (tahap === "Al-Quran") return true;
            if (tahap.includes("Iqra'")) {
                const jilid = parseInt(tahap.split(" ")[1]) || 0;
                return jilid >= 4;
            }
            return false;
        }).length;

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
        const khatamPercent = totalPelajar > 0 ? Math.round((khatamCount / totalPelajar) * 100) : 0;
        const masteryPercent = totalPelajar > 0 ? Math.round((masteryCount / totalPelajar) * 100) : 0;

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

        // --- Rumusan Bacaan Tasmik (Tahun vs Kelas vs Tahap) ---
        const rumusanBacaan: Record<string, any> = {};
        const tahunList = ["1", "2", "3", "4", "5", "6"];

        tahunList.forEach(thn => {
            rumusanBacaan[thn] = {
                'Keseluruhan': Array(12).fill(0)
            };
            // Pre-populate with classes belonging to this year
            rawKelas.forEach(k => {
                const classYear = k.tahun || k.nama?.split(" ")[0] || ""; // Handle year detection from name if missing
                if (classYear === thn || (thn === "1" && k.nama?.toLowerCase().includes("satu"))) {
                    rumusanBacaan[thn][k.nama] = Array(12).fill(0);
                }
            });
        });

        senaraiPelajar.forEach(p => {
            const tahun = p.tahun || "";
            if (!rumusanBacaan[tahun]) return;

            const latest = senaraiTasmik.find(t => t.pelajarId === p.id);
            const className = p.kelas || "";

            // Ensure class exists in the matrix for this year
            if (className && !rumusanBacaan[tahun][className]) {
                rumusanBacaan[tahun][className] = Array(12).fill(0);
            }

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
                if (className) {
                    rumusanBacaan[tahun][className][colIdx]++;
                }
                rumusanBacaan[tahun]['Keseluruhan'][colIdx]++;
            }
        });

        return {
            khatamCount,
            totalHafalan: parseFloat(totalHafalanValue.toFixed(1)),
            kehadiran: Math.min(Math.round(avgKehadiran), 100),
            totalPelajar,
            khatamPercent,
            masteryCount,
            masteryPercent,
            gradeStats,
            totalSessions: filteredTasmik.length,
            monthlyData,
            senaraiPrestasi,
            rumusanBacaan,
            totalKelas: rawKelas.length
        };
    }, [senaraiTasmik, senaraiKehadiran, senaraiPelajar, dateRange, tetapan, rawKelas]);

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
        doc.text(`${stats.khatamCount} Pelajar`, 35, 54);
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

            // Class Rows
            const classNames = Object.keys(data).filter(k => k !== 'Keseluruhan').sort();
            classNames.forEach(className => {
                tableBody.push([
                    { content: className, styles: { textColor: [59, 130, 246], fontStyle: 'bold' } },
                    ...data[className].map(formatValue)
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
                            <span className="material-symbols-outlined text-2xl">groups</span>
                        </div>
                        <div>
                            <p className="text-2xl font-bold text-slate-900 dark:text-white">{stats.totalPelajar}</p>
                            <p className="text-xs text-slate-500 font-medium">Jumlah Murid</p>
                        </div>
                    </div>

                    <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex items-center space-x-4 transition-transform hover:scale-[1.02]">
                        <div className="w-12 h-12 bg-blue-100 dark:bg-blue-900/30 text-blue-600 rounded-xl flex items-center justify-center">
                            <span className="material-symbols-outlined text-2xl">meeting_room</span>
                        </div>
                        <div>
                            <p className="text-2xl font-bold text-slate-900 dark:text-white">{stats.totalKelas}</p>
                            <p className="text-xs text-slate-500 font-medium">Jumlah Kelas</p>
                        </div>
                    </div>

                    <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex items-center space-x-4 transition-transform hover:scale-[1.02]">
                        <div className="w-12 h-12 bg-purple-100 dark:bg-purple-900/30 text-purple-600 rounded-xl flex items-center justify-center">
                            <span className="material-symbols-outlined text-2xl">auto_awesome</span>
                        </div>
                        <div>
                            <p className="text-2xl font-bold text-slate-900 dark:text-white">{stats.masteryPercent}%</p>
                            <p className="text-xs text-slate-500 font-medium">Penguasaan (Iqra 4 - J30)</p>
                        </div>
                    </div>

                    <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex items-center space-x-4 transition-transform hover:scale-[1.02]">
                        <div className="w-12 h-12 bg-amber-100 dark:bg-amber-900/30 text-amber-600 rounded-xl flex items-center justify-center">
                            <span className="material-symbols-outlined text-2xl">verified</span>
                        </div>
                        <div>
                            <p className="text-2xl font-bold text-slate-900 dark:text-white">{stats.khatamPercent}%</p>
                            <p className="text-xs text-slate-500 font-medium">Peratusan Khatam</p>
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

                {/* Rumusan Bacaan Tasmik (Matrix) */}
                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden border-t-4 border-t-emerald-500 animate-in fade-in slide-in-from-bottom-4 duration-700">
                    <div className="p-6 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/50 dark:bg-slate-800/50">
                        <div>
                            <h3 className="text-lg font-bold text-slate-800 dark:text-white">Rumusan Bacaan Tasmik (Laporan Analitik)</h3>
                            <p className="text-xs text-slate-500">Statistik penguasaan mengikut tahun, tahap dan kualiti gred</p>
                        </div>
                    </div>
                    <div className="overflow-x-auto">
                        <table className="w-full text-[10px] md:text-xs border-collapse border border-slate-900 dark:border-slate-200">
                            <thead>
                                <tr className="bg-slate-200 dark:bg-slate-800">
                                    <th className="px-4 py-4 font-black text-slate-900 dark:text-white uppercase tracking-wider text-left border-r border-b border-slate-900 dark:border-slate-200 sticky left-0 bg-slate-200 dark:bg-slate-800 z-20">Kelas / Tahap</th>
                                    {['IQRA 1', 'IQRA 2', 'IQRA 3', 'IQRA 4', 'IQRA 5', 'IQRA 6', 'JUZ 1-5', 'JUZ 6-10', 'JUZ 11-15', 'JUZ 16-20', 'JUZ 21-25', 'JUZ 26-30'].map(h => (
                                        <th key={h} className="px-2 py-4 font-black text-slate-900 dark:text-white uppercase tracking-wider text-center min-w-[60px] border-r border-b border-slate-900 dark:border-slate-200 last:border-r-0">{h}</th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-900 dark:divide-slate-200">
                                {["1", "2", "3", "4", "5", "6"].map(thn => {
                                    const data = stats.rumusanBacaan[thn];
                                    const classNames = Object.keys(data).filter(k => k !== 'Keseluruhan').sort();
                                    const totalInYear = data.Keseluruhan.reduce((a: number, b: number) => a + b, 0);
                                    if (totalInYear === 0 && classNames.length === 0) return null;

                                    const tahunLabels: Record<string, string> = {
                                        "1": "TAHUN SATU", "2": "TAHUN DUA", "3": "TAHUN TIGA",
                                        "4": "TAHUN EMPAT", "5": "TAHUN LIMA", "6": "TAHUN ENAM"
                                    };

                                    return (
                                        <React.Fragment key={thn}>
                                            <tr className="bg-slate-300 dark:bg-slate-700">
                                                <td className="px-4 py-2.5 font-black text-slate-900 dark:text-white tracking-[0.2em] bg-slate-300 dark:bg-slate-700 sticky left-0 z-10 border-y border-r border-slate-900 dark:border-slate-200 min-w-[150px] whitespace-nowrap">
                                                    <div className="flex items-center gap-2">
                                                        <span className="w-2 h-5 bg-slate-900 dark:bg-emerald-400 rounded-full"></span>
                                                        {tahunLabels[thn]}
                                                    </div>
                                                </td>
                                                <td colSpan={13} className="bg-slate-300 dark:bg-slate-700 border-y border-slate-900 dark:border-slate-200"></td>
                                            </tr>
                                            {classNames.map(className => (
                                                <tr key={className} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors group">
                                                    <td className="px-4 py-3 font-black border-r border-b border-slate-900 dark:border-slate-200 sticky left-0 bg-white dark:bg-slate-900 group-hover:bg-slate-50 dark:group-hover:bg-slate-800/40 z-10 shadow-[2px_0_5px_rgba(0,0,0,0.05)] text-slate-800 dark:text-white uppercase">
                                                        <div className="flex items-center gap-2">
                                                            <div className="w-2 h-2 rounded-full bg-blue-500"></div>
                                                            {className}
                                                        </div>
                                                    </td>
                                                    {data[className].map((val: number, idx: number) => (
                                                        <td key={idx} className={cn(
                                                            "px-2 py-3 text-center transition-all border-r border-b border-slate-900 dark:border-slate-200 last:border-r-0",
                                                            val > 0 ? "font-black text-slate-900 dark:text-white bg-emerald-50/30 dark:bg-emerald-900/10" : "text-slate-300 dark:text-slate-700 font-light"
                                                        )}>
                                                            {val === 0 ? "-" : val}
                                                        </td>
                                                    ))}
                                                </tr>
                                            ))}
                                            <tr className="bg-slate-100 dark:bg-slate-800 border-b-4 border-slate-900 dark:border-slate-200">
                                                <td className="px-4 py-3 font-black text-red-700 dark:text-red-400 border-r border-b border-slate-900 dark:border-slate-200 sticky left-0 bg-slate-100 dark:bg-slate-800 z-10 shadow-[2px_0_5px_rgba(0,0,0,0.05)]">
                                                    JUMLAH
                                                </td>
                                                {data.Keseluruhan.map((val: number, idx: number) => (
                                                    <td key={idx} className={cn(
                                                        "px-2 py-3 text-center font-black border-r border-b border-slate-900 dark:border-slate-200 last:border-r-0",
                                                        val > 0 ? "text-red-700 dark:text-red-400 bg-red-50/50 dark:bg-red-900/20" : "text-slate-300 dark:text-slate-700"
                                                    )}>
                                                        {val === 0 ? "-" : val}
                                                    </td>
                                                ))}
                                            </tr>
                                        </React.Fragment>
                                    );
                                })}
                            </tbody>
                        </table>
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

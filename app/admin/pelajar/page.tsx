"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { collection, getDocs, addDoc, serverTimestamp, doc, updateDoc, deleteDoc, query, where, orderBy, limit, writeBatch } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/contexts/AuthContext";
import { useAdminData } from "@/contexts/AdminDataContext";
import { useSidebar } from "@/contexts/SidebarContext";
import { SURAH_LIST } from "@/lib/constants";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

export default function PengurusanPelajarPage() {
    const { user } = useAuth();
    const {
        senaraiPelajar: rawPelajar,
        senaraiKelas,
        senaraiIbuBapa,
        senaraiTasmik,
        syncing
    } = useAdminData();
    const { toggleSidebar } = useSidebar();
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [searchQuery, setSearchQuery] = useState("");
    const [filterKelas, setFilterKelas] = useState("");
    const [filterTahun, setFilterTahun] = useState("Semua");
    const [showAddModal, setShowAddModal] = useState(false);
    const [showEditModal, setShowEditModal] = useState(false);
    const [showBulkModal, setShowBulkModal] = useState(false);
    const [selectedPelajar, setSelectedPelajar] = useState<any>(null);
    const [csvFile, setCsvFile] = useState<File | null>(null);
    const [formData, setFormData] = useState({
        nama: "",
        ic: "",
        kelasId: "",
        namaKelas: "",
        ibuBapaId: "",
        namaPenjaga: "",
        telefonPenjaga: "",
        emailPenjaga: "",
        jantina: "Lelaki",
        tahapSemasa: "Iqra 1",
        tahun: "",
        surah: "",
        ayat: "",
        juzuk: ""
    });

    // Prepare Options
    const kelasOptions = [
        { value: "", label: "Semua Kelas" },
        ...senaraiKelas.map(k => ({ value: k.id, label: k.nama }))
    ];

    const ibuBapaOptions: { value: string; label: string; originalData?: any }[] = [
        { value: "", label: "Pilih Akaun Penjaga (Jika Ada)" },
        ...senaraiIbuBapa.map(u => ({
            value: u.id,
            label: `${u.nama} (${u.email})`,
            originalData: u
        }))
    ];

    // Enrichment (Sync with current global lists - Dynamic Tasmik Progress)
    const senaraiPelajar = rawPelajar.map(p => {
        // Cari data kelas asli
        const kelasObj = senaraiKelas.find(k => k.id === p.kelasId);

        // Cari rekod tasmik terbaru untuk kemajuan paling tepat
        const latestTasmik = senaraiTasmik.find(t => t.pelajarId === p.id);

        let tahap = p.tahapSemasa || "Iqra' 1";
        let surah = p.lastSurah || "";
        let ayat = p.lastAyat || "";
        let juzuk = p.lastJuzuk || p.juzukSelesai || 0;

        if (latestTasmik) {
            tahap = latestTasmik.jenisBacaan === "iqra" ? `Iqra' ${latestTasmik.iqraJilid}` : "Al-Quran";
            surah = latestTasmik.surahNama || latestTasmik.surah || "";
            ayat = latestTasmik.ayat || "";
            juzuk = latestTasmik.juzuk || 0;
        }

        return {
            ...p,
            kelas: kelasObj ? kelasObj.nama : p.kelas,
            tahapSemasa: tahap,
            lastSurah: surah,
            lastAyat: ayat,
            lastJuzuk: juzuk,
            kehadiran: p.kehadiran || 0
        };
    });

    const handleParentSelect = (e: React.ChangeEvent<HTMLSelectElement>) => {
        const selectedId = e.target.value;
        if (!selectedId) {
            setFormData(prev => ({
                ...prev,
                ibuBapaId: "",
                namaPenjaga: "",
                telefonPenjaga: "",
                emailPenjaga: ""
            }));
            return;
        }

        const selectedOption = ibuBapaOptions.find(opt => opt.value === selectedId);
        if (selectedOption && selectedOption.originalData) {
            const userData = selectedOption.originalData;
            setFormData(prev => ({
                ...prev,
                ibuBapaId: selectedId,
                namaPenjaga: userData.nama || "",
                telefonPenjaga: userData.telefon || "",
                emailPenjaga: userData.email || ""
            }));
        }
    };

    const handleAddPelajar = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!formData.nama || !formData.kelasId) {
            alert("Sila isi sekurang-kurangnya nama dan kelas pelajar.");
            return;
        }

        setSaving(true);
        try {
            await addDoc(collection(db, "pelajar"), {
                nama: formData.nama,
                ic: formData.ic,
                kelasId: formData.kelasId,
                kelas: formData.namaKelas,
                ibuBapaId: formData.ibuBapaId,
                namaPenjaga: formData.namaPenjaga,
                telefonPenjaga: formData.telefonPenjaga,
                emailPenjaga: formData.emailPenjaga,
                jantina: formData.jantina,
                tahun: formData.tahun,
                tahapSemasa: formData.tahapSemasa,
                lastSurah: formData.surah,
                lastAyat: formData.ayat,
                juzukSelesai: parseInt(formData.juzuk) || 0,
                lastJuzuk: parseInt(formData.juzuk) || 0,
                status: "aktif",
                kehadiran: 100, // Default for new students
                createdAt: serverTimestamp()
            });

            resetForm();
            setShowAddModal(false);
        } catch (error) {
            console.error("Error saving pelajar:", error);
            alert("Gagal menyimpan data pelajar.");
        } finally {
            setSaving(false);
        }
    };

    const handleUpdatePelajar = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedPelajar) return;
        if (!formData.nama || !formData.kelasId) {
            alert("Sila isi nama dan pilih kelas pelajar.");
            return;
        }

        setSaving(true);
        try {
            await updateDoc(doc(db, "pelajar", selectedPelajar.id), {
                nama: formData.nama,
                ic: formData.ic,
                kelasId: formData.kelasId,
                kelas: formData.namaKelas,
                ibuBapaId: formData.ibuBapaId,
                namaPenjaga: formData.namaPenjaga,
                telefonPenjaga: formData.telefonPenjaga,
                emailPenjaga: formData.emailPenjaga,
                jantina: formData.jantina,
                tahun: formData.tahun,
                tahapSemasa: formData.tahapSemasa,
                lastSurah: formData.surah,
                lastAyat: formData.ayat,
                juzukSelesai: parseInt(formData.juzuk) || 0,
                lastJuzuk: parseInt(formData.juzuk) || 0
            });

            setShowEditModal(false);
            setSelectedPelajar(null);
            resetForm();
            alert("Biodata pelajar berjaya dikemas kini!");
        } catch (error) {
            console.error("Error updating pelajar:", error);
            alert("Gagal mengemas kini data pelajar.");
        } finally {
            setSaving(false);
        }
    };

    const handleDeletePelajar = async (id: string, nama: string) => {
        if (!window.confirm(`Adakah anda pasti ingin menghapus pelajar "${nama}"? Semua rekod tasmik dan kehadiran pelajar ini juga akan dihapus secara kekal.`)) {
            return;
        }

        try {
            // 1. Cari dan hapus semua rekod tasmik pelajar ini
            const qTasmik = query(collection(db, "rekod_tasmik"), where("pelajarId", "==", id));
            const tasmikSnap = await getDocs(qTasmik);
            const deleteTasmikPromises = tasmikSnap.docs.map(doc => deleteDoc(doc.ref));

            // 2. Cari dan hapus semua rekod kehadiran pelajar ini
            const qKehadiran = query(collection(db, "kehadiran"), where("pelajarId", "==", id));
            const kehadiranSnap = await getDocs(qKehadiran);
            const deleteKehadiranPromises = kehadiranSnap.docs.map(doc => deleteDoc(doc.ref));

            // Jalankan semua proses pemadaman
            await Promise.all([...deleteTasmikPromises, ...deleteKehadiranPromises]);

            // 3. Hapus data pelajar
            await deleteDoc(doc(db, "pelajar", id));

            alert("Pelajar, rekod tasmik, dan data kehadiran berjaya dihapus.");
        } catch (error) {
            console.error("Error deleting pelajar:", error);
            alert("Gagal menghapus pelajar.");
        }
    };

    const handleBulkUpload = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!csvFile) return;

        setSaving(true);
        const reader = new FileReader();
        reader.onload = async (event) => {
            const text = event.target?.result as string;
            const lines = text.split("\n");
            const headers = lines[0].split(",").map(h => h.trim().toLowerCase());

            const batch = writeBatch(db);
            let count = 0;

            for (let i = 1; i < lines.length; i++) {
                if (!lines[i].trim()) continue;
                const values = lines[i].split(",").map(v => v.trim());
                const data: any = {
                    status: "aktif",
                    kehadiran: 100,
                    createdAt: serverTimestamp(),
                    tahapSemasa: "Iqra 1",
                    juzukSelesai: 0,
                    lastJuzuk: 0
                };

                headers.forEach((header, index) => {
                    if (header === "nama") data.nama = values[index];
                    if (header === "ic") data.ic = values[index];
                    if (header === "jantina") data.jantina = values[index];
                    if (header === "kelas") {
                        const kelasObj = senaraiKelas.find(k => k.nama.toLowerCase() === values[index].toLowerCase());
                        if (kelasObj) {
                            data.kelasId = kelasObj.id;
                            data.kelas = kelasObj.nama;
                        } else {
                            data.kelas = values[index];
                        }
                    }
                });

                if (data.nama) {
                    const newDocRef = doc(collection(db, "pelajar"));
                    batch.set(newDocRef, data);
                    count++;
                }
            }

            try {
                await batch.commit();
                alert(`${count} pelajar berjaya dimuat naik!`);
                setShowBulkModal(false);
                setCsvFile(null);
            } catch (error) {
                console.error("Error bulk uploading:", error);
                alert("Gagal memuat naik data. Sila pastikan format CSV betul.");
            } finally {
                setSaving(false);
            }
        };
        reader.readAsText(csvFile);
    };

    const generatePDF = (selectedKelasId: string) => {
        const kelas = senaraiKelas.find(k => k.id === selectedKelasId);
        if (!kelas) return;

        const students = filteredPelajar.filter(p => p.kelasId === selectedKelasId);
        if (students.length === 0) {
            alert("Tiada pelajar dalam kelas ini untuk dijana PDF.");
            return;
        }

        const doc = new jsPDF();
        doc.text(`Senarai Pelajar: ${kelas.nama}`, 14, 15);
        doc.setFontSize(10);
        doc.text(`Tarikh Jana: ${new Date().toLocaleDateString('ms-MY')}`, 14, 22);

        const tableData = students.map((p, index) => [
            index + 1,
            p.nama,
            p.ic || "-",
            p.jantina,
            p.tahapSemasa,
            `${p.lastSurah || "-"} (${p.lastAyat || "-"})`,
            p.lastJuzuk || p.juzukSelesai || "0"
        ]);

        autoTable(doc, {
            startY: 30,
            head: [['No', 'Nama', 'IC/ID', 'Jantina', 'Tahap', 'Surah Terkini', 'Juzuk']],
            body: tableData,
            theme: 'grid',
            headStyles: { fillColor: [16, 185, 129] }
        });

        doc.save(`Senarai_Pelajar_${kelas.nama.replace(/\s+/g, '_')}.pdf`);
    };

    const resetForm = () => {
        setFormData({
            nama: "",
            ic: "",
            kelasId: "",
            namaKelas: "",
            ibuBapaId: "",
            namaPenjaga: "",
            telefonPenjaga: "",
            emailPenjaga: "",
            jantina: "Lelaki",
            tahapSemasa: "Iqra 1",
            tahun: "",
            surah: "",
            ayat: "",
            juzuk: ""
        });
    };

    const openEditModal = (pelajar: any) => {
        setSelectedPelajar(pelajar);
        setFormData({
            nama: pelajar.nama || "",
            ic: pelajar.ic || "",
            kelasId: pelajar.kelasId || "",
            namaKelas: pelajar.kelas || "",
            ibuBapaId: pelajar.ibuBapaId || "",
            namaPenjaga: pelajar.namaPenjaga || "",
            telefonPenjaga: pelajar.telefonPenjaga || "",
            emailPenjaga: pelajar.emailPenjaga || "",
            jantina: pelajar.jantina || "Lelaki",
            tahapSemasa: pelajar.tahapSemasa || "Iqra 1",
            tahun: pelajar.tahun || "",
            surah: pelajar.lastSurah || "",
            ayat: pelajar.lastAyat || "",
            juzuk: pelajar.lastJuzuk || pelajar.juzukSelesai || ""
        });
        setShowEditModal(true);
    };

    const filteredPelajar = senaraiPelajar.filter(pelajar => {
        const matchSearch = (pelajar.nama || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
            (pelajar.ic || "").toLowerCase().includes(searchQuery.toLowerCase());
        const matchKelas = filterKelas === "" || pelajar.kelasId === filterKelas;

        // Logika Deteksi Tahun: Prioritaskan field 'tahun' jika ada, jika tidak ambil angka pertama dari nama kelas
        // Contoh: "1 Al-Farabi" -> "1", "Tahun 2 Biru" -> "2"
        const studentYear = pelajar.tahun || (() => {
            const classStr = (pelajar.kelas || "").trim();
            const firstDigitMatch = classStr.match(/\d/);
            return firstDigitMatch ? firstDigitMatch[0] : null;
        })();

        const matchTahun = filterTahun === "Semua" || studentYear === filterTahun;

        return matchSearch && matchKelas && matchTahun;
    });

    return (
        <div className="min-h-screen">
            {/* Header / Breadcrumbs */}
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
                                <h1 className="text-xl font-bold text-slate-800 dark:text-white tracking-tight line-clamp-1">Pengurusan Pelajar</h1>
                                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Pantau dan urus data pelajar</p>
                            </div>
                        </div>

                    </div>
                </div>
            </header>

            <div className="p-8 space-y-6 max-w-7xl mx-auto animate-fade-in">
                {/* Year Tabs */}
                <div className="flex flex-col md:flex-row items-center justify-between gap-4">
                    {/* Action Buttons (Top on Mobile, Right on Desktop) */}
                    <div className="flex items-center gap-2 w-full md:w-auto order-1 md:order-2">
                        <button
                            onClick={() => setShowBulkModal(true)}
                            className="flex-1 md:flex-none bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 px-4 py-2 md:px-5 md:py-2.5 rounded-xl font-semibold flex items-center justify-center transition-all text-sm whitespace-nowrap"
                        >
                            <span className="material-symbols-outlined mr-2 text-lg">upload_file</span>
                            Bulk Upload
                        </button>
                        <button
                            onClick={() => { resetForm(); setShowAddModal(true); }}
                            className="flex-1 md:flex-none bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 md:px-5 md:py-2.5 rounded-xl font-semibold flex items-center justify-center shadow-lg shadow-emerald-600/20 transition-all text-sm whitespace-nowrap"
                        >
                            <span className="material-symbols-outlined mr-2 text-lg md:text-xl">person_add</span>
                            Tambah
                        </button>
                    </div>

                    {/* Year Tabs (Bottom on Mobile, Left on Desktop) */}
                    <div className="flex overflow-x-auto pb-2 gap-2 no-scrollbar w-full md:w-auto order-2 md:order-1">
                        {["Semua", "1", "2", "3", "4", "5", "6"].map((tahun) => (
                            <button
                                key={tahun}
                                onClick={() => setFilterTahun(tahun)}
                                className={`px-6 py-2 rounded-full text-sm font-bold whitespace-nowrap transition-all ${filterTahun === tahun
                                    ? "bg-emerald-600 text-white shadow-lg shadow-emerald-600/20"
                                    : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-800 hover:border-emerald-500"
                                    }`}
                            >
                                {tahun === "Semua" ? "Semua Tahun" : `Tahun ${tahun}`}
                            </button>
                        ))}
                    </div>
                </div>
                {/* Search & Filter Section */}
                <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-wrap gap-4 items-center">
                    <div className="flex-1 min-w-[300px] relative">
                        <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">search</span>
                        <input
                            type="text"
                            placeholder="Cari nama pelajar atau ID..."
                            className="w-full pl-10 pr-4 py-2.5 bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 rounded-xl text-sm focus:ring-emerald-500 focus:border-emerald-500 transition-all"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                        />
                    </div>
                    <div className="flex items-center gap-3">
                        <select
                            className="bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 rounded-xl text-sm focus:ring-emerald-500 focus:border-emerald-500 py-2.5 px-4 min-w-[140px] appearance-none cursor-pointer"
                            value={filterKelas}
                            onChange={(e) => setFilterKelas(e.target.value)}
                        >
                            {kelasOptions.map(opt => (
                                <option key={opt.value} value={opt.value}>{opt.label}</option>
                            ))}
                        </select>
                        {filterKelas && (
                            <button
                                onClick={() => generatePDF(filterKelas)}
                                className="flex items-center gap-2 bg-red-50 text-red-600 hover:bg-red-100 px-4 py-2.5 rounded-xl text-sm font-bold transition-all border border-red-100"
                            >
                                <span className="material-symbols-outlined text-lg">picture_as_pdf</span>
                                Jana PDF
                            </button>
                        )}
                    </div>
                </div>

                <div className="relative">
                    {syncing && (
                        <div className="fixed top-20 right-8 z-50 flex items-center gap-3 bg-white/90 dark:bg-slate-800/90 backdrop-blur-sm px-4 py-2 rounded-xl shadow-lg border border-slate-100 dark:border-slate-700 animate-in fade-in slide-in-from-right-4 duration-300">
                            <div className="w-4 h-4 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin"></div>
                            <span className="text-xs font-bold text-slate-600 dark:text-slate-300">Mengemas kini...</span>
                        </div>
                    )}
                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden transition-all duration-200">
                        <div className="overflow-x-auto">
                            <table className="w-full text-left border-collapse">
                                <thead>
                                    <tr className="bg-slate-50 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-800">
                                        <th className="px-6 py-4 text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider text-center">Nama Pelajar</th>
                                        <th className="px-6 py-4 text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider text-center">Kelas</th>
                                        <th className="px-6 py-4 text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider text-center">Tahap Semasa</th>
                                        <th className="px-6 py-4 text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider text-center">Kehadiran (Bulan Ini)</th>
                                        <th className="px-6 py-4 text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider text-center">Tindakan</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                    {filteredPelajar.map((pelajar) => (
                                        <tr key={pelajar.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors">
                                            <td className="px-6 py-4">
                                                <div className="flex items-center space-x-3">
                                                    <div className="w-10 h-10 rounded-full overflow-hidden bg-slate-100 dark:bg-slate-800 ring-2 ring-slate-50 dark:ring-slate-700">
                                                        <div className="w-full h-full flex items-center justify-center text-slate-500 font-bold uppercase">
                                                            {pelajar.nama?.substring(0, 2) || "P"}
                                                        </div>
                                                    </div>
                                                    <div>
                                                        <p className="font-semibold text-slate-800 dark:text-white leading-none">{pelajar.nama || "Tanpa Nama"}</p>
                                                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">ID: {pelajar.ic || "TIADA ID"}</p>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-6 py-4 text-center">
                                                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300">
                                                    {pelajar.kelas || "Tiada Kelas"}
                                                </span>
                                            </td>
                                            <td className="px-6 py-4">
                                                <div className="flex flex-col items-center justify-center space-y-1">
                                                    {pelajar.tahapSemasa?.startsWith("Iqra") ? (
                                                        <>
                                                            <div className="flex items-center space-x-2">
                                                                <div className="w-2 h-2 rounded-full bg-blue-500"></div>
                                                                <span className="text-sm font-bold text-slate-800 dark:text-white">
                                                                    {pelajar.tahapSemasa}
                                                                </span>
                                                            </div>
                                                            <p className="text-[11px] text-slate-500 dark:text-slate-400">Tahap Permulaan</p>
                                                        </>
                                                    ) : (
                                                        <>
                                                            <div className="flex items-center space-x-2">
                                                                <div className={`w-2 h-2 rounded-full ${pelajar.lastSurah ? 'bg-emerald-500' : 'bg-amber-500'}`}></div>
                                                                <span className="text-sm font-bold text-slate-800 dark:text-white">
                                                                    {pelajar.lastSurah || "Belum Bermula"}
                                                                </span>
                                                            </div>
                                                            <div className="flex items-center space-x-3 text-[11px] text-slate-500 dark:text-slate-400">
                                                                <span className="flex items-center">
                                                                    <span className="material-symbols-outlined text-[14px] mr-1">menu_book</span>
                                                                    Ayat: {pelajar.lastAyat || "-"}
                                                                </span>
                                                                <span className="flex items-center">
                                                                    <span className="material-symbols-outlined text-[14px] mr-1">bookmark</span>
                                                                    Juzuk: {pelajar.lastJuzuk || pelajar.juzukSelesai || "-"}
                                                                </span>
                                                            </div>
                                                        </>
                                                    )}
                                                </div>
                                            </td>
                                            <td className="px-6 py-4 text-center">
                                                <span className={`px-3 py-1 rounded-lg text-xs font-bold ${(pelajar.kehadiran || 0) >= 90 ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300' :
                                                    (pelajar.kehadiran || 0) >= 70 ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300' :
                                                        'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300'
                                                    }`}>
                                                    {pelajar.kehadiran || 0}%
                                                </span>
                                            </td>
                                            <td className="px-6 py-4 text-center">
                                                <div className="flex items-center justify-center space-x-2">
                                                    <button
                                                        onClick={() => openEditModal(pelajar)}
                                                        className="p-2 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-900/20 rounded-lg transition-all"
                                                        title="Kemaskini"
                                                    >
                                                        <span className="material-symbols-outlined text-xl">edit_square</span>
                                                    </button>
                                                    <button
                                                        onClick={() => handleDeletePelajar(pelajar.id, pelajar.nama)}
                                                        className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-all"
                                                        title="Hapus"
                                                    >
                                                        <span className="material-symbols-outlined text-xl">delete</span>
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                        <div className="px-6 py-4 bg-slate-50 dark:bg-slate-800/30 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between">
                            <p className="text-sm text-slate-500 dark:text-slate-400">
                                Menunjukkan <span className="font-medium text-slate-900 dark:text-white">1</span> hingga <span className="font-medium text-slate-900 dark:text-white">{filteredPelajar.length}</span> daripada <span className="font-medium text-slate-900 dark:text-white">{senaraiPelajar.length}</span> pelajar
                            </p>
                            <div className="flex items-center space-x-2">
                                <button className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:bg-white dark:hover:bg-slate-800 disabled:opacity-50" disabled>
                                    <span className="material-symbols-outlined text-sm">chevron_left</span>
                                </button>
                                <button className="px-3 py-1 rounded-lg bg-emerald-600 text-white text-sm font-medium">1</button>
                                <button className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:bg-white dark:hover:bg-slate-800">
                                    <span className="material-symbols-outlined text-sm">chevron_right</span>
                                </button>
                            </div>
                        </div>
                    </div>

                    {/* Add/Edit Modal */}
                    {
                        (showAddModal || showEditModal) && (
                            <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 sm:p-6 overflow-y-auto">
                                <div className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm" onClick={() => { setShowAddModal(false); setShowEditModal(false); }}></div>
                                <div className="bg-white dark:bg-slate-900 w-full max-w-lg sm:max-w-xl rounded-2xl shadow-2xl relative z-10 overflow-hidden animate-in zoom-in duration-200 flex flex-col max-h-[90vh]">
                                    <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between shrink-0">
                                        <h3 className="text-xl font-bold text-slate-800 dark:text-white">
                                            {showAddModal ? "Tambah Pelajar Baru" : "Edit Maklumat Pelajar"}
                                        </h3>
                                        <button className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full transition-colors" onClick={() => { setShowAddModal(false); setShowEditModal(false); }}>
                                            <span className="material-symbols-outlined text-slate-500">close</span>
                                        </button>
                                    </div>
                                    <div className="overflow-y-auto p-6">
                                        <form onSubmit={showAddModal ? handleAddPelajar : handleUpdatePelajar} className="space-y-5">
                                            <div>
                                                <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">Nama Penuh Pelajar</label>
                                                <input
                                                    className="w-full bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 rounded-xl py-2.5 px-4 text-sm focus:ring-emerald-500 focus:border-emerald-500 transition-all"
                                                    placeholder="Masukkan nama penuh seperti dalam MyKid"
                                                    type="text"
                                                    value={formData.nama}
                                                    onChange={(e) => setFormData({ ...formData, nama: e.target.value })}
                                                    required
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">ID Pelajar / No. MyKid</label>
                                                <input
                                                    className="w-full bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 rounded-xl py-2.5 px-4 text-sm focus:ring-emerald-500 focus:border-emerald-500 transition-all"
                                                    placeholder="Contoh: 140512101234"
                                                    type="text"
                                                    value={formData.ic}
                                                    onChange={(e) => setFormData({ ...formData, ic: e.target.value })}
                                                />
                                            </div>
                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                                <div>
                                                    <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">Jantina</label>
                                                    <div className="flex items-center space-x-6 py-2.5">
                                                        <label className="inline-flex items-center cursor-pointer">
                                                            <input
                                                                className="w-4 h-4 text-emerald-600 border-slate-300 focus:ring-emerald-500"
                                                                name="jantina"
                                                                type="radio"
                                                                checked={formData.jantina === "Lelaki"}
                                                                onChange={() => setFormData({ ...formData, jantina: "Lelaki" })}
                                                            />
                                                            <span className="ml-2 text-sm text-slate-600 dark:text-slate-400">Lelaki</span>
                                                        </label>
                                                        <label className="inline-flex items-center cursor-pointer">
                                                            <input
                                                                className="w-4 h-4 text-emerald-600 border-slate-300 focus:ring-emerald-500"
                                                                name="jantina"
                                                                type="radio"
                                                                checked={formData.jantina === "Perempuan"}
                                                                onChange={() => setFormData({ ...formData, jantina: "Perempuan" })}
                                                            />
                                                            <span className="ml-2 text-sm text-slate-600 dark:text-slate-400">Perempuan</span>
                                                        </label>
                                                    </div>
                                                </div>
                                                <div>
                                                    <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">Kelas</label>
                                                    <select
                                                        className="w-full bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 rounded-xl py-2.5 px-4 text-sm focus:ring-emerald-500 focus:border-emerald-500 transition-all"
                                                        value={formData.kelasId}
                                                        onChange={(e) => {
                                                            const selectedOption = kelasOptions.find(opt => opt.value === e.target.value);
                                                            setFormData({
                                                                ...formData,
                                                                kelasId: e.target.value,
                                                                namaKelas: selectedOption ? selectedOption.label : ""
                                                            });
                                                        }}
                                                        required
                                                    >
                                                        <option value="">Pilih Kelas</option>
                                                        {kelasOptions.slice(1).map(opt => (
                                                            <option key={opt.value} value={opt.value}>{opt.label}</option>
                                                        ))}
                                                    </select>
                                                </div>
                                            </div>
                                            <div>
                                                <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">Tahun</label>
                                                <select
                                                    className="w-full bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 rounded-xl py-2.5 px-4 text-sm focus:ring-emerald-500 focus:border-emerald-500 transition-all"
                                                    value={formData.tahun}
                                                    onChange={(e) => setFormData({ ...formData, tahun: e.target.value })}
                                                    required
                                                >
                                                    <option value="">Pilih Tahun</option>
                                                    <option value="1">Tahun 1</option>
                                                    <option value="2">Tahun 2</option>
                                                    <option value="3">Tahun 3</option>
                                                    <option value="4">Tahun 4</option>
                                                    <option value="5">Tahun 5</option>
                                                    <option value="6">Tahun 6</option>
                                                </select>
                                            </div>
                                            <div>
                                                <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">Tahap Permulaan/Semasa</label>
                                                <select
                                                    className="w-full bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 rounded-xl py-2.5 px-4 text-sm focus:ring-emerald-500 focus:border-emerald-500 transition-all"
                                                    value={formData.tahapSemasa}
                                                    onChange={(e) => setFormData({ ...formData, tahapSemasa: e.target.value })}
                                                >
                                                    <option value="Iqra 1">Iqra 1</option>
                                                    <option value="Iqra 2">Iqra 2</option>
                                                    <option value="Iqra 3">Iqra 3</option>
                                                    <option value="Iqra 4">Iqra 4</option>
                                                    <option value="Iqra 5">Iqra 5</option>
                                                    <option value="Iqra 6">Iqra 6</option>
                                                    <option value="Al-Quran">Al-Quran</option>
                                                </select>
                                            </div>
                                            {formData.tahapSemasa === "Al-Quran" && (
                                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                                    <div>
                                                        <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">Surah Terkini</label>
                                                        <select
                                                            className="w-full bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 rounded-xl py-2.5 px-4 text-sm focus:ring-emerald-500 focus:border-emerald-500 transition-all"
                                                            value={formData.surah}
                                                            onChange={(e) => setFormData({ ...formData, surah: e.target.value })}
                                                        >
                                                            <option value="">-- Pilih Surah --</option>
                                                            {SURAH_LIST.map((s: any) => (
                                                                <option key={s.nombor} value={s.namaRumi}>{s.nombor}. {s.namaRumi}</option>
                                                            ))}
                                                        </select>
                                                    </div>
                                                    <div className="grid grid-cols-2 gap-3">
                                                        <div>
                                                            <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">Ayat</label>
                                                            <input
                                                                className="w-full bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 rounded-xl py-2.5 px-4 text-sm focus:ring-emerald-500 focus:border-emerald-500 transition-all"
                                                                placeholder="Cth: 1-5"
                                                                type="text"
                                                                value={formData.ayat}
                                                                onChange={(e) => setFormData({ ...formData, ayat: e.target.value })}
                                                            />
                                                        </div>
                                                        <div>
                                                            <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">Juzuk</label>
                                                            <input
                                                                className="w-full bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 rounded-xl py-2.5 px-4 text-sm focus:ring-emerald-500 focus:border-emerald-500 transition-all"
                                                                placeholder="1-30"
                                                                type="number"
                                                                value={formData.juzuk}
                                                                onChange={(e) => setFormData({ ...formData, juzuk: e.target.value })}
                                                            />
                                                        </div>
                                                    </div>
                                                </div>
                                            )}
                                            <hr className="border-slate-100 dark:border-slate-800" />
                                            <div>
                                                <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">Hubungkan Akaun Penjaga</label>
                                                <select
                                                    className="w-full bg-blue-50 dark:bg-blue-900/20 border-blue-100 dark:border-blue-800 rounded-xl py-2.5 px-4 text-sm focus:ring-emerald-500 focus:border-emerald-500 transition-all"
                                                    value={formData.ibuBapaId}
                                                    onChange={handleParentSelect}
                                                >
                                                    {ibuBapaOptions.map(opt => (
                                                        <option key={opt.value} value={opt.value}>{opt.label}</option>
                                                    ))}
                                                </select>
                                            </div>

                                            <div className="pt-4 flex items-center justify-end space-x-3">
                                                <button
                                                    type="button"
                                                    className="px-6 py-2.5 rounded-xl font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-all"
                                                    onClick={() => { setShowAddModal(false); setShowEditModal(false); }}
                                                    disabled={saving}
                                                >
                                                    Batal
                                                </button>
                                                <button
                                                    type="submit"
                                                    className="bg-emerald-600 hover:bg-emerald-700 text-white px-6 py-2.5 rounded-xl font-semibold shadow-lg shadow-emerald-600/20 transition-all disabled:opacity-50"
                                                    disabled={saving}
                                                >
                                                    {saving ? "Menyimpan..." : "Simpan Maklumat"}
                                                </button>
                                            </div>
                                        </form>
                                    </div>
                                </div>
                            </div>
                        )}

                    {/* Bulk Upload Modal */}
                    {showBulkModal && (
                        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
                            <div className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm" onClick={() => setShowBulkModal(false)}></div>
                            <div className="bg-white dark:bg-slate-900 w-full max-w-md rounded-2xl shadow-2xl relative z-10 overflow-hidden animate-in zoom-in duration-200">
                                <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                                    <h3 className="text-xl font-bold text-slate-800 dark:text-white">Bulk Upload Pelajar</h3>
                                    <button className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full transition-colors" onClick={() => setShowBulkModal(false)}>
                                        <span className="material-symbols-outlined text-slate-500">close</span>
                                    </button>
                                </div>
                                <form onSubmit={handleBulkUpload} className="p-6 space-y-6">
                                    <div className="bg-emerald-50 dark:bg-emerald-900/20 p-4 rounded-xl border border-emerald-100 dark:border-emerald-800">
                                        <p className="text-xs text-emerald-800 dark:text-emerald-300 font-medium">
                                            Sila muat naik fail CSV dengan header: <strong>nama, ic, jantina, kelas</strong>.
                                        </p>
                                    </div>
                                    <div className="border-2 border-dashed border-slate-200 dark:border-slate-700 rounded-2xl p-8 text-center hover:border-emerald-500 transition-all">
                                        <input
                                            type="file"
                                            accept=".csv"
                                            onChange={(e) => setCsvFile(e.target.files?.[0] || null)}
                                            className="hidden"
                                            id="csvInput"
                                        />
                                        <label htmlFor="csvInput" className="cursor-pointer">
                                            <span className="material-symbols-outlined text-4xl text-slate-400 mb-2">cloud_upload</span>
                                            <p className="text-sm font-bold text-slate-600 dark:text-slate-300">
                                                {csvFile ? csvFile.name : "Klik untuk pilih fail CSV"}
                                            </p>
                                        </label>
                                    </div>
                                    <div className="flex items-center justify-end space-x-3">
                                        <button
                                            type="button"
                                            className="px-6 py-2.5 rounded-xl font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100"
                                            onClick={() => setShowBulkModal(false)}
                                        >
                                            Batal
                                        </button>
                                        <button
                                            type="submit"
                                            className="bg-emerald-600 hover:bg-emerald-700 text-white px-6 py-2.5 rounded-xl font-semibold shadow-lg shadow-emerald-600/20 transition-all disabled:opacity-50"
                                            disabled={saving || !csvFile}
                                        >
                                            {saving ? "Memproses..." : "Muat Naik Fail"}
                                        </button>
                                    </div>
                                </form>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}

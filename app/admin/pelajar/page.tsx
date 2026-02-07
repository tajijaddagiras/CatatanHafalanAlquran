"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { collection, getDocs, addDoc, serverTimestamp, doc, updateDoc, deleteDoc, query, where, orderBy, limit } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/contexts/AuthContext";
import { useAdminData } from "@/contexts/AdminDataContext";
import { SURAH_LIST } from "@/lib/constants";

export default function PengurusanPelajarPage() {
    const { user } = useAuth();
    const { senaraiPelajar: rawPelajar, senaraiKelas, senaraiIbuBapa, syncing } = useAdminData();
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [searchQuery, setSearchQuery] = useState("");
    const [filterKelas, setFilterKelas] = useState("");
    const [showAddModal, setShowAddModal] = useState(false);
    const [showEditModal, setShowEditModal] = useState(false);
    const [selectedPelajar, setSelectedPelajar] = useState<any>(null);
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

    // Enrichment (Simplified for instant view - detailed progress can be cached on students document)
    const senaraiPelajar = rawPelajar.map(p => ({
        ...p,
        kehadiran: p.kehadiran || 0 // Assuming stats are pre-calculated or stored on student doc
    }));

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
        return matchSearch && matchKelas;
    });

    return (
        <div className="min-h-screen">
            {/* Header / Breadcrumbs */}
            <header className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 sticky top-0 z-10 transition-colors duration-200 px-4 py-4 md:px-8 md:py-6">
                <div className="flex flex-col gap-4 max-w-7xl mx-auto">
                    <div className="lg:hidden flex items-center gap-2">
                        <div className="w-8 h-8 bg-emerald-600 rounded-lg flex items-center justify-center">
                            <span className="material-symbols-outlined text-white text-sm">menu_book</span>
                        </div>
                        <span className="font-bold text-slate-800 dark:text-white">Tasmik Pro</span>
                    </div>
                    <div className="flex flex-row items-center justify-between gap-4">
                        <h1 className="text-xl font-bold text-slate-800 dark:text-white tracking-tight line-clamp-1">Pengurusan Pelajar</h1>
                        <button
                            onClick={() => { resetForm(); setShowAddModal(true); }}
                            className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 md:px-5 md:py-2.5 rounded-xl font-semibold flex items-center shadow-lg shadow-emerald-600/20 transition-all text-sm whitespace-nowrap"
                        >
                            <span className="material-symbols-outlined mr-2 text-lg md:text-xl">person_add</span>
                            Tambah
                        </button>
                    </div>
                </div>
            </header>

            <div className="p-8 space-y-6 max-w-7xl mx-auto animate-fade-in">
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
                            <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 overflow-y-auto">
                                <div className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm" onClick={() => { setShowAddModal(false); setShowEditModal(false); }}></div>
                                <div className="bg-white dark:bg-slate-900 w-full max-w-xl rounded-2xl shadow-2xl relative z-10 overflow-hidden animate-in zoom-in duration-200">
                                    <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                                        <h3 className="text-xl font-bold text-slate-800 dark:text-white">
                                            {showAddModal ? "Tambah Pelajar Baru" : "Edit Maklumat Pelajar"}
                                        </h3>
                                        <button className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full transition-colors" onClick={() => { setShowAddModal(false); setShowEditModal(false); }}>
                                            <span className="material-symbols-outlined text-slate-500">close</span>
                                        </button>
                                    </div>
                                    <form onSubmit={showAddModal ? handleAddPelajar : handleUpdatePelajar} className="p-6 space-y-5">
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
                                        <div className="grid grid-cols-2 gap-4">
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
                                        <div className="grid grid-cols-2 gap-4">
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

                                        <div className="px-6 py-5 bg-slate-50 dark:bg-slate-800/50 flex items-center justify-end space-x-3 -mx-6 -mb-6 mt-6">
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
                        )}
                </div>
            </div>
        </div>
    );
}

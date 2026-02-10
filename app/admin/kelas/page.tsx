"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { collection, getDocs, query, where, addDoc, serverTimestamp, doc, updateDoc, deleteDoc, orderBy } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/contexts/AuthContext";
import { useAdminData } from "@/contexts/AdminDataContext";
import { useSidebar } from "@/contexts/SidebarContext";

export default function PengurusanKelasPage() {
    const { user } = useAuth();
    const { senaraiKelas: rawKelas, senaraiGuru, senaraiPelajar, syncing } = useAdminData();
    const { toggleSidebar } = useSidebar();
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [searchQuery, setSearchQuery] = useState("");
    const [filterTahun, setFilterTahun] = useState("");
    const [showAddModal, setShowAddModal] = useState(false);
    const [showEditModal, setShowEditModal] = useState(false);
    const [selectedKelas, setSelectedKelas] = useState<any>(null);
    const [formData, setFormData] = useState({
        nama: "",
        guruId: "",
        guruNama: "",
        hari: "Isnin - Rabu",
        masaMula: "08:00",
        masaTamat: "10:00"
    });

    // Prepare Guru Map and Options
    const guruMap: Record<string, any> = {};
    const guruOptions = senaraiGuru.map(guru => {
        guruMap[guru.id] = guru;
        return {
            value: guru.id,
            label: guru.nama,
            photoURL: guru.photoURL
        };
    });

    // Enrich Kelas Data (Sync with current global lists)
    const senaraiKelas = rawKelas.map(kelas => {
        const studentsInClass = senaraiPelajar.filter(p => p.kelasId === kelas.id || p.kelas === kelas.nama);
        const count = studentsInClass.length;

        // Calculate progress: Average completion percentage of 30 Juzuks (Assuming stored/fallback)
        let totalProgress = 0;
        studentsInClass.forEach(pelajar => {
            const currentJuzuk = pelajar.lastJuzuk || pelajar.juzukSelesai || 0;
            const studentProgress = (parseInt(currentJuzuk) / 30) * 100;
            totalProgress += Math.min(studentProgress, 100);
        });

        const averageProgress = count > 0 ? Math.round(totalProgress / count) : 0;

        return {
            ...kelas,
            pelajarCount: count,
            progress: averageProgress,
            guruData: guruMap[kelas.guruId] || { nama: kelas.guru || "Tiada Guru", photoURL: null }
        };
    });

    const resetForm = () => {
        setFormData({
            nama: "",
            guruId: "",
            guruNama: "",
            hari: "Isnin - Rabu",
            masaMula: "08:00",
            masaTamat: "10:00"
        });
    };

    const handleAddKelas = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!formData.nama || !formData.guruId) {
            alert("Sila isi nama kelas dan lantik guru pembimbing.");
            return;
        }

        setSaving(true);
        try {
            await addDoc(collection(db, "kelas"), {
                nama: formData.nama,
                guruId: formData.guruId,
                guru: formData.guruNama,
                hari: formData.hari,
                masaMula: formData.masaMula,
                masaTamat: formData.masaTamat,
                createdAt: serverTimestamp()
            });

            resetForm();
            setShowAddModal(false);
        } catch (error) {
            console.error("Error saving kelas:", error);
            alert("Gagal menyimpan data kelas.");
        } finally {
            setSaving(false);
        }
    };

    const handleUpdateKelas = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedKelas) return;
        if (!formData.nama || !formData.guruId) {
            alert("Sila isi nama kelas dan pilih guru.");
            return;
        }

        setSaving(true);
        try {
            await updateDoc(doc(db, "kelas", selectedKelas.id), {
                nama: formData.nama,
                guruId: formData.guruId,
                guru: formData.guruNama,
                hari: formData.hari,
                masaMula: formData.masaMula,
                masaTamat: formData.masaTamat
            });

            setShowEditModal(false);
            setSelectedKelas(null);
            resetForm();
            alert("Kelas berjaya dikemas kini!");
        } catch (error) {
            console.error("Error updating kelas:", error);
            alert("Gagal mengemas kini kelas.");
        } finally {
            setSaving(false);
        }
    };

    const handleDeleteKelas = async (id: string, nama: string) => {
        if (!window.confirm(`Adakah anda pasti ingin menghapus kelas "${nama}"? Tindakan ini tidak boleh dibatalkan.`)) {
            return;
        }

        try {
            await deleteDoc(doc(db, "kelas", id));
            alert("Kelas berjaya dihapus.");
        } catch (error) {
            console.error("Error deleting kelas:", error);
            alert("Gagal menghapus kelas.");
        }
    };

    const openEditModal = (kelas: any) => {
        setSelectedKelas(kelas);
        setFormData({
            nama: kelas.nama || "",
            guruId: kelas.guruId || "",
            guruNama: kelas.guru || "",
            hari: kelas.hari || "Isnin - Rabu",
            masaMula: kelas.masaMula || "08:00",
            masaTamat: kelas.masaTamat || "10:00"
        });
        setShowEditModal(true);
    };

    const filteredKelas = senaraiKelas.filter(kelas => {
        const matchSearch = (kelas.nama || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
            (kelas.guru || "").toLowerCase().includes(searchQuery.toLowerCase());
        const matchTahun = filterTahun === "" || (kelas.nama || "").includes(filterTahun);
        return matchSearch && matchTahun;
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
                                <h1 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight line-clamp-1">Pengurusan Kelas</h1>
                                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Uruskan senarai kelas dan guru kelas</p>
                            </div>
                        </div>
                    </div>
                </div>
            </header>

            <div className="p-4 md:p-8 space-y-6 max-w-7xl mx-auto animate-fade-in">
                {/* Search & Filter Section */}
                <div className="bg-white dark:bg-slate-900 p-3 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-wrap gap-4 items-center">
                    <div className="flex-1 min-w-[300px] relative">
                        <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-lg">search</span>
                        <input
                            type="text"
                            placeholder="Cari nama kelas atau guru..."
                            className="w-full pl-10 pr-4 py-2.5 bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 rounded-lg text-sm focus:ring-emerald-500 focus:border-emerald-500 transition-all"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                        />
                    </div>

                </div>

                <div className="relative">
                    {syncing && (
                        <div className="fixed top-20 right-8 z-50 flex items-center gap-3 bg-white/90 dark:bg-slate-800/90 backdrop-blur-sm px-4 py-2 rounded-xl shadow-lg border border-slate-100 dark:border-slate-700 animate-in fade-in slide-in-from-right-4 duration-300">
                            <div className="w-4 h-4 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin"></div>
                            <span className="text-xs font-bold text-slate-600 dark:text-slate-300">Mengemas kini...</span>
                        </div>
                    )}
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                        {filteredKelas.map((kelas) => (
                            <div key={kelas.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm hover:shadow-md transition-all duration-300 overflow-hidden flex flex-col group h-full">
                                <div className="p-5 pb-0">
                                    <div className="flex justify-between items-start mb-3">
                                        <div>
                                            <span className="inline-flex px-2 py-0.5 bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 text-[9px] font-bold tracking-wider uppercase rounded text-xs mb-1">
                                                {kelas.nama?.includes("Tahun") ? kelas.nama.split(" ")[0] + " " + kelas.nama.split(" ")[1] : "Tasmik"}
                                            </span>
                                            <h3 className="text-lg font-bold text-slate-800 dark:text-white tracking-tight leading-tight">{kelas.nama}</h3>
                                        </div>
                                        <div className="flex space-x-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                            <button
                                                onClick={() => openEditModal(kelas)}
                                                className="p-1.5 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-900/20 rounded-lg transition-all"
                                                title="Edit"
                                            >
                                                <span className="material-symbols-outlined text-lg">edit_square</span>
                                            </button>
                                            <button
                                                onClick={() => handleDeleteKelas(kelas.id, kelas.nama)}
                                                className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-all"
                                                title="Padam"
                                            >
                                                <span className="material-symbols-outlined text-lg">delete</span>
                                            </button>
                                        </div>
                                    </div>

                                    <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-50 dark:border-slate-800/50">
                                        <div className="flex items-center">
                                            <div className="w-8 h-8 rounded-full overflow-hidden mr-2.5 ring-2 ring-slate-50 dark:ring-slate-800 bg-slate-100 flex items-center justify-center">
                                                {kelas.guruData?.photoURL ? (
                                                    <img src={kelas.guruData.photoURL} alt="Guru" className="w-full h-full object-cover" />
                                                ) : (
                                                    <span className="text-[10px] font-bold text-slate-400">{kelas.guruData?.nama?.substring(0, 2).toUpperCase() || "??"}</span>
                                                )}
                                            </div>
                                            <div className="overflow-hidden">
                                                <p className="text-[9px] text-slate-400 font-bold uppercase tracking-tight">Guru Pembimbing</p>
                                                <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 line-clamp-1 max-w-[120px]">{kelas.guruData?.nama || "Belum Dilantik"}</p>
                                            </div>
                                        </div>
                                        <div className="text-right pl-2">
                                            <p className="text-[9px] text-slate-400 font-bold uppercase tracking-tight">Kapasiti</p>
                                            <p className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center justify-end">
                                                <span className="material-symbols-outlined text-xs mr-1">group</span> {kelas.pelajarCount || 0}
                                            </p>
                                        </div>
                                    </div>

                                    <div className="mb-4">
                                        <div className="flex items-center space-x-2 bg-slate-50 dark:bg-slate-800/40 p-2 rounded-xl">
                                            <div className="bg-white dark:bg-slate-800 p-1.5 rounded-lg shadow-sm">
                                                <span className="material-symbols-outlined text-emerald-600 text-sm">calendar_today</span>
                                            </div>
                                            <div>
                                                <p className="text-[11px] font-bold text-slate-700 dark:text-slate-200">{kelas.hari || "-"}</p>
                                                <p className="text-[9px] text-slate-500">{kelas.masaMula && kelas.masaTamat ? `${kelas.masaMula} - ${kelas.masaTamat}` : "Masa belum ditetapkan"}</p>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                <div className="p-4 pt-0">
                                    <div className="bg-slate-50 dark:bg-slate-800/30 rounded-xl p-3 flex items-center justify-between">
                                        <div className="flex-1">
                                            <p className="text-[9px] font-bold text-slate-500 uppercase tracking-tight mb-0.5">Pencapaian</p>
                                            <p className="text-sm font-black text-slate-800 dark:text-white">{kelas.progress}% <span className="text-[9px] font-medium text-slate-400">Progres</span></p>
                                        </div>
                                        <div className="relative w-8 h-8 flex items-center justify-center">
                                            <svg className="w-full h-full transform -rotate-90">
                                                <circle
                                                    cx="16"
                                                    cy="16"
                                                    r="13"
                                                    stroke="currentColor"
                                                    strokeWidth="3"
                                                    fill="transparent"
                                                    className="text-slate-200 dark:text-slate-700"
                                                />
                                                <circle
                                                    cx="16"
                                                    cy="16"
                                                    r="13"
                                                    stroke="currentColor"
                                                    strokeWidth="3"
                                                    fill="transparent"
                                                    strokeDasharray={81.68}
                                                    strokeDashoffset={81.68 - (81.68 * kelas.progress) / 100}
                                                    strokeLinecap="round"
                                                    className="text-emerald-500 transition-all duration-1000"
                                                />
                                            </svg>
                                            <span className="absolute text-[7px] font-bold text-emerald-600">{kelas.progress}%</span>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        ))}

                        <button
                            onClick={() => { resetForm(); setShowAddModal(true); }}
                            className="border-2 border-dashed border-slate-200 dark:border-slate-800 rounded-2xl flex flex-col items-center justify-center p-5 text-slate-400 hover:text-emerald-600 hover:border-emerald-600 hover:bg-emerald-50/30 dark:hover:bg-emerald-900/10 transition-all group h-full min-h-[200px]"
                        >
                            <div className="w-12 h-12 rounded-xl bg-slate-50 dark:bg-slate-800 flex items-center justify-center mb-3 group-hover:scale-110 group-hover:bg-emerald-600/10 transition-all">
                                <span className="material-symbols-outlined text-3xl">add</span>
                            </div>
                            <p className="text-base font-bold">Tambah Kelas Baru</p>
                            <p className="text-xs mt-1 opacity-70">Wujudkan sesi pembelajaran baru</p>
                        </button>
                    </div>
                </div>

                {/* Add/Edit Modal */}
                {(showAddModal || showEditModal) && (
                    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 sm:p-6 overflow-y-auto">
                        <div className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm" onClick={() => { setShowAddModal(false); setShowEditModal(false); }}></div>
                        <div className="bg-white dark:bg-slate-900 w-full max-w-lg rounded-2xl shadow-2xl relative z-10 overflow-hidden animate-in zoom-in duration-200 flex flex-col max-h-[90vh]">
                            <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between shrink-0">
                                <h3 className="text-xl font-bold text-slate-800 dark:text-white">
                                    {showAddModal ? "Tambah Kelas Baru" : "Kemaskini Maklumat Kelas"}
                                </h3>
                                <button className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full transition-colors" onClick={() => { setShowAddModal(false); setShowEditModal(false); }}>
                                    <span className="material-symbols-outlined text-slate-500">close</span>
                                </button>
                            </div>
                            <div className="overflow-y-auto p-6">
                                <form onSubmit={showAddModal ? handleAddKelas : handleUpdateKelas} className="space-y-5">
                                    <div>
                                        <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">Nama Kelas</label>
                                        <input
                                            className="w-full bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 rounded-xl py-2.5 px-4 text-sm focus:ring-emerald-500 focus:border-emerald-500 transition-all"
                                            placeholder="Contoh: 1 Al-Farabi"
                                            type="text"
                                            value={formData.nama}
                                            onChange={(e) => setFormData({ ...formData, nama: e.target.value })}
                                            required
                                        />
                                    </div>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                        <div>
                                            <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">Hari</label>
                                            <select
                                                className="w-full bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 rounded-xl py-2.5 px-4 text-sm focus:ring-emerald-500 focus:border-emerald-500 transition-all"
                                                value={formData.hari}
                                                onChange={(e) => setFormData({ ...formData, hari: e.target.value })}
                                            >
                                                <option value="Isnin - Rabu">Isnin - Rabu</option>
                                                <option value="Selasa - Khamis">Selasa - Khamis</option>
                                                <option value="Hujung Minggu">Hujung Minggu</option>
                                                <option value="Setiap Hari">Setiap Hari</option>
                                            </select>
                                        </div>
                                        <div className="grid grid-cols-2 gap-2">
                                            <div>
                                                <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">Mula</label>
                                                <input
                                                    className="w-full bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 rounded-xl py-2.5 px-4 text-sm focus:ring-emerald-500 focus:border-emerald-500 transition-all"
                                                    type="time"
                                                    value={formData.masaMula}
                                                    onChange={(e) => setFormData({ ...formData, masaMula: e.target.value })}
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">Tamat</label>
                                                <input
                                                    className="w-full bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 rounded-xl py-2.5 px-4 text-sm focus:ring-emerald-500 focus:border-emerald-500 transition-all"
                                                    type="time"
                                                    value={formData.masaTamat}
                                                    onChange={(e) => setFormData({ ...formData, masaTamat: e.target.value })}
                                                />
                                            </div>
                                        </div>
                                    </div>
                                    <div>
                                        <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">Guru Bertugas</label>
                                        <select
                                            className="w-full bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 rounded-xl py-2.5 px-4 text-sm focus:ring-emerald-500 focus:border-emerald-500 transition-all"
                                            value={formData.guruId}
                                            onChange={(e) => {
                                                const selectedGuru = guruOptions.find(opt => opt.value === e.target.value);
                                                setFormData({
                                                    ...formData,
                                                    guruId: e.target.value,
                                                    guruNama: selectedGuru ? selectedGuru.label : ""
                                                });
                                            }}
                                            required
                                        >
                                            <option value="">Pilih Guru</option>
                                            {guruOptions.map(opt => (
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
            </div>
        </div>
    );
}

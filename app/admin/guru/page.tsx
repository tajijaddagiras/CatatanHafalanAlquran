"use client";

import React, { useState, useEffect } from "react";
import { Header } from "@/components/layout";
import { Card, CardContent, Button, Input, Badge } from "@/components/ui";
import { collection, getDocs, query, where, addDoc, serverTimestamp, setDoc, doc, updateDoc, deleteDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { initializeApp, deleteApp } from "firebase/app";
import { getAuth, createUserWithEmailAndPassword, signOut } from "firebase/auth";
import { useAuth } from "@/contexts/AuthContext";
import { useAdminData } from "@/contexts/AdminDataContext";
import { useSidebar } from "@/contexts/SidebarContext";
import Link from "next/link";

export default function PengurusanGuruPage() {
    const { user } = useAuth();
    const { senaraiGuru: rawGuru, senaraiKelas, senaraiPelajar, syncing } = useAdminData();
    const { toggleSidebar } = useSidebar();
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [searchQuery, setSearchQuery] = useState("");
    const [showAddModal, setShowAddModal] = useState(false);
    const [showEditModal, setShowEditModal] = useState(false);
    const [selectedGuru, setSelectedGuru] = useState<any>(null);
    const [formData, setFormData] = useState({
        nama: "",
        email: "",
        telefon: "",
        kataSandi: "",
        status: "aktif"
    });

    // Hubungkan data: Guru -> Kelas -> Pelajar
    const senaraiGuru = rawGuru.map(guru => {
        // Cari kelas-kelas yang diampu guru ini
        const assignedClasses = senaraiKelas.filter((k: any) => k.guruId === guru.id || k.guruId === guru.uid);

        // Daftar nama kelas (Gabungkan jika lebih dari satu)
        const kelasUtama = assignedClasses.length > 0
            ? assignedClasses.map(k => k.nama).join(", ")
            : "Tiada Kelas";

        // Hitung total pelajar di kelas-kelas tersebut
        const classIds = assignedClasses.map(k => k.id);
        const pelajarCount = senaraiPelajar.filter((p: any) => classIds.includes(p.kelasId)).length;

        return {
            ...guru,
            kelasCount: assignedClasses.length,
            kelasUtama,
            pelajarCount
        };
    });

    const handleAddGuru = async () => {
        if (!formData.nama || !formData.email || !formData.kataSandi) {
            alert("Sila isi nama, e-mel dan kata laluan.");
            return;
        }

        if (formData.kataSandi.length < 6) {
            alert("Kata laluan mestilah sekurang-kurangnya 6 aksara.");
            return;
        }

        setSaving(true);
        let secondaryApp;

        try {
            // 1. Inisialisasi Secondary App untuk pendaftaran guru tanpa logout Admin
            const firebaseConfig = {
                apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
                authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
                projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
                storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
                messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
                appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
            };

            const secondaryAppName = `secondary-app-${Date.now()}`;
            secondaryApp = initializeApp(firebaseConfig, secondaryAppName);
            const secondaryAuth = getAuth(secondaryApp);

            // 2. Buat User di Firebase Auth menggunakan Secondary App
            const userCredential = await createUserWithEmailAndPassword(
                secondaryAuth,
                formData.email,
                formData.kataSandi
            );
            const newUserId = userCredential.user.uid;

            // 3. Simpan Profil ke Firestore (Koleksi users)
            await setDoc(doc(db, "users", newUserId), {
                uid: newUserId,
                nama: formData.nama,
                email: formData.email,
                telefon: formData.telefon,
                role: "guru",
                status: "aktif",
                kelasCount: 0,
                createdAt: serverTimestamp()
            });

            // 4. Logout dari Secondary App (penting!)
            await signOut(secondaryAuth);

            setFormData({ nama: "", email: "", telefon: "", kataSandi: "", status: "aktif" });
            setShowAddModal(false);
            alert("Guru berjaya didaftarkan!");
        } catch (error: any) {
            console.error("Error saving guru:", error);
            if (error.code === 'auth/email-already-in-use') {
                alert("E-mel ini sudah didaftarkan.");
            } else {
                alert("Gagal menyimpan data guru: " + error.message);
            }
        } finally {
            if (secondaryApp) {
                await deleteApp(secondaryApp);
            }
            setSaving(false);
        }
    };

    const handleDeleteGuru = async (id: string, nama: string) => {
        if (!window.confirm(`Adakah anda pasti ingin menghapus data guru "${nama}"? Tindakan ini tidak boleh dibatalkan.`)) {
            return;
        }

        setSaving(true);
        try {
            // 1. Hapus dari Firebase Authentication via API Route
            // Kita gunakan API karena client SDK tidak bisa menghapus user lain
            const response = await fetch('/api/admin/delete-user', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ uid: id }),
            });

            if (!response.ok) {
                let errorMsg = "API ralat";
                try {
                    const errorData = await response.json();
                    errorMsg = errorData.error || errorMsg;
                } catch (e) {
                    errorMsg = `Ralat server (${response.status}). Sila pastikan .env dikonfigurasi dengan betul.`;
                }
                console.warn("Auth deletion failed:", errorMsg);
                // Teruskan hapus Firestore jika error adalah user-not-found (mungkin sudah terhapus)
                if (!errorMsg.includes("user-not-found")) {
                    if (!window.confirm(`Gagal membersihkan akaun pendaftaran (${errorMsg}). Teruskan menghapus data pangkalan data saja?`)) {
                        setSaving(false);
                        return;
                    }
                }
            }

            // 2. Hapus dari Firestore
            await deleteDoc(doc(db, "users", id));
            alert("Data guru berjaya dihapus sepenuhnya.");
        } catch (error: any) {
            console.error("Error deleting guru:", error);
            alert("Gagal menghapus data guru: " + error.message);
        } finally {
            setSaving(false);
        }
    };

    const handleEditGuru = async () => {
        if (!selectedGuru) return;
        if (!formData.nama) {
            alert("Sila isi nama guru.");
            return;
        }

        setSaving(true);
        try {
            await updateDoc(doc(db, "users", selectedGuru.id), {
                nama: formData.nama,
                telefon: formData.telefon,
                status: formData.status
            });

            setShowEditModal(false);
            setSelectedGuru(null);
            alert("Data guru berjaya dikemas kini!");
        } catch (error) {
            console.error("Error updating guru:", error);
            alert("Gagal mengemas kini data guru.");
        } finally {
            setSaving(false);
        }
    };

    const openEditModal = (guru: any) => {
        setSelectedGuru(guru);
        setFormData({
            nama: guru.nama || "",
            email: guru.email || "",
            telefon: guru.telefon || "",
            kataSandi: "",
            status: guru.status || "aktif"
        });
        setShowEditModal(true);
    };

    const filteredGuru = senaraiGuru.filter(guru =>
        (guru.nama || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
        (guru.email || "").toLowerCase().includes(searchQuery.toLowerCase())
    );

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
                                <h1 className="text-xl font-bold text-slate-800 dark:text-white tracking-tight line-clamp-1">Pengurusan Guru</h1>
                                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Senarai guru tasmik yang berdaftar</p>
                            </div>
                        </div>
                        <button
                            onClick={() => setShowAddModal(true)}
                            className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 md:px-5 md:py-2.5 rounded-xl font-semibold flex items-center shadow-lg shadow-emerald-600/20 transition-all text-sm whitespace-nowrap"
                        >
                            <span className="material-symbols-outlined mr-2 text-lg md:text-xl">person_add</span>
                            Tambah
                        </button>
                    </div>
                </div>
            </header>

            <div className="p-6 sm:p-8 space-y-6 max-w-7xl mx-auto animate-fade-in">
                {/* Search & Filter Section */}
                <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-wrap gap-4 items-center">
                    <div className="flex-1 min-w-[300px] relative">
                        <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">search</span>
                        <input
                            type="text"
                            placeholder="Cari nama guru atau ID..."
                            className="w-full pl-10 pr-4 py-2.5 bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 rounded-xl text-sm focus:ring-emerald-500 focus:border-emerald-500 transition-all"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                        />
                    </div>
                    <div className="flex items-center gap-3">
                        <select className="bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 rounded-xl text-sm focus:ring-emerald-500 focus:border-emerald-500 py-2.5 px-4 min-w-[140px] appearance-none cursor-pointer">
                            <option value="">Status</option>
                            <option>Aktif</option>
                            <option>Tidak Aktif</option>
                        </select>
                    </div>
                </div>

                {/* Content Section */}
                <div className="relative">
                    {syncing && (
                        <div className="fixed top-20 right-8 z-50 flex items-center gap-3 bg-white/90 dark:bg-slate-800/90 backdrop-blur-sm px-4 py-2 rounded-xl shadow-lg border border-slate-100 dark:border-slate-700 animate-in fade-in slide-in-from-right-4 duration-300">
                            <div className="w-4 h-4 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin"></div>
                            <span className="text-xs font-bold text-slate-600 dark:text-slate-300">Mengemas kini...</span>
                        </div>
                    )}

                    <React.Fragment>

                        {/* Guru Table Section */}
                        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden transition-all duration-200">
                            <div className="overflow-x-auto">
                                <table className="w-full text-left border-collapse">
                                    <thead>
                                        <tr className="bg-slate-50 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-800">
                                            <th className="px-6 py-4 text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider text-center">Nama Guru</th>
                                            <th className="px-6 py-4 text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider text-center max-w-[150px]">Kelas Dipertanggungjawab</th>
                                            <th className="px-6 py-4 text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider text-center">Jumlah Pelajar</th>
                                            <th className="px-6 py-4 text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider text-center">Status</th>
                                            <th className="px-6 py-4 text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider text-center">Tindakan</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                        {filteredGuru.map((guru) => (
                                            <tr key={guru.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors group">
                                                <td className="px-6 py-4">
                                                    <div className="flex items-center space-x-3">
                                                        <div className="w-10 h-10 rounded-full overflow-hidden bg-emerald-100 dark:bg-emerald-900/30 ring-2 ring-slate-50 dark:ring-slate-700 group-hover:ring-emerald-500/20 transition-all">
                                                            {guru.photoURL ? (
                                                                <img src={guru.photoURL} alt={guru.nama} className="w-full h-full object-cover" />
                                                            ) : (
                                                                <div className="w-full h-full flex items-center justify-center text-emerald-600 font-bold uppercase">
                                                                    {guru.nama?.substring(0, 2) || "G"}
                                                                </div>
                                                            )}
                                                        </div>
                                                        <div>
                                                            <p className="font-semibold text-slate-800 dark:text-white leading-none">{guru.nama || "Tanpa Nama"}</p>
                                                            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 font-medium tracking-tight">ID: {guru.uid?.substring(0, 8).toUpperCase() || guru.id.substring(0, 8).toUpperCase()}</p>
                                                        </div>
                                                    </div>
                                                </td>
                                                <td className="px-6 py-4 text-center">
                                                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300">
                                                        {guru.kelasUtama || "Tiada Kelas"}
                                                    </span>
                                                </td>
                                                <td className="px-6 py-4 text-center">
                                                    <span className="text-sm font-bold text-slate-700 dark:text-slate-200">{guru.pelajarCount || 0}</span>
                                                </td>
                                                <td className="px-6 py-4 text-center">
                                                    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${guru.status !== "tidak aktif"
                                                        ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300"
                                                        : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
                                                        }`}>
                                                        {guru.status !== "tidak aktif" ? "Aktif" : "Tidak Aktif"}
                                                    </span>
                                                </td>
                                                <td className="px-6 py-4 text-center">
                                                    <div className="flex items-center justify-center space-x-1">
                                                        <button
                                                            onClick={() => openEditModal(guru)}
                                                            className="p-2 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-900/20 rounded-lg transition-all"
                                                            title="Kemaskini"
                                                        >
                                                            <span className="material-symbols-outlined text-xl">edit_square</span>
                                                        </button>
                                                        <button
                                                            onClick={() => handleDeleteGuru(guru.id, guru.nama)}
                                                            className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-all"
                                                            title="Hapus"
                                                        >
                                                            <span className="material-symbols-outlined text-xl">delete</span>
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        ))}

                                        {filteredGuru.length === 0 && (
                                            <tr>
                                                <td colSpan={5} className="px-6 py-12 text-center text-slate-500">
                                                    <span className="material-symbols-outlined text-4xl block mb-2 opacity-20">search_off</span>
                                                    <p className="font-medium">Tiada guru dijumpai</p>
                                                </td>
                                            </tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>

                            {/* Pagination Footer */}
                            <div className="px-6 py-4 bg-slate-50 dark:bg-slate-800/30 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between">
                                <p className="text-sm text-slate-500 dark:text-slate-400">
                                    Menunjukkan <span className="font-bold text-slate-900 dark:text-white">1</span> hingga <span className="font-bold text-slate-900 dark:text-white">{filteredGuru.length}</span> daripada <span className="font-bold text-slate-900 dark:text-white">{senaraiGuru.length}</span> guru
                                </p>
                                <div className="flex items-center space-x-2">
                                    <button className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:bg-white dark:hover:bg-slate-800 disabled:opacity-50 transition-all" disabled>
                                        <span className="material-symbols-outlined text-sm">chevron_left</span>
                                    </button>
                                    <button className="px-3.5 py-1.5 rounded-lg bg-emerald-600 text-white text-sm font-bold shadow-md shadow-emerald-500/20">1</button>
                                    <button className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:bg-white dark:hover:bg-slate-800 transition-all">
                                        <span className="material-symbols-outlined text-sm">chevron_right</span>
                                    </button>
                                </div>
                            </div>
                        </div>
                    </React.Fragment>
                </div>

                {/* Add Modal */}
                {/* Add Modal */}
                {showAddModal && (
                    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 sm:p-6 overflow-y-auto">
                        <div className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm" onClick={() => setShowAddModal(false)}></div>
                        <div className="bg-white dark:bg-slate-900 w-full max-w-lg rounded-2xl shadow-2xl relative z-10 overflow-hidden animate-in zoom-in duration-200 flex flex-col max-h-[90vh]">
                            <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between shrink-0">
                                <div>
                                    <h3 className="text-xl font-bold text-slate-800 dark:text-white">Tambah Guru</h3>
                                    <p className="text-sm text-slate-500 dark:text-slate-400">Daftarkan akaun guru baru ke dalam sistem.</p>
                                </div>
                                <button className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full transition-colors" onClick={() => setShowAddModal(false)}>
                                    <span className="material-symbols-outlined text-slate-500">close</span>
                                </button>
                            </div>
                            <div className="overflow-y-auto p-6">
                                <form onSubmit={handleAddGuru} className="space-y-5">
                                    <div>
                                        <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">Nama Penuh</label>
                                        <input
                                            type="text"
                                            placeholder="Ustaz / Ustazah..."
                                            className="w-full bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 rounded-xl py-2.5 px-4 text-sm focus:ring-emerald-500 focus:border-emerald-500 transition-all"
                                            value={formData.nama}
                                            onChange={(e) => setFormData({ ...formData, nama: e.target.value })}
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">E-mel Rasmi</label>
                                        <input
                                            type="email"
                                            placeholder="nama@tasmikpro.com"
                                            className="w-full bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 rounded-xl py-2.5 px-4 text-sm focus:ring-emerald-500 focus:border-emerald-500 transition-all"
                                            value={formData.email}
                                            onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">No. Telefon</label>
                                        <input
                                            type="tel"
                                            placeholder="+6012-3456789"
                                            className="w-full bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 rounded-xl py-2.5 px-4 text-sm focus:ring-emerald-500 focus:border-emerald-500 transition-all"
                                            value={formData.telefon}
                                            onChange={(e) => setFormData({ ...formData, telefon: e.target.value })}
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">Kata Laluan</label>
                                        <input
                                            type="password"
                                            placeholder="Tetapkan kata laluan sementara..."
                                            className="w-full bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 rounded-xl py-2.5 px-4 text-sm focus:ring-emerald-500 focus:border-emerald-500 transition-all"
                                            value={formData.kataSandi}
                                            onChange={(e) => setFormData({ ...formData, kataSandi: e.target.value })}
                                        />
                                    </div>

                                    <div className="pt-4 flex items-center justify-end space-x-3">
                                        <button
                                            type="button"
                                            className="px-6 py-2.5 rounded-xl font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-all"
                                            onClick={() => setShowAddModal(false)}
                                            disabled={saving}
                                        >
                                            Batal
                                        </button>
                                        <button
                                            type="submit"
                                            className="bg-emerald-600 hover:bg-emerald-700 text-white px-6 py-2.5 rounded-xl font-semibold shadow-lg shadow-emerald-600/20 transition-all disabled:opacity-50"
                                            onClick={handleAddGuru}
                                            disabled={saving}
                                        >
                                            {saving ? "Menyimpan..." : "Daftar Guru"}
                                        </button>
                                    </div>
                                </form>
                            </div>
                        </div>
                    </div>
                )}
                {/* Edit Modal */}
                {showEditModal && (
                    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 sm:p-6 overflow-y-auto">
                        <div className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm" onClick={() => setShowEditModal(false)}></div>
                        <div className="bg-white dark:bg-slate-900 w-full max-w-lg rounded-2xl shadow-2xl relative z-10 overflow-hidden animate-in zoom-in duration-200 flex flex-col max-h-[90vh]">
                            <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between shrink-0">
                                <div>
                                    <h3 className="text-xl font-bold text-slate-800 dark:text-white">Kemaskini Profil</h3>
                                    <p className="text-sm text-slate-500 dark:text-slate-400">Ubah maklumat profil guru yang dipilih.</p>
                                </div>
                                <button className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full transition-colors" onClick={() => setShowEditModal(false)}>
                                    <span className="material-symbols-outlined text-slate-500">close</span>
                                </button>
                            </div>
                            <div className="overflow-y-auto p-6">
                                <form onSubmit={handleEditGuru} className="space-y-5">
                                    <div>
                                        <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">Nama Penuh</label>
                                        <input
                                            type="text"
                                            placeholder="Ustaz / Ustazah..."
                                            className="w-full bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 rounded-xl py-2.5 px-4 text-sm focus:ring-emerald-500 focus:border-emerald-500 transition-all"
                                            value={formData.nama}
                                            onChange={(e) => setFormData({ ...formData, nama: e.target.value })}
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">E-mel (Tidak boleh diubah)</label>
                                        <input
                                            type="email"
                                            className="w-full bg-slate-100 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700 rounded-xl py-2.5 px-4 text-sm text-slate-500 cursor-not-allowed"
                                            value={formData.email}
                                            disabled
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">No. Telefon</label>
                                        <input
                                            type="tel"
                                            placeholder="+6012-3456789"
                                            className="w-full bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 rounded-xl py-2.5 px-4 text-sm focus:ring-emerald-500 focus:border-emerald-500 transition-all"
                                            value={formData.telefon}
                                            onChange={(e) => setFormData({ ...formData, telefon: e.target.value })}
                                        />
                                    </div>

                                    <div>
                                        <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">Status Akaun</label>
                                        <select
                                            className="w-full bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 rounded-xl py-2.5 px-4 text-sm focus:ring-emerald-500 focus:border-emerald-500 transition-all"
                                            value={formData.status}
                                            onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                                        >
                                            <option value="aktif">Aktif</option>
                                            <option value="tidak aktif">Tidak Aktif</option>
                                        </select>
                                    </div>

                                    <div className="pt-4 flex items-center justify-end space-x-3">
                                        <button
                                            type="button"
                                            className="px-6 py-2.5 rounded-xl font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-all"
                                            onClick={() => setShowEditModal(false)}
                                            disabled={saving}
                                        >
                                            Batal
                                        </button>
                                        <button
                                            type="submit"
                                            className="bg-emerald-600 hover:bg-emerald-700 text-white px-6 py-2.5 rounded-xl font-semibold shadow-lg shadow-emerald-600/20 transition-all disabled:opacity-50"
                                            onClick={handleEditGuru}
                                            disabled={saving}
                                        >
                                            {saving ? "Mengemaskini..." : "Simpan Perubahan"}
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

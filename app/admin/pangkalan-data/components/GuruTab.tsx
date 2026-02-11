"use client";

import { useState } from "react";
import { collection, setDoc, doc, updateDoc, deleteDoc, serverTimestamp } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { initializeApp, deleteApp } from "firebase/app";
import { getAuth, createUserWithEmailAndPassword, signOut } from "firebase/auth";
import { useAdminData } from "@/contexts/AdminDataContext";
import { useAuth } from "@/contexts/AuthContext";

export default function GuruTab() {
    const { userProfile } = useAuth();
    const { senaraiGuru: rawGuru, senaraiKelas, senaraiPelajar } = useAdminData();
    const [saving, setSaving] = useState(false);
    const [searchQuery, setSearchQuery] = useState("");
    const [showAddModal, setShowAddModal] = useState(false);
    const [showEditModal, setShowEditModal] = useState(false);
    const [selectedGuru, setSelectedGuru] = useState<any>(null);
    const [formData, setFormData] = useState({
        nama: "", email: "", telefon: "", kataSandi: "", status: "aktif"
    });

    const senaraiGuru = (rawGuru || []).map(guru => {
        const assignedClasses = (senaraiKelas || []).filter((k: any) => k.guruId === guru.id || k.guruId === guru.uid);
        const kelasUtama = assignedClasses.length > 0 ? assignedClasses.map(k => k.nama).join(", ") : "Tiada Kelas";
        const pelajarCount = (senaraiPelajar || []).filter((p: any) => assignedClasses.map(k => k.id).includes(p.kelasId)).length;
        return { ...guru, kelasCount: assignedClasses.length, kelasUtama, pelajarCount };
    });

    const resetForm = () => setFormData({ nama: "", email: "", telefon: "", kataSandi: "", status: "aktif" });

    const handleAddGuru = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!formData.nama || !formData.email || !formData.kataSandi) { alert("Isi semua maklumat."); return; }
        setSaving(true);
        let secondaryApp;
        try {
            const firebaseConfig = {
                apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
                authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
                projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
                storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
                messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
                appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
            };
            secondaryApp = initializeApp(firebaseConfig, `app-${Date.now()}`);
            const secondaryAuth = getAuth(secondaryApp);
            const userCredential = await createUserWithEmailAndPassword(secondaryAuth, formData.email, formData.kataSandi);
            const uid = userCredential.user.uid;
            await setDoc(doc(db, "users", uid), {
                uid,
                nama: formData.nama,
                email: formData.email,
                telefon: formData.telefon,
                role: "guru",
                institutionId: userProfile.institutionId,
                status: "aktif",
                createdAt: serverTimestamp()
            });
            await signOut(secondaryAuth);
            setShowAddModal(false);
            resetForm();
            alert("Guru berjaya didaftarkan!");
        } catch (error: any) {
            alert("Ralat: " + error.message);
        } finally {
            if (secondaryApp) await deleteApp(secondaryApp);
            setSaving(false);
        }
    };

    const handleEditGuru = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedGuru) return;
        setSaving(true);
        try {
            await updateDoc(doc(db, "users", selectedGuru.id), {
                nama: formData.nama, telefon: formData.telefon, status: formData.status
            });
            setShowEditModal(false);
            setSelectedGuru(null);
            resetForm();
            alert("Data dikemas kini!");
        } catch (error) {
            alert("Gagal dikemas kini.");
        } finally {
            setSaving(false);
        }
    };

    const handleDeleteGuru = async (id: string, nama: string) => {
        if (!window.confirm(`Hapus guru "${nama}"? Ini akan menghapus akaun login guru juga.`)) return;
        setSaving(true);
        try {
            await fetch('/api/admin/delete-user', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ uid: id }),
            });
            await deleteDoc(doc(db, "users", id));
            alert("Guru dihapus.");
        } catch (error: any) {
            alert("Gagal hapus data.");
        } finally {
            setSaving(false);
        }
    };

    const filteredGuru = senaraiGuru.filter(g =>
        (g.nama || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
        (g.email || "").toLowerCase().includes(searchQuery.toLowerCase())
    );

    return (
        <div className="space-y-6">
            <div className="flex flex-col md:flex-row justify-between gap-4">
                <div className="flex-1 relative">
                    <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">search</span>
                    <input type="text" placeholder="Cari nama guru..." className="w-full pl-10 pr-4 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500 outline-none" value={searchQuery} onChange={e => setSearchQuery(e.target.value)} />
                </div>
                <button onClick={() => { resetForm(); setShowAddModal(true); }} className="bg-emerald-600 text-white px-6 py-2.5 rounded-xl font-bold text-sm shadow-lg flex items-center justify-center transition-all">
                    <span className="material-symbols-outlined mr-2">person_add</span> Tambah Guru
                </button>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden overflow-x-auto">
                <table className="w-full text-left">
                    <thead>
                        <tr className="bg-slate-50 dark:bg-slate-800/50 border-b border-slate-100 dark:border-slate-800">
                            <th className="px-6 py-4 text-[10px] font-bold text-slate-400 uppercase tracking-widest text-center">Maklumat Guru</th>
                            <th className="px-6 py-4 text-[10px] font-bold text-slate-400 uppercase tracking-widest text-center">Kelas</th>
                            <th className="px-6 py-4 text-[10px] font-bold text-slate-400 uppercase tracking-widest text-center">Status</th>
                            <th className="px-6 py-4 text-[10px] font-bold text-slate-400 uppercase tracking-widest text-center">Tindakan</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-50 dark:divide-slate-800">
                        {filteredGuru.map((g) => (
                            <tr key={g.id} className="hover:bg-slate-50/40 dark:hover:bg-slate-800/20 transition-all">
                                <td className="px-6 py-3.5">
                                    <p className="font-bold text-slate-800 dark:text-white text-sm">{g.nama}</p>
                                    <p className="text-[10px] text-slate-400 font-medium">{g.email} | {g.telefon || "-"}</p>
                                </td>
                                <td className="px-6 py-3.5 text-center">
                                    <span className="px-2.5 py-1 bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-300 rounded-lg text-[10px] font-black uppercase">{g.kelasUtama}</span>
                                </td>
                                <td className="px-6 py-3.5 text-center">
                                    <span className={`px-2 py-0.5 rounded-lg text-[10px] font-black uppercase ${g.status === 'aktif' ? 'text-emerald-600 bg-emerald-100/50' : 'text-slate-400 bg-slate-100'}`}>{g.status}</span>
                                </td>
                                <td className="px-6 py-3.5 text-center">
                                    <div className="flex items-center justify-center space-x-1">
                                        <button onClick={() => { setSelectedGuru(g); setFormData({ nama: g.nama, email: g.email, telefon: g.telefon || "", status: g.status, kataSandi: "" }); setShowEditModal(true); }} className="p-1.5 text-slate-400 hover:text-emerald-500 transition-all"><span className="material-symbols-outlined text-lg">edit_square</span></button>
                                        <button onClick={() => handleDeleteGuru(g.id, g.nama)} className="p-1.5 text-slate-400 hover:text-red-500 transition-all"><span className="material-symbols-outlined text-lg">delete</span></button>
                                    </div>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            {(showAddModal || showEditModal) && (
                <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm">
                    <div className="bg-white dark:bg-slate-900 w-full max-w-md rounded-2xl p-6 shadow-2xl animate-in zoom-in duration-200">
                        <div className="flex justify-between items-center mb-6">
                            <h3 className="text-xl font-bold text-slate-800 dark:text-white uppercase tracking-tighter">{showAddModal ? "Pendaftaran Guru" : "Kemaskini Guru"}</h3>
                            <button onClick={() => { setShowAddModal(false); setShowEditModal(false); }} className="text-slate-400 hover:text-slate-600"><span className="material-symbols-outlined">close</span></button>
                        </div>
                        <form onSubmit={showAddModal ? handleAddGuru : handleEditGuru} className="space-y-4">
                            <div>
                                <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1.5 tracking-widest">Nama Penuh</label>
                                <input className="w-full bg-slate-50 dark:bg-slate-800 border-none rounded-xl p-3 text-sm focus:ring-2 focus:ring-emerald-500 outline-none" value={formData.nama} onChange={e => setFormData({ ...formData, nama: e.target.value })} required />
                            </div>
                            {showAddModal && (
                                <>
                                    <div>
                                        <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1.5 tracking-widest">Email (ID Login)</label>
                                        <input className="w-full bg-slate-50 dark:bg-slate-800 border-none rounded-xl p-3 text-sm" type="email" value={formData.email} onChange={e => setFormData({ ...formData, email: e.target.value })} required />
                                    </div>
                                    <div>
                                        <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1.5 tracking-widest">Kata Sandi</label>
                                        <input className="w-full bg-slate-50 dark:bg-slate-800 border-none rounded-xl p-3 text-sm" type="password" value={formData.kataSandi} onChange={e => setFormData({ ...formData, kataSandi: e.target.value })} placeholder="Min 6 aksara" required />
                                    </div>
                                </>
                            )}
                            <div>
                                <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1.5 tracking-widest">No. Telefon</label>
                                <input className="w-full bg-slate-50 dark:bg-slate-800 border-none rounded-xl p-3 text-sm" value={formData.telefon} onChange={e => setFormData({ ...formData, telefon: e.target.value })} />
                            </div>
                            {!showAddModal && (
                                <div>
                                    <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1.5 tracking-widest">Status Akaun</label>
                                    <select className="w-full bg-slate-50 dark:bg-slate-800 border-none rounded-xl p-3 text-sm" value={formData.status} onChange={e => setFormData({ ...formData, status: e.target.value })}>
                                        <option value="aktif">Aktif</option>
                                        <option value="tidak aktif">Tidak Aktif</option>
                                    </select>
                                </div>
                            )}
                            <div className="pt-4 flex justify-end gap-3">
                                <button type="button" onClick={() => { setShowAddModal(false); setShowEditModal(false); }} className="px-5 text-xs font-black text-slate-500 uppercase">Batal</button>
                                <button type="submit" disabled={saving} className="bg-emerald-600 text-white px-8 py-2.5 rounded-xl text-xs font-black uppercase shadow-lg shadow-emerald-600/20">{saving ? "Menyimpan..." : "Simpan Data"}</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}

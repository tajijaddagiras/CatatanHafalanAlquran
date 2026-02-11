"use client";

import { useState } from "react";
import { collection, addDoc, updateDoc, deleteDoc, serverTimestamp, doc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAdminData } from "@/contexts/AdminDataContext";
import { useAuth } from "@/contexts/AuthContext";

export default function KelasTab() {
    const { userProfile } = useAuth();
    const { senaraiKelas: rawKelas, senaraiGuru, senaraiPelajar } = useAdminData();
    const [saving, setSaving] = useState(false);
    const [searchQuery, setSearchQuery] = useState("");
    const [showAddModal, setShowAddModal] = useState(false);
    const [showEditModal, setShowEditModal] = useState(false);
    const [selectedKelas, setSelectedKelas] = useState<any>(null);
    const [formData, setFormData] = useState({
        nama: "", guruId: "", guruNama: "", hari: "Isnin - Rabu", masaMula: "08:00", masaTamat: "10:00"
    });

    const guruOptions = senaraiGuru.map(g => ({ value: g.id, label: g.nama }));

    const senaraiKelas = (rawKelas || []).map(kelas => {
        const classStudents = (senaraiPelajar || []).filter(p => p.kelasId === kelas.id);
        const count = classStudents.length;
        const guru = senaraiGuru.find(g => g.id === kelas.guruId);
        return {
            ...kelas,
            pelajarCount: count,
            guruNama: guru ? guru.nama : (kelas.guru || "Tiada Guru")
        };
    });

    const handleAddKelas = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!userProfile?.institutionId) return;
        setSaving(true);
        try {
            await addDoc(collection(db, "kelas"), {
                ...formData,
                institutionId: userProfile.institutionId,
                createdAt: serverTimestamp()
            });
            setShowAddModal(false);
            setFormData({ nama: "", guruId: "", guruNama: "", hari: "Isnin - Rabu", masaMula: "08:00", masaTamat: "10:00" });
        } catch (err) { alert("Ralat simpan kelas."); } finally { setSaving(false); }
    };

    const handleUpdateKelas = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedKelas) return;
        setSaving(true);
        try {
            await updateDoc(doc(db, "kelas", selectedKelas.id), formData);
            setShowEditModal(false);
        } catch (err) { alert("Ralat kemaskini."); } finally { setSaving(false); }
    };

    const handleDeleteKelas = async (id: string, nama: string) => {
        if (!window.confirm(`Hapus kelas "${nama}"?`)) return;
        try {
            await deleteDoc(doc(db, "kelas", id));
            alert("Kelas dihapus.");
        } catch (error) {
            alert("Gagal hapus kelas.");
        }
    };

    const filteredKelas = senaraiKelas.filter(k =>
        (k.nama || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
        (k.guruNama || "").toLowerCase().includes(searchQuery.toLowerCase())
    );

    return (
        <div className="space-y-6">
            <div className="flex flex-col md:flex-row justify-between gap-4">
                <div className="flex-1 relative">
                    <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">search</span>
                    <input
                        type="text"
                        placeholder="Cari kelas atau guru..."
                        className="w-full pl-10 pr-4 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500 outline-none"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                    />
                </div>
                <button
                    onClick={() => { setFormData({ nama: "", guruId: "", guruNama: "", hari: "Isnin - Rabu", masaMula: "08:00", masaTamat: "10:00" }); setShowAddModal(true); }}
                    className="bg-emerald-600 text-white px-6 py-2.5 rounded-xl font-bold text-sm shadow-lg flex items-center justify-center transition-all"
                >
                    <span className="material-symbols-outlined mr-2">add_card</span>
                    Tambah Kelas
                </button>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden overflow-x-auto">
                <table className="w-full text-left">
                    <thead>
                        <tr className="bg-slate-50 dark:bg-slate-800/50 border-b border-slate-100 dark:border-slate-800">
                            <th className="px-6 py-4 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Maklumat Kelas</th>
                            <th className="px-6 py-4 text-[10px] font-bold text-slate-400 uppercase tracking-widest text-center">Jam</th>
                            <th className="px-6 py-4 text-[10px] font-bold text-slate-400 uppercase tracking-widest text-center">Guru Pembimbing</th>
                            <th className="px-6 py-4 text-[10px] font-bold text-slate-400 uppercase tracking-widest text-center">Bil. Pelajar</th>
                            <th className="px-6 py-4 text-[10px] font-bold text-slate-400 uppercase tracking-widest text-center">Tindakan</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-50 dark:divide-slate-800">
                        {filteredKelas.map((k) => (
                            <tr key={k.id} className="hover:bg-slate-50/40 dark:hover:bg-slate-800/20 transition-all">
                                <td className="px-6 py-4">
                                    <p className="font-bold text-slate-800 dark:text-white text-sm uppercase">{k.nama}</p>
                                    <p className="text-[10px] text-emerald-600 font-bold uppercase tracking-tight">{k.hari}</p>
                                </td>
                                <td className="px-6 py-4 text-center">
                                    <span className="px-2.5 py-1 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 rounded-lg text-[10px] font-bold">{k.masaMula || "08:00"} - {k.masaTamat || "10:00"}</span>
                                </td>
                                <td className="px-6 py-4 text-center">
                                    <p className="text-xs font-bold text-slate-700 dark:text-slate-300">{k.guruNama}</p>
                                </td>
                                <td className="px-6 py-4 text-center">
                                    <span className="px-2.5 py-1 bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-300 rounded-lg text-[10px] font-black">{k.pelajarCount} ORANG</span>
                                </td>
                                <td className="px-6 py-4 text-center">
                                    <div className="flex items-center justify-center space-x-1">
                                        <button onClick={() => { setSelectedKelas(k); setFormData({ nama: k.nama, guruId: k.guruId, guruNama: k.guruNama, hari: k.hari, masaMula: k.masaMula || "08:00", masaTamat: k.masaTamat || "10:00" }); setShowEditModal(true); }} className="p-1.5 text-slate-400 hover:text-emerald-500 transition-all">
                                            <span className="material-symbols-outlined text-lg">edit_square</span>
                                        </button>
                                        <button onClick={() => handleDeleteKelas(k.id, k.nama)} className="p-1.5 text-slate-400 hover:text-red-500 transition-all">
                                            <span className="material-symbols-outlined text-lg">delete</span>
                                        </button>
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
                            <h3 className="text-xl font-bold text-slate-800 dark:text-white uppercase tracking-tighter">{showAddModal ? "Tambah Kelas Baru" : "Kemaskini Kelas"}</h3>
                            <button onClick={() => { setShowAddModal(false); setShowEditModal(false); }} className="text-slate-400 hover:text-slate-600"><span className="material-symbols-outlined">close</span></button>
                        </div>
                        <form onSubmit={showAddModal ? handleAddKelas : handleUpdateKelas} className="space-y-4">
                            <div>
                                <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1.5 tracking-widest">Nama Kelas</label>
                                <input className="w-full bg-slate-50 dark:bg-slate-800 border-none rounded-xl p-3 text-sm focus:ring-2 focus:ring-emerald-500 outline-none transition-all" placeholder="Contoh: 1 Al-Farabi" value={formData.nama} onChange={e => setFormData({ ...formData, nama: e.target.value })} required />
                            </div>
                            <div>
                                <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1.5 tracking-widest">Guru Pembimbing</label>
                                <select className="w-full bg-slate-50 dark:bg-slate-800 border-none rounded-xl p-3 text-sm focus:ring-2 focus:ring-emerald-500 outline-none transition-all" value={formData.guruId} onChange={e => setFormData({ ...formData, guruId: e.target.value, guruNama: guruOptions.find(o => o.value === e.target.value)?.label || "" })} required>
                                    <option value="">-- Pilih Guru --</option>
                                    {guruOptions.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                                </select>
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1.5 tracking-widest">Masa Mula</label>
                                    <input type="time" className="w-full bg-slate-50 dark:bg-slate-800 border-none rounded-xl p-3 text-sm focus:ring-2 focus:ring-emerald-500 outline-none transition-all" value={formData.masaMula} onChange={e => setFormData({ ...formData, masaMula: e.target.value })} required />
                                </div>
                                <div>
                                    <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1.5 tracking-widest">Masa Tamat</label>
                                    <input type="time" className="w-full bg-slate-50 dark:bg-slate-800 border-none rounded-xl p-3 text-sm focus:ring-2 focus:ring-emerald-500 outline-none transition-all" value={formData.masaTamat} onChange={e => setFormData({ ...formData, masaTamat: e.target.value })} required />
                                </div>
                            </div>
                            <div>
                                <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1.5 tracking-widest">Hari Tasmik</label>
                                <select className="w-full bg-slate-50 dark:bg-slate-800 border-none rounded-xl p-3 text-sm focus:ring-2 focus:ring-emerald-500 outline-none transition-all" value={formData.hari} onChange={e => setFormData({ ...formData, hari: e.target.value })} required>
                                    <option value="Isnin - Rabu">Isnin - Rabu</option>
                                    <option value="Selasa - Khamis">Selasa - Khamis</option>
                                    <option value="Setiap Hari">Setiap Hari</option>
                                </select>
                            </div>
                            <div className="pt-4 flex justify-end gap-3">
                                <button type="button" onClick={() => { setShowAddModal(false); setShowEditModal(false); }} className="px-6 py-2.5 text-xs font-black text-slate-500 uppercase tracking-widest">Batal</button>
                                <button type="submit" disabled={saving} className="bg-emerald-600 text-white px-10 py-2.5 rounded-xl text-xs font-black uppercase tracking-widest shadow-lg shadow-emerald-600/20">{saving ? "Menyimpan..." : "Simpan Data"}</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}

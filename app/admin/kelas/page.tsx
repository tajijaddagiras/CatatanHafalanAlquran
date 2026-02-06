"use client";

import { useState, useEffect } from "react";
import { Header } from "@/components/layout";
import { Card, CardContent, Button, Input, Badge, Select } from "@/components/ui";
import { collection, getDocs, query, where, addDoc, serverTimestamp, doc, updateDoc, deleteDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";

export default function PengurusanKelasPage() {
    const [senaraiKelas, setSenaraiKelas] = useState<any[]>([]);
    const [guruOptions, setGuruOptions] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [searchQuery, setSearchQuery] = useState("");
    const [showAddModal, setShowAddModal] = useState(false);
    const [showEditModal, setShowEditModal] = useState(false);
    const [selectedKelas, setSelectedKelas] = useState<any>(null);
    const [formData, setFormData] = useState({
        nama: "",
        guruId: "", // Simpan ID untuk query
        guruNama: "", // Simpan Nama untuk display
        hari: "",
        masaMula: "",
        masaTamat: ""
    });

    const fetchData = async () => {
        setLoading(true);
        try {
            // Fetch Kelas
            const kSnap = await getDocs(collection(db, "kelas"));
            const kDataRaw = kSnap.docs.map(doc => ({ id: doc.id, ...doc.data() }));

            // Fetch Pelajar Counts
            const kDataWithCounts = await Promise.all(kDataRaw.map(async (k: any) => {
                let count = 0;

                // 1. Coba hitung by ID
                const qId = query(collection(db, "pelajar"), where("kelasId", "==", k.id));
                const sId = await getDocs(qId);
                count = sId.size;

                // 2. Fallback: Coba hitung by Nama (Legacy Support)
                if (count === 0 && k.nama) {
                    const qName = query(collection(db, "pelajar"), where("kelas", "==", k.nama));
                    const sName = await getDocs(qName);
                    if (sName.size > 0) {
                        count = sName.size;
                    }
                }

                return { ...k, pelajarCount: count };
            }));

            setSenaraiKelas(kDataWithCounts);

            // Fetch Gurus for options
            const gSnap = await getDocs(query(collection(db, "users"), where("role", "==", "guru")));
            const gOptions = gSnap.docs.map(doc => ({
                value: doc.id, // Value adalah UID
                label: doc.data().nama // Label adalah Nama
            }));
            setGuruOptions(gOptions);
        } catch (error) {
            console.error("Error fetching kelas data:", error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchData();
    }, []);

    const handleAddKelas = async () => {
        if (!formData.nama || !formData.guruId) {
            alert("Sila isi nama kelas dan lantik guru pembimbing.");
            return;
        }

        setSaving(true);
        try {
            await addDoc(collection(db, "kelas"), {
                nama: formData.nama,
                guruId: formData.guruId,
                guru: formData.guruNama, // Simpan nama di field 'guru' agar kompatibel
                hari: formData.hari,
                masaMula: formData.masaMula,
                masaTamat: formData.masaTamat,
                pelajarCount: 0,
                createdAt: serverTimestamp()
            });

            setFormData({
                nama: "",
                guruId: "",
                guruNama: "",
                hari: "",
                masaMula: "",
                masaTamat: ""
            });
            setShowAddModal(false);
            fetchData(); // Refresh list
        } catch (error) {
            console.error("Error saving kelas:", error);
            alert("Gagal menyimpan data kelas.");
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
            fetchData();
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
            hari: kelas.hari || "",
            masaMula: kelas.masaMula || "",
            masaTamat: kelas.masaTamat || ""
        });
        setShowEditModal(true);
    };

    const handleUpdateKelas = async () => {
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

            setFormData({
                nama: "",
                guruId: "",
                guruNama: "",
                hari: "",
                masaMula: "",
                masaTamat: ""
            });
            setShowEditModal(false);
            setSelectedKelas(null);
            fetchData();
            alert("Kelas berjaya dikemas kini!");
        } catch (error) {
            console.error("Error updating kelas:", error);
            alert("Gagal mengemas kini kelas.");
        } finally {
            setSaving(false);
        }
    };

    const filteredKelas = senaraiKelas.filter(kelas =>
        (kelas.nama || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
        (kelas.guru || "").toLowerCase().includes(searchQuery.toLowerCase())
    );

    return (
        <div>
            <Header
                title="Pengurusan Kelas"
                showBack
                rightAction={
                    <Button size="sm" onClick={() => setShowAddModal(true)}>
                        ➕ Tambah
                    </Button>
                }
            />

            <div className="px-4 py-4">
                {/* Search */}
                <Input
                    placeholder="🔍 Cari nama kelas atau guru..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="mb-4"
                />

                {loading ? (
                    <div className="py-20 text-center">
                        <div className="w-10 h-10 border-4 border-purple-500 border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
                        <p className="text-slate-500">Memuatkan data kelas...</p>
                    </div>
                ) : (
                    <div className="space-y-3">
                        {filteredKelas.map((kelas) => (
                            <Card key={kelas.id} interactive>
                                <div className="flex items-start justify-between">
                                    <div className="flex items-start gap-3">
                                        <div className="w-12 h-12 bg-purple-100 rounded-xl flex items-center justify-center flex-shrink-0">
                                            <span className="text-xl">📚</span>
                                        </div>
                                        <div>
                                            <div className="font-semibold text-slate-800">{kelas.nama || 'Nama Kelas Tidak Set'}</div>
                                            <div className="text-sm text-emerald-600 font-medium">👨‍🏫 {kelas.guru || 'Belum Dilantik'}</div>
                                            <div className="text-sm text-slate-500">👥 {kelas.pelajarCount || 0} Pelajar</div>
                                            <div className="mt-2 text-xs bg-slate-100 text-slate-600 px-2 py-1 rounded-md inline-block">
                                                ⏰ {kelas.hari || 'Tiada Hari'} • {kelas.masaMula || kelas.masa || 'Tiada Masa'}
                                            </div>
                                        </div>
                                    </div>
                                    <div className="flex flex-col gap-2">
                                        <button
                                            onClick={() => openEditModal(kelas)}
                                            className="p-2 text-blue-600 hover:bg-blue-50 rounded-xl transition-colors"
                                            title="Edit Kelas"
                                        >
                                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                                            </svg>
                                        </button>
                                        <button
                                            onClick={() => handleDeleteKelas(kelas.id, kelas.nama)}
                                            className="p-2 text-red-500 hover:bg-red-50 rounded-xl transition-colors"
                                            title="Padam Kelas"
                                        >
                                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                            </svg>
                                        </button>
                                    </div>
                                </div>
                            </Card>
                        ))}

                        {filteredKelas.length === 0 && (
                            <div className="text-center py-12 text-slate-500">
                                <span className="text-4xl block mb-2">📚</span>
                                <p>Tiada kelas dijumpai</p>
                            </div>
                        )}
                    </div>
                )}
            </div>

            {/* Add Modal */}
            {showAddModal && (
                <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
                    <div className="bg-white rounded-3xl w-full max-w-md p-6 animate-in fade-in duration-300 max-h-[90vh] overflow-y-auto">
                        <div className="flex items-center justify-between mb-6">
                            <h2 className="text-xl font-bold text-slate-800">Cipta Kelas Baru</h2>
                            <button onClick={() => setShowAddModal(false)} className="p-2 text-slate-400 hover:text-slate-600 transition-colors">
                                ✕
                            </button>
                        </div>

                        <div className="space-y-4">
                            <Input
                                label="Nama Kelas"
                                placeholder="Contoh: Kelas Hafazan Ar-Raudhah"
                                value={formData.nama}
                                onChange={(e) => setFormData({ ...formData, nama: e.target.value })}
                            />
                            <Select
                                label="Guru Pembimbing"
                                options={guruOptions}
                                placeholder="Pilih Guru"
                                value={formData.guruId}
                                onChange={(e) => {
                                    const selectedGuru = guruOptions.find(opt => opt.value === e.target.value);
                                    setFormData({
                                        ...formData,
                                        guruId: e.target.value,
                                        guruNama: selectedGuru ? selectedGuru.label : ""
                                    });
                                }}
                            />
                            <Input
                                label="Hari Pengajian"
                                placeholder="Contoh: Isnin - Jumaat"
                                value={formData.hari}
                                onChange={(e) => setFormData({ ...formData, hari: e.target.value })}
                            />
                            <div className="grid grid-cols-2 gap-3">
                                <Input
                                    label="Masa Mula"
                                    type="time"
                                    value={formData.masaMula}
                                    onChange={(e) => setFormData({ ...formData, masaMula: e.target.value })}
                                />
                                <Input
                                    label="Masa Tamat"
                                    type="time"
                                    value={formData.masaTamat}
                                    onChange={(e) => setFormData({ ...formData, masaTamat: e.target.value })}
                                />
                            </div>

                            <div className="flex gap-3 pt-6">
                                <Button
                                    variant="secondary"
                                    className="flex-1 rounded-2xl"
                                    onClick={() => setShowAddModal(false)}
                                    disabled={saving}
                                >
                                    Batal
                                </Button>
                                <Button
                                    className="flex-1 rounded-2xl bg-purple-600 hover:bg-purple-700 shadow-lg shadow-purple-500/20"
                                    onClick={handleAddKelas}
                                    disabled={saving}
                                >
                                    {saving ? "Menyimpan..." : "Simpan"}
                                </Button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Edit Modal */}
            {showEditModal && (
                <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
                    <div className="bg-white rounded-3xl w-full max-w-md p-6 animate-in fade-in duration-300 max-h-[90vh] overflow-y-auto">
                        <div className="flex items-center justify-between mb-6">
                            <h2 className="text-xl font-bold text-slate-800">Edit Kelas</h2>
                            <button onClick={() => setShowEditModal(false)} className="p-2 text-slate-400 hover:text-slate-600 transition-colors">
                                ✕
                            </button>
                        </div>

                        <div className="space-y-4">
                            <Input
                                label="Nama Kelas"
                                placeholder="Contoh: Kelas Al-Quran 1"
                                value={formData.nama}
                                onChange={(e) => setFormData({ ...formData, nama: e.target.value })}
                            />

                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-1">Guru Bertugas</label>
                                <Select
                                    options={guruOptions}
                                    placeholder="Pilih Guru"
                                    value={formData.guruId}
                                    onChange={(e) => {
                                        const selectedGuru = guruOptions.find(g => g.value === e.target.value);
                                        setFormData({
                                            ...formData,
                                            guruId: e.target.value,
                                            guruNama: selectedGuru ? selectedGuru.label : ""
                                        });
                                    }}
                                />
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-1">Hari</label>
                                <Select
                                    options={[
                                        { value: "Isnin", label: "Isnin" },
                                        { value: "Selasa", label: "Selasa" },
                                        { value: "Rabu", label: "Rabu" },
                                        { value: "Khamis", label: "Khamis" },
                                        { value: "Jumaat", label: "Jumaat" },
                                        { value: "Sabtu", label: "Sabtu" },
                                        { value: "Ahad", label: "Ahad" },
                                    ]}
                                    placeholder="Pilih Hari"
                                    value={formData.hari}
                                    onChange={(e) => setFormData({ ...formData, hari: e.target.value })}
                                />
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <Input
                                    label="Masa Mula"
                                    type="time"
                                    value={formData.masaMula}
                                    onChange={(e) => setFormData({ ...formData, masaMula: e.target.value })}
                                />
                                <Input
                                    label="Masa Tamat"
                                    type="time"
                                    value={formData.masaTamat}
                                    onChange={(e) => setFormData({ ...formData, masaTamat: e.target.value })}
                                />
                            </div>

                            <div className="flex gap-3 pt-6">
                                <Button
                                    variant="secondary"
                                    className="flex-1 rounded-2xl"
                                    onClick={() => setShowEditModal(false)}
                                    disabled={saving}
                                >
                                    Batal
                                </Button>
                                <Button
                                    className="flex-1 rounded-2xl bg-blue-600 hover:bg-blue-700 shadow-lg shadow-blue-500/20"
                                    onClick={handleUpdateKelas}
                                    disabled={saving}
                                >
                                    {saving ? "Mengemas kini..." : "Simpan Perubahan"}
                                </Button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

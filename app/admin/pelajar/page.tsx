"use client";

import { useState, useEffect } from "react";
import { Header } from "@/components/layout";
import { Card, CardContent, Button, Input, Badge, Select } from "@/components/ui";
import { collection, getDocs, addDoc, serverTimestamp, doc, updateDoc, deleteDoc, query, where } from "firebase/firestore";
import { db } from "@/lib/firebase";

// Demo data
export default function PengurusanPelajarPage() {
    const [senaraiPelajar, setSenaraiPelajar] = useState<any[]>([]);
    const [kelasOptions, setKelasOptions] = useState<any[]>([{ value: "", label: "Semua Kelas" }]);
    const [ibuBapaOptions, setIbuBapaOptions] = useState<any[]>([]); // New State
    const [loading, setLoading] = useState(true);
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
        ibuBapaId: "", // New Field
        namaPenjaga: "",
        telefonPenjaga: "",
        emailPenjaga: ""
    });

    const fetchData = async () => {
        setLoading(true);
        try {
            // Fetch Pelajar
            const pSnap = await getDocs(collection(db, "pelajar"));
            const pData = pSnap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            setSenaraiPelajar(pData);

            // Fetch Kelas for filter
            const kSnap = await getDocs(collection(db, "kelas"));
            const kOptions = kSnap.docs.map(doc => ({
                value: doc.id,
                label: doc.data().nama
            }));
            setKelasOptions([{ value: "", label: "Semua Kelas" }, ...kOptions]);

            // Fetch Ibu Bapa for dropdown
            const uSnap = await getDocs(query(collection(db, "users"), where("role", "==", "ibu-bapa")));
            const uOptions = uSnap.docs.map(doc => {
                const data = doc.data() as any;
                return {
                    value: doc.id,
                    label: `${data.nama} (${data.email})`,
                    originalData: data
                };
            });
            setIbuBapaOptions([{ value: "", label: "Pilih Akaun Penjaga (Jika Ada)" }, ...uOptions]);

        } catch (error) {
            console.error("Error fetching data:", error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchData();
    }, []);

    const handleParentSelect = (e: React.ChangeEvent<HTMLSelectElement>) => {
        const selectedId = e.target.value;
        if (!selectedId) return;

        // Find the selected user data from options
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

    const handleAddPelajar = async () => {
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
                status: "aktif",
                juzukSelesai: 0,
                createdAt: serverTimestamp()
            });

            setFormData({
                nama: "",
                ic: "",
                kelasId: "",
                namaKelas: "",
                ibuBapaId: "",
                namaPenjaga: "",
                telefonPenjaga: "",
                emailPenjaga: ""
            });
            setShowAddModal(false);
            fetchData();
        } catch (error) {
            console.error("Error saving pelajar:", error);
            alert("Gagal menyimpan data pelajar.");
        } finally {
            setSaving(false);
        }
    };

    const handleDeletePelajar = async (id: string, nama: string) => {
        if (!window.confirm(`Adakah anda pasti ingin menghapus pelajar "${nama}"? Tindakan ini tidak boleh dibatalkan.`)) {
            return;
        }

        try {
            await deleteDoc(doc(db, "pelajar", id));
            fetchData();
            alert("Pelajar berjaya dihapus.");
        } catch (error) {
            console.error("Error deleting pelajar:", error);
            alert("Gagal menghapus pelajar.");
        }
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
            emailPenjaga: pelajar.emailPenjaga || ""
        });
        setShowEditModal(true);
    };

    const handleUpdatePelajar = async () => {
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
                emailPenjaga: formData.emailPenjaga
            });

            setShowEditModal(false);
            setSelectedPelajar(null);

            setFormData({
                nama: "",
                ic: "",
                kelasId: "",
                namaKelas: "",
                ibuBapaId: "",
                namaPenjaga: "",
                telefonPenjaga: "",
                emailPenjaga: ""
            });

            fetchData();
            alert("Biodata pelajar berjaya dikemas kini!");
        } catch (error) {
            console.error("Error updating pelajar:", error);
            alert("Gagal mengemas kini data pelajar.");
        } finally {
            setSaving(false);
        }
    };

    const filteredPelajar = senaraiPelajar.filter(pelajar => {
        const matchSearch = (pelajar.nama || "").toLowerCase().includes(searchQuery.toLowerCase());
        const matchKelas = filterKelas === "" || pelajar.kelasId === filterKelas;
        return matchSearch && matchKelas;
    });

    return (
        <div>
            <Header
                title="Pengurusan Pelajar"
                showBack
                rightAction={
                    <Button size="sm" onClick={() => setShowAddModal(true)}>
                        ➕ Tambah
                    </Button>
                }
            />

            <div className="px-4 py-4">
                {/* Search & Filter */}
                <div className="space-y-3 mb-4">
                    <Input
                        placeholder="🔍 Cari nama pelajar..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                    />
                    <Select
                        options={kelasOptions}
                        value={filterKelas}
                        onChange={(e) => setFilterKelas(e.target.value)}
                    />
                </div>

                {loading ? (
                    <div className="py-20 text-center">
                        <div className="w-10 h-10 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
                        <p className="text-slate-500">Memuatkan data pelajar...</p>
                    </div>
                ) : (
                    <>
                        {/* Stats */}
                        <div className="grid grid-cols-3 gap-2 mb-4">
                            <Card className="text-center py-2 bg-emerald-50 border-emerald-200">
                                <div className="text-xl font-bold text-emerald-600">{senaraiPelajar.filter(p => (p.status || "aktif") !== "tidak aktif").length}</div>
                                <div className="text-xs text-slate-600">Aktif</div>
                            </Card>
                            <Card className="text-center py-2 bg-blue-50 border-blue-200">
                                <div className="text-xl font-bold text-blue-600">{senaraiPelajar.length}</div>
                                <div className="text-xs text-slate-600">Jumlah</div>
                            </Card>
                            <Card className="text-center py-2 bg-amber-50 border-amber-200">
                                <div className="text-xl font-bold text-amber-600">
                                    {senaraiPelajar.length > 0
                                        ? Math.round(senaraiPelajar.reduce((a, b) => a + (b.juzukSelesai || 0), 0) / senaraiPelajar.length)
                                        : 0}
                                </div>
                                <div className="text-xs text-slate-600">Avg Juzuk</div>
                            </Card>
                        </div>

                        {/* Results Count */}
                        <p className="text-sm text-slate-500 mb-3">{filteredPelajar.length} pelajar dijumpai</p>

                        {/* List */}
                        <div className="space-y-3">
                            {filteredPelajar.map((pelajar) => (
                                <Card key={pelajar.id} interactive>
                                    <div className="flex items-start justify-between">
                                        <div className="flex items-start gap-3">
                                            <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center flex-shrink-0">
                                                <span className="text-xl">👤</span>
                                            </div>
                                            <div>
                                                <div className="font-semibold text-slate-800">{pelajar.nama || 'Nama Tidak Set'}</div>
                                                <div className="text-sm text-slate-500">📚 {pelajar.kelas || 'Tiada Kelas'}</div>
                                                <div className="text-sm text-slate-500">👪 {pelajar.namaPenjaga || 'Tiada Info Penjaga'}</div>
                                                <div className="flex items-center gap-2 mt-2">
                                                    <Badge variant={(pelajar.status || "aktif") !== "tidak aktif" ? "success" : "default"} size="sm">
                                                        {(pelajar.status || "aktif") !== "tidak aktif" ? "✓ Aktif" : "Tidak Aktif"}
                                                    </Badge>
                                                    <span className="text-xs text-emerald-600 font-medium">Juzuk {pelajar.juzukSelesai || 0}/30</span>
                                                </div>
                                            </div>
                                        </div>
                                        <div className="flex flex-col gap-2">
                                            <button
                                                onClick={() => openEditModal(pelajar)}
                                                className="p-2 text-blue-600 hover:bg-blue-50 rounded-xl transition-colors"
                                                title="Edit Pelajar"
                                            >
                                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                                                </svg>
                                            </button>
                                            <button
                                                onClick={() => handleDeletePelajar(pelajar.id, pelajar.nama)}
                                                className="p-2 text-red-500 hover:bg-red-50 rounded-xl transition-colors"
                                                title="Padam Pelajar"
                                            >
                                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                                </svg>
                                            </button>
                                        </div>
                                    </div>
                                </Card>
                            ))}
                        </div>

                        {filteredPelajar.length === 0 && (
                            <div className="text-center py-12 text-slate-500">
                                <span className="text-4xl block mb-2">🔍</span>
                                <p>Tiada pelajar dijumpai</p>
                            </div>
                        )}
                    </>
                )}
            </div>

            {/* Add Modal */}
            {showAddModal && (
                <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
                    <div className="bg-white rounded-3xl w-full max-w-md p-6 animate-in fade-in duration-300 max-h-[90vh] overflow-y-auto">
                        <div className="flex items-center justify-between mb-6">
                            <h2 className="text-xl font-bold text-slate-800">Tambah Pelajar Baru</h2>
                            <button onClick={() => setShowAddModal(false)} className="p-2 text-slate-400 hover:text-slate-600 transition-colors">
                                ✕
                            </button>
                        </div>

                        <div className="space-y-4">
                            <Input
                                label="Nama Penuh"
                                placeholder="Nama pelajar..."
                                value={formData.nama}
                                onChange={(e) => setFormData({ ...formData, nama: e.target.value })}
                            />
                            <Input
                                label="No. IC / MyKid"
                                placeholder="XXXXXX-XX-XXXX"
                                value={formData.ic}
                                onChange={(e) => setFormData({ ...formData, ic: e.target.value })}
                            />
                            <Select
                                label="Kelas"
                                options={kelasOptions.slice(1)}
                                placeholder="Pilih kelas"
                                value={formData.kelasId}
                                onChange={(e) => {
                                    const selectedOption = kelasOptions.find(opt => opt.value === e.target.value);
                                    setFormData({
                                        ...formData,
                                        kelasId: e.target.value,
                                        namaKelas: selectedOption ? selectedOption.label : ""
                                    });
                                }}
                            />

                            <hr className="my-4 border-slate-100" />
                            <h3 className="text-sm font-semibold text-slate-500 mb-2">Maklumat Penjaga</h3>

                            <Select
                                label="Pilih Akaun Penjaga"
                                options={ibuBapaOptions}
                                value={formData.ibuBapaId}
                                onChange={handleParentSelect}
                                className="bg-blue-50 border-blue-200"
                            />

                            {/* Info Penjaga Preview */}
                            {formData.ibuBapaId ? (
                                <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100 flex items-start gap-3 mt-2">
                                    <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center flex-shrink-0 text-lg">
                                        👪
                                    </div>
                                    <div>
                                        <div className="font-semibold text-slate-800">{formData.namaPenjaga}</div>
                                        <div className="text-sm text-slate-500 flex flex-col">
                                            <span>📧 {formData.emailPenjaga}</span>
                                            <span>📱 {formData.telefonPenjaga}</span>
                                        </div>
                                    </div>
                                </div>
                            ) : (
                                <div className="text-sm text-amber-600 bg-amber-50 px-3 py-2 rounded-lg">
                                    * Sila pilih akaun penjaga untuk mengisi maklumat automatik.
                                </div>
                            )}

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
                                    className="flex-1 rounded-2xl bg-blue-600 hover:bg-blue-700 shadow-lg shadow-blue-500/20"
                                    onClick={handleAddPelajar}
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
                            <h2 className="text-xl font-bold text-slate-800">Edit Data Pelajar</h2>
                            <button onClick={() => setShowEditModal(false)} className="p-2 text-slate-400 hover:text-slate-600 transition-colors">
                                ✕
                            </button>
                        </div>

                        <div className="space-y-4">
                            <Input
                                label="Nama Penuh"
                                placeholder="Nama pelajar..."
                                value={formData.nama}
                                onChange={(e) => setFormData({ ...formData, nama: e.target.value })}
                            />
                            <Input
                                label="No. IC / MyKid"
                                placeholder="XXXXXX-XX-XXXX"
                                value={formData.ic}
                                onChange={(e) => setFormData({ ...formData, ic: e.target.value })}
                            />
                            <Select
                                label="Kelas"
                                options={kelasOptions.slice(1)}
                                placeholder="Pilih kelas"
                                value={formData.kelasId}
                                onChange={(e) => {
                                    const selectedOption = kelasOptions.find(opt => opt.value === e.target.value);
                                    setFormData({
                                        ...formData,
                                        kelasId: e.target.value,
                                        namaKelas: selectedOption ? selectedOption.label : ""
                                    });
                                }}
                            />

                            <hr className="my-4 border-slate-100" />
                            <h3 className="text-sm font-semibold text-slate-500 mb-2">Maklumat Penjaga</h3>

                            <Select
                                label="Pilih Akaun Penjaga"
                                options={ibuBapaOptions}
                                value={formData.ibuBapaId}
                                onChange={handleParentSelect}
                                className="bg-blue-50 border-blue-200"
                            />

                            {/* Info Penjaga Preview */}
                            {formData.ibuBapaId ? (
                                <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100 flex items-start gap-3 mt-2">
                                    <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center flex-shrink-0 text-lg">
                                        👪
                                    </div>
                                    <div>
                                        <div className="font-semibold text-slate-800">{formData.namaPenjaga}</div>
                                        <div className="text-sm text-slate-500 flex flex-col">
                                            <span>📧 {formData.emailPenjaga}</span>
                                            <span>📱 {formData.telefonPenjaga}</span>
                                        </div>
                                    </div>
                                </div>
                            ) : (
                                <div className="text-sm text-amber-600 bg-amber-50 px-3 py-2 rounded-lg">
                                    * Sila pilih akaun penjaga untuk mengisi maklumat automatik.
                                </div>
                            )}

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
                                    onClick={handleUpdatePelajar}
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

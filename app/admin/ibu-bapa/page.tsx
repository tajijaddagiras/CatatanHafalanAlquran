"use client";

import { useState, useEffect } from "react";
import { Header } from "@/components/layout";
import { Card, Button, Input, Badge } from "@/components/ui";
import { collection, getDocs, query, where, serverTimestamp, setDoc, doc, updateDoc, deleteDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { initializeApp, deleteApp } from "firebase/app";
import { getAuth, createUserWithEmailAndPassword, signOut } from "firebase/auth";

export default function PengurusanIbuBapaPage() {
    const [senaraiIbuBapa, setSenaraiIbuBapa] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [searchQuery, setSearchQuery] = useState("");
    const [showAddModal, setShowAddModal] = useState(false);
    const [showEditModal, setShowEditModal] = useState(false);
    const [selectedUser, setSelectedUser] = useState<any>(null);
    const [formData, setFormData] = useState({
        nama: "",
        email: "",
        telefon: "",
        kataSandi: "",
        status: "aktif"
    });

    const fetchIbuBapa = async () => {
        setLoading(true);
        try {
            const q = query(collection(db, "users"), where("role", "==", "ibu-bapa"));
            const querySnapshot = await getDocs(q);
            const data = querySnapshot.docs.map(doc => ({
                id: doc.id,
                ...doc.data()
            }));
            setSenaraiIbuBapa(data);
        } catch (error) {
            console.error("Error fetching ibu bapa:", error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchIbuBapa();
    }, []);

    const handleAddUser = async () => {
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
            // 1. Inisialisasi Secondary App untuk pendaftaran user tanpa logout Admin
            const firebaseConfig = {
                apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
                authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
                projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
                storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
                messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
                appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
            };

            const secondaryAppName = `secondary-app-parent-${Date.now()}`;
            secondaryApp = initializeApp(firebaseConfig, secondaryAppName);
            const secondaryAuth = getAuth(secondaryApp);

            // 2. Buat User di Firebase Auth
            const userCredential = await createUserWithEmailAndPassword(
                secondaryAuth,
                formData.email,
                formData.kataSandi
            );
            const newUserId = userCredential.user.uid;

            // 3. Simpan Profil ke Firestore
            await setDoc(doc(db, "users", newUserId), {
                uid: newUserId,
                nama: formData.nama,
                email: formData.email,
                telefon: formData.telefon,
                role: "ibu-bapa",
                status: "aktif",
                createdAt: serverTimestamp()
            });

            // 4. Logout dari Secondary App
            await signOut(secondaryAuth);

            setFormData({ nama: "", email: "", telefon: "", kataSandi: "", status: "aktif" });
            setShowAddModal(false);
            fetchIbuBapa();
            alert("Akaun Ibu Bapa berjaya didaftarkan!");
        } catch (error: any) {
            console.error("Error saving user:", error);
            if (error.code === 'auth/email-already-in-use') {
                alert("E-mel ini sudah didaftarkan.");
            } else {
                alert("Gagal menyimpan data: " + error.message);
            }
        } finally {
            if (secondaryApp) {
                await deleteApp(secondaryApp);
            }
            setSaving(false);
        }
    };

    const handleDeleteUser = async (id: string, nama: string) => {
        if (!window.confirm(`Adakah anda pasti ingin menghapus akaun "${nama}"? Data login akan hilang.`)) {
            return;
        }

        try {
            await deleteDoc(doc(db, "users", id));
            fetchIbuBapa();
            alert("Akaun berjaya dihapus.");
        } catch (error) {
            console.error("Error deleting user:", error);
            alert("Gagal menghapus akaun.");
        }
    };

    const handleEditUser = async () => {
        if (!selectedUser) return;
        if (!formData.nama) {
            alert("Sila isi nama.");
            return;
        }

        setSaving(true);
        try {
            await updateDoc(doc(db, "users", selectedUser.id), {
                nama: formData.nama,
                telefon: formData.telefon,
                status: formData.status
            });

            setShowEditModal(false);
            setSelectedUser(null);
            fetchIbuBapa();
            alert("Data berjaya dikemas kini!");
        } catch (error) {
            console.error("Error updating user:", error);
            alert("Gagal mengemas kini data.");
        } finally {
            setSaving(false);
        }
    };

    const openEditModal = (user: any) => {
        setSelectedUser(user);
        setFormData({
            nama: user.nama || "",
            email: user.email || "",
            telefon: user.telefon || "",
            kataSandi: "",
            status: user.status || "aktif"
        });
        setShowEditModal(true);
    };

    const filteredList = senaraiIbuBapa.filter(user =>
        (user.nama || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
        (user.email || "").toLowerCase().includes(searchQuery.toLowerCase())
    );

    return (
        <div>
            <Header
                title="Pengurusan Ibu Bapa"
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
                    placeholder="🔍 Cari nama atau email..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="mb-4"
                />

                {loading ? (
                    <div className="py-20 text-center">
                        <div className="w-10 h-10 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
                        <p className="text-slate-500">Memuatkan senarai akaun...</p>
                    </div>
                ) : (
                    <>
                        {/* Stats */}
                        <div className="grid grid-cols-2 gap-3 mb-4">
                            <Card className="text-center py-3 bg-blue-50 border-blue-200">
                                <div className="text-2xl font-bold text-blue-600">
                                    {senaraiIbuBapa.filter(u => u.status !== "tidak aktif").length}
                                </div>
                                <div className="text-xs text-slate-600">Akaun Aktif</div>
                            </Card>
                            <Card className="text-center py-3 bg-slate-50 border-slate-200">
                                <div className="text-2xl font-bold text-slate-600">
                                    {senaraiIbuBapa.filter(u => u.status === "tidak aktif").length}
                                </div>
                                <div className="text-xs text-slate-600">Tidak Aktif</div>
                            </Card>
                        </div>

                        {/* List */}
                        <div className="space-y-3">
                            {filteredList.map((user) => (
                                <Card key={user.id} interactive>
                                    <div className="flex items-start justify-between">
                                        <div className="flex items-start gap-3">
                                            <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center flex-shrink-0">
                                                <span className="text-xl">👪</span>
                                            </div>
                                            <div>
                                                <div className="font-semibold text-slate-800">{user.nama || 'Nama Tidak Set'}</div>
                                                <div className="text-sm text-slate-500">{user.email}</div>
                                                <div className="text-sm text-slate-500">📱 {user.telefon || 'Tiada No. Tel'}</div>
                                                <div className="flex items-center gap-2 mt-2">
                                                    <Badge variant={user.status !== "tidak aktif" ? "success" : "default"} size="sm">
                                                        {user.status !== "tidak aktif" ? "✓ Aktif" : "Tidak Aktif"}
                                                    </Badge>
                                                </div>
                                            </div>
                                        </div>
                                        <div className="flex flex-col gap-2">
                                            <button
                                                onClick={() => openEditModal(user)}
                                                className="p-2 text-blue-600 hover:bg-blue-50 rounded-xl transition-colors"
                                                title="Edit Akaun"
                                            >
                                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                                                </svg>
                                            </button>
                                            <button
                                                onClick={() => handleDeleteUser(user.id, user.nama)}
                                                className="p-2 text-red-500 hover:bg-red-50 rounded-xl transition-colors"
                                                title="Padam Akaun"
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

                        {filteredList.length === 0 && (
                            <div className="text-center py-12 text-slate-500">
                                <span className="text-4xl block mb-2">🔍</span>
                                <p>Tiada akaun dijumpai</p>
                            </div>
                        )}
                    </>
                )}
            </div>

            {/* Add Modal */}
            {showAddModal && (
                <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
                    <div className="bg-white rounded-3xl w-full max-w-md p-6 animate-in fade-in duration-300">
                        <div className="flex items-center justify-between mb-6">
                            <h2 className="text-xl font-bold text-slate-800">Tambah Akaun Ibu Bapa</h2>
                            <button onClick={() => setShowAddModal(false)} className="p-2 text-slate-400 hover:text-slate-600 transition-colors">
                                ✕
                            </button>
                        </div>

                        <div className="space-y-4">
                            <Input
                                label="Nama Penuh Penjaga"
                                placeholder="Nama..."
                                value={formData.nama}
                                onChange={(e) => setFormData({ ...formData, nama: e.target.value })}
                            />
                            <Input
                                label="E-mel (Username Login)"
                                type="email"
                                placeholder="contoh@email.com"
                                value={formData.email}
                                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                            />
                            <Input
                                label="No. Telefon"
                                type="tel"
                                placeholder="012-3456789"
                                value={formData.telefon}
                                onChange={(e) => setFormData({ ...formData, telefon: e.target.value })}
                            />
                            <Input
                                label="Kata Laluan"
                                type="password"
                                placeholder="Min. 6 aksara"
                                value={formData.kataSandi}
                                onChange={(e) => setFormData({ ...formData, kataSandi: e.target.value })}
                            />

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
                                    onClick={handleAddUser}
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
                    <div className="bg-white rounded-3xl w-full max-w-md p-6 animate-in fade-in zoom-in duration-300">
                        <div className="flex items-center justify-between mb-6">
                            <h2 className="text-xl font-bold text-slate-800">Edit Data Akaun</h2>
                            <button onClick={() => setShowEditModal(false)} className="p-2 text-slate-400 hover:text-slate-600 transition-colors">
                                ✕
                            </button>
                        </div>

                        <div className="space-y-4">
                            <Input
                                label="Nama Penuh"
                                placeholder="Nama..."
                                value={formData.nama}
                                onChange={(e) => setFormData({ ...formData, nama: e.target.value })}
                            />
                            <Input
                                label="E-mel (Tidak boleh diubah)"
                                type="email"
                                value={formData.email}
                                disabled
                                className="bg-slate-50 text-slate-500"
                            />
                            <Input
                                label="No. Telefon"
                                type="tel"
                                placeholder="012-3456789"
                                value={formData.telefon}
                                onChange={(e) => setFormData({ ...formData, telefon: e.target.value })}
                            />

                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-1">Status</label>
                                <select
                                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all text-slate-800"
                                    value={formData.status}
                                    onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                                >
                                    <option value="aktif">Aktif</option>
                                    <option value="tidak aktif">Tidak Aktif</option>
                                </select>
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
                                    onClick={handleEditUser}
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

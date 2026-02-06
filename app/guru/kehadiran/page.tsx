"use client";

import { useState, useEffect } from "react";
import { Header } from "@/components/layout";
import { Card, Button, Select } from "@/components/ui";
import { useAuth } from "@/contexts/AuthContext";
import { collection, query, where, getDocs, addDoc, serverTimestamp } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { Kelas } from "@/types";
import { useRouter } from "next/navigation";

export default function KehadiranPage() {
    const { user } = useAuth();
    const router = useRouter();
    const [senaraiKelas, setSenaraiKelas] = useState<Kelas[]>([]);
    const [selectedKelas, setSelectedKelas] = useState("");
    const [senaraiPelajar, setSenaraiPelajar] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [tarikh, setTarikh] = useState(new Date().toISOString().split("T")[0]);

    // Fetch Kelas Guru
    useEffect(() => {
        if (!user) return;
        const fetchKelas = async () => {
            try {
                const q = query(collection(db, "kelas"), where("guruId", "==", user.uid));
                const snap = await getDocs(q);
                const data = snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Kelas));
                setSenaraiKelas(data);

                if (data.length > 0) {
                    setSelectedKelas(data[0].id);
                }
            } catch (error) {
                console.error("Error fetching kelas:", error);
            } finally {
                setLoading(false);
            }
        };
        fetchKelas();
    }, [user]);

    // Fetch Pelajar by Kelas
    useEffect(() => {
        if (!selectedKelas) return;

        const fetchPelajar = async () => {
            try {
                // Cari data pelajar berdasarkan kelasId
                let q = query(collection(db, "pelajar"), where("kelasId", "==", selectedKelas));
                let snap = await getDocs(q);

                // Fallback legacy (cari by nama kelas)
                if (snap.empty) {
                    const kelasData = senaraiKelas.find(k => k.id === selectedKelas);
                    if (kelasData?.nama) {
                        q = query(collection(db, "pelajar"), where("kelas", "==", kelasData.nama));
                        snap = await getDocs(q);
                    }
                }

                const pelajarData = snap.docs.map(doc => ({
                    id: doc.id,
                    ...doc.data(),
                    status: "hadir" // Default status 'hadir'
                }));
                // Sort by nama
                pelajarData.sort((a: any, b: any) => a.nama.localeCompare(b.nama));

                setSenaraiPelajar(pelajarData);
            } catch (error) {
                console.error("Error fetching pelajar:", error);
            }
        };
        fetchPelajar();
    }, [selectedKelas, senaraiKelas]);

    const toggleStatus = (id: string, newStatus: string) => {
        setSenaraiPelajar(prev =>
            prev.map(p => p.id === id ? { ...p, status: newStatus } : p)
        );
    };

    const handleSimpan = async () => {
        if (!selectedKelas || senaraiPelajar.length === 0) return;

        setSaving(true);
        try {
            const promises = senaraiPelajar.map(p =>
                addDoc(collection(db, "kehadiran"), {
                    pelajarId: p.id,
                    pelajarNama: p.nama,
                    kelasId: selectedKelas,
                    guruId: user?.uid,
                    tarikh: tarikh,
                    status: p.status, // 'hadir' | 'tidak-hadir'
                    createdAt: serverTimestamp()
                })
            );

            await Promise.all(promises);

            alert("Kehadiran berjaya disimpan!");
            router.push("/guru");
        } catch (error) {
            console.error("Error saving kehadiran:", error);
            alert("Gagal menyimpan kehadiran.");
        } finally {
            setSaving(false);
        }
    };

    if (loading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-slate-50">
                <div className="text-center">
                    <div className="w-12 h-12 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
                    <p className="text-slate-600 font-medium">Memuatkan data...</p>
                </div>
            </div>
        );
    }

    const hadirCount = senaraiPelajar.filter(p => p.status === 'hadir').length;
    const hadirPercentage = senaraiPelajar.length > 0
        ? Math.round((hadirCount / senaraiPelajar.length) * 100)
        : 0;

    return (
        <div>
            <Header title="Penandaan Kehadiran" showBack />

            <div className="px-4 py-4 space-y-4 pb-8">
                {/* Control Panel (White Box Style as requested) */}
                <div className="bg-white rounded-2xl p-4 border border-slate-200">
                    <Select
                        label="Pilih Kelas"
                        value={selectedKelas}
                        onChange={(e) => setSelectedKelas(e.target.value)}
                    >
                        {senaraiKelas.map((k) => (
                            <option key={k.id} value={k.id}>{k.nama}</option>
                        ))}
                    </Select>

                    <div className="mt-3 grid grid-cols-2 gap-4">
                        <div className="form-control w-full">
                            <label className="label py-0 mb-1">
                                <span className="label-text text-xs font-bold text-slate-500 uppercase">Tarikh</span>
                            </label>
                            <input
                                type="date"
                                className="input input-sm input-bordered w-full rounded-lg bg-slate-50 border-slate-200 text-xs"
                                value={tarikh}
                                onChange={(e) => setTarikh(e.target.value)}
                            />
                        </div>
                        <div className="flex flex-col justify-end items-end">
                            <span className="text-xs text-slate-500 mb-1">Peratus Hadir</span>
                            <span className="font-bold text-emerald-600 text-lg">{hadirPercentage}%</span>
                        </div>
                    </div>
                </div>

                {/* Student List (Card Style as requested) */}
                <div className="space-y-3">
                    {senaraiPelajar.length > 0 ? (
                        senaraiPelajar.map((p) => (
                            <Card key={p.id}>
                                <div className="flex items-center justify-between">
                                    <span className="font-medium text-slate-800">{p.nama}</span>
                                    <div className="flex gap-2">
                                        <button
                                            onClick={() => toggleStatus(p.id, 'hadir')}
                                            className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all ${p.status === 'hadir'
                                                ? 'bg-emerald-500 text-white shadow-md'
                                                : 'bg-slate-100 text-slate-400 hover:bg-slate-200'
                                                }`}
                                        >
                                            ✓
                                        </button>
                                        <button
                                            onClick={() => toggleStatus(p.id, 'tidak-hadir')}
                                            className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all ${p.status === 'tidak-hadir'
                                                ? 'bg-red-500 text-white shadow-md'
                                                : 'bg-slate-100 text-slate-400 hover:bg-slate-200'
                                                }`}
                                        >
                                            ✕
                                        </button>
                                    </div>
                                </div>
                            </Card>
                        ))
                    ) : (
                        <div className="text-center py-12 text-slate-400 bg-slate-50 rounded-2xl border border-dashed border-slate-200">
                            <p>Tiada pelajar dalam kelas ini.</p>
                        </div>
                    )}
                </div>
                {/* Action Button (Static) */}
                <div className="mt-6">
                    <Button
                        size="lg"
                        className="w-full shadow-lg shadow-emerald-500/20 bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl py-6"
                        onClick={handleSimpan}
                        disabled={saving || senaraiPelajar.length === 0}
                    >
                        {saving ? "Menyimpan..." : "💾 Simpan Kehadiran"}
                    </Button>
                </div>
            </div>
        </div>
    );
}

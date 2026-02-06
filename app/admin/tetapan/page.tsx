"use client";

import { useState, useEffect } from "react";
import { Header } from "@/components/layout";
import { Card, Input, Button, Select } from "@/components/ui";
import { doc, getDoc, setDoc, serverTimestamp } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/contexts/AuthContext";

const TETAPAN_DOC_ID = "tetapan_utama";

export default function TetapanSistemPage() {
    const { user } = useAuth();
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    // State untuk semua tetapan
    const [tetapan, setTetapan] = useState({
        namaInstitusi: "",
        alamat: "",
        emelRasmi: "",
        noTelefon: "",
        notifikasiWhatsApp: true,
        rakamanSuaraAktif: true,
        formatGred: "abc"
    });

    // Fetch tetapan dari Firestore
    useEffect(() => {
        const fetchTetapan = async () => {
            try {
                const docRef = doc(db, "tetapan", TETAPAN_DOC_ID);
                const docSnap = await getDoc(docRef);

                if (docSnap.exists()) {
                    const data = docSnap.data();
                    setTetapan({
                        namaInstitusi: data.namaInstitusi || "",
                        alamat: data.alamat || "",
                        emelRasmi: data.emelRasmi || "",
                        noTelefon: data.noTelefon || "",
                        notifikasiWhatsApp: data.notifikasiWhatsApp ?? true,
                        rakamanSuaraAktif: data.rakamanSuaraAktif ?? true,
                        formatGred: data.formatGred || "abc"
                    });
                }
            } catch (error) {
                console.error("Error fetching tetapan:", error);
            } finally {
                setLoading(false);
            }
        };

        fetchTetapan();
    }, []);

    // Simpan tetapan ke Firestore
    const handleSave = async () => {
        setSaving(true);
        try {
            const docRef = doc(db, "tetapan", TETAPAN_DOC_ID);
            await setDoc(docRef, {
                ...tetapan,
                updatedAt: serverTimestamp(),
                updatedBy: user?.uid || "unknown"
            }, { merge: true });

            alert("Tetapan berjaya disimpan!");
        } catch (error) {
            console.error("Error saving tetapan:", error);
            alert("Gagal menyimpan tetapan. Sila cuba lagi.");
        } finally {
            setSaving(false);
        }
    };

    // Toggle handler untuk switch
    const toggleSetting = (key: "notifikasiWhatsApp" | "rakamanSuaraAktif") => {
        setTetapan(prev => ({ ...prev, [key]: !prev[key] }));
    };

    if (loading) {
        return (
            <div>
                <Header title="Tetapan Sistem" showBack />
                <div className="py-20 text-center">
                    <div className="w-10 h-10 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
                    <p className="text-slate-500">Memuatkan tetapan...</p>
                </div>
            </div>
        );
    }

    return (
        <div>
            <Header title="Tetapan Sistem" showBack />

            <div className="px-4 py-4 space-y-6">
                {/* Profil Institusi */}
                <Card>
                    <h3 className="font-semibold text-slate-800 mb-4 flex items-center gap-2">
                        <span>🏫</span> Profil Institusi
                    </h3>
                    <div className="space-y-4">
                        <Input
                            label="Nama Pusat Tahfiz / Sekolah"
                            placeholder="Masukkan nama institusi..."
                            value={tetapan.namaInstitusi}
                            onChange={(e) => setTetapan({ ...tetapan, namaInstitusi: e.target.value })}
                        />
                        <Input
                            label="Alamat"
                            placeholder="Masukkan alamat penuh..."
                            value={tetapan.alamat}
                            onChange={(e) => setTetapan({ ...tetapan, alamat: e.target.value })}
                        />
                        <Input
                            label="E-mel Rasmi"
                            type="email"
                            placeholder="contoh@institusi.edu.my"
                            value={tetapan.emelRasmi}
                            onChange={(e) => setTetapan({ ...tetapan, emelRasmi: e.target.value })}
                        />
                        <Input
                            label="No. Telefon"
                            type="tel"
                            placeholder="03-xxxx xxxx"
                            value={tetapan.noTelefon}
                            onChange={(e) => setTetapan({ ...tetapan, noTelefon: e.target.value })}
                        />
                    </div>
                </Card>

                {/* Konfigurasi Tasmik */}
                <Card>
                    <h3 className="font-semibold text-slate-800 mb-4 flex items-center gap-2">
                        <span>⚙️</span> Konfigurasi Tasmik
                    </h3>
                    <div className="space-y-4">
                        {/* Toggle: Notifikasi WhatsApp */}
                        <button
                            type="button"
                            onClick={() => toggleSetting("notifikasiWhatsApp")}
                            className="w-full flex items-center justify-between p-3 bg-slate-50 rounded-xl hover:bg-slate-100 transition-colors"
                        >
                            <div className="text-left">
                                <div className="text-sm font-medium text-slate-800">Notifikasi WhatsApp Otomatik</div>
                                <div className="text-xs text-slate-500">Hantar terus setelah guru simpan rekod</div>
                            </div>
                            <div className={`w-12 h-6 rounded-full relative transition-colors ${tetapan.notifikasiWhatsApp ? 'bg-emerald-500' : 'bg-slate-300'}`}>
                                <div className={`absolute top-1 w-4 h-4 bg-white rounded-full transition-all ${tetapan.notifikasiWhatsApp ? 'right-1' : 'left-1'}`}></div>
                            </div>
                        </button>

                        {/* Toggle: Rakaman Suara */}
                        <button
                            type="button"
                            onClick={() => toggleSetting("rakamanSuaraAktif")}
                            className="w-full flex items-center justify-between p-3 bg-slate-50 rounded-xl hover:bg-slate-100 transition-colors"
                        >
                            <div className="text-left">
                                <div className="text-sm font-medium text-slate-800">Rakaman Suara Aktif</div>
                                <div className="text-xs text-slate-500">Benarkan guru merakam kesalahan tajwid</div>
                            </div>
                            <div className={`w-12 h-6 rounded-full relative transition-colors ${tetapan.rakamanSuaraAktif ? 'bg-emerald-500' : 'bg-slate-300'}`}>
                                <div className={`absolute top-1 w-4 h-4 bg-white rounded-full transition-all ${tetapan.rakamanSuaraAktif ? 'right-1' : 'left-1'}`}></div>
                            </div>
                        </button>

                        <Select
                            label="Format Gred Utama"
                            options={[
                                { value: 'abc', label: 'ABC (A, B, C)' },
                                { value: 'num', label: 'Mumtaz, Jayyid, Maqbul' }
                            ]}
                            value={tetapan.formatGred}
                            onChange={(e) => setTetapan({ ...tetapan, formatGred: e.target.value })}
                        />
                    </div>
                </Card>

                {/* Keselamatan */}
                <Card>
                    <h3 className="font-semibold text-slate-800 mb-4 flex items-center gap-2">
                        <span>🔒</span> Keselamatan
                    </h3>
                    <Button variant="secondary" className="w-full text-sm">
                        Tukar Kata Laluan Admin
                    </Button>
                </Card>

                <Button
                    className="w-full py-4 shadow-xl"
                    onClick={handleSave}
                    disabled={saving}
                >
                    {saving ? "Menyimpan..." : "💾 Simpan Semua Tetapan"}
                </Button>

                <div className="text-center py-4 text-xs text-slate-400">
                    Tasmik App Version 1.0.0 (Building Beta)
                </div>
            </div>
        </div>
    );
}

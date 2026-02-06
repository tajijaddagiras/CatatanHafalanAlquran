"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/contexts/AuthContext";
import { PageHeader } from "@/components/layout";
import { Card, CardContent, Badge, KhatamProgress, Button } from "@/components/ui";
import {
    getPelajarByPenjagaId,
    getRekodTasmikByPelajarId
} from "@/lib/db";
import { Pelajar, RekodTasmik } from "@/types";
import { db } from "@/lib/firebase";
import { doc, updateDoc } from "firebase/firestore";

export default function IbuBapaDashboard() {
    const { user, userRole, loading: authLoading } = useAuth();
    const [senaraiAnak, setSenaraiAnak] = useState<Pelajar[]>([]);
    const [selectedAnak, setSelectedAnak] = useState<Pelajar | null>(null);
    const [rekodTerkini, setRekodTerkini] = useState<RekodTasmik[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (!user) return;

        const fetchData = async () => {
            try {
                const anakData = await getPelajarByPenjagaId(user.uid);
                setSenaraiAnak(anakData);
                if (anakData.length > 0) {
                    setSelectedAnak(anakData[0]);
                }
            } catch (error) {
                console.error("Error fetching parent data:", error);
            } finally {
                setLoading(false);
            }
        };

        fetchData();
    }, [user]);

    useEffect(() => {
        if (!selectedAnak) return;

        const unsubscribe = getRekodTasmikByPelajarId(selectedAnak.id, (rekods) => {
            setRekodTerkini(rekods.slice(0, 5));
        });

        return () => unsubscribe();
    }, [selectedAnak]);

    const handleSahkan = async (rekodId: string) => {
        try {
            await updateDoc(doc(db, "rekod_tasmik", rekodId), {
                disahkan: true
            });
        } catch (error) {
            console.error("Error verifying record:", error);
        }
    };

    if (authLoading || (loading && userRole === "ibu-bapa")) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-800">
                <div className="flex flex-col items-center gap-3">
                    <div className="w-12 h-12 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin"></div>
                    <p className="text-slate-500 font-medium">Memuatkan data anak-anak...</p>
                </div>
            </div>
        );
    }

    if (userRole !== "ibu-bapa" && userRole !== "admin") {
        return (
            <div className="p-8 text-center min-h-screen flex flex-col items-center justify-center bg-slate-50 text-slate-800">
                <div className="text-6xl mb-4">🚫</div>
                <h1 className="text-2xl font-bold text-red-600 mb-2">Akses Ditolak</h1>
                <p className="text-slate-600 mb-6">Anda tidak mempunyai kebenaran sebagai Ibu Bapa untuk melihat halaman ini.</p>
                <Link href="/login" className="inline-flex items-center justify-center px-6 py-3 bg-emerald-600 text-white font-semibold rounded-2xl hover:bg-emerald-700 transition-colors shadow-lg shadow-emerald-500/20">
                    Kembali ke Login
                </Link>
            </div>
        );
    }

    if (senaraiAnak.length === 0) {
        return (
            <div className="min-h-screen bg-slate-50">
                <PageHeader userName={user?.displayName || "Ibu Bapa"} />
                <div className="px-6 py-20 text-center">
                    <div className="text-6xl mb-4">🏠</div>
                    <h2 className="text-xl font-bold text-slate-800 mb-2">Tiada Data Anak</h2>
                    <p className="text-slate-500">Sila hubungi pihak sekolah untuk pendaftaran anak anda ke dalam sistem.</p>
                </div>
            </div>
        );
    }

    return (
        <div>
            <PageHeader
                userName={user?.displayName || "Ibu Bapa"}
                notificationCount={0}
            />

            <div className="px-4 -mt-4">
                {/* Anak Selector (If more than 1) */}
                {senaraiAnak.length > 1 && (
                    <div className="flex gap-2 mb-4 overflow-x-auto pb-2 scrollbar-none">
                        {senaraiAnak.map((anak) => (
                            <button
                                key={anak.id}
                                onClick={() => setSelectedAnak(anak)}
                                className={`px-4 py-2 rounded-full text-xs font-semibold whitespace-nowrap transition-all ${selectedAnak?.id === anak.id
                                    ? "bg-emerald-600 text-white shadow-md shadow-emerald-200"
                                    : "bg-white text-slate-500 border border-slate-200"
                                    }`}
                            >
                                {anak.nama}
                            </button>
                        ))}
                    </div>
                )}

                {/* Anak Card */}
                {selectedAnak && (
                    <Card className="mb-4">
                        <div className="flex items-center gap-3 mb-4">
                            <div className="w-14 h-14 bg-emerald-100 rounded-full flex items-center justify-center">
                                <span className="text-2xl">👤</span>
                            </div>
                            <div>
                                <h2 className="font-semibold text-lg text-slate-800">{selectedAnak.nama}</h2>
                                <p className="text-sm text-slate-500">ID: {selectedAnak.id}</p>
                            </div>
                        </div>

                        {rekodTerkini.length > 0 ? (
                            <div className="bg-emerald-50 rounded-xl p-4 mb-4 border border-emerald-100">
                                <div className="flex items-center gap-2 mb-1">
                                    <span className="text-lg">📖</span>
                                    <span className="text-xs text-emerald-700 font-bold uppercase tracking-wider">Bacaan Terkini:</span>
                                </div>
                                <div className="font-bold text-slate-800">{rekodTerkini[0].surah}: {rekodTerkini[0].ayat}</div>
                                <div className="flex items-center gap-2 mt-2">
                                    <Badge variant="success" size="sm">Gred {rekodTerkini[0].gred}</Badge>
                                    <span className="text-[10px] text-slate-500">
                                        {rekodTerkini[0].tarikh instanceof Object && 'toDate' in rekodTerkini[0].tarikh
                                            ? rekodTerkini[0].tarikh.toDate().toLocaleDateString('ms-MY')
                                            : 'Baru sahaja'}
                                    </span>
                                </div>
                            </div>
                        ) : (
                            <div className="bg-slate-50 rounded-xl p-6 mb-4 text-center border border-dashed border-slate-200">
                                <p className="text-xs text-slate-400 italic">Belum ada rekod bacaan tasmik.</p>
                            </div>
                        )}

                        <KhatamProgress juzukSelesai={selectedAnak.juzukSelesai || 0} />

                        <div className="mt-4">
                            <Link href={`/ibu-bapa/laporan/${selectedAnak.id}`}>
                                <Button variant="secondary" className="w-full text-emerald-700 font-bold">
                                    📊 Laporan Perkembangan
                                </Button>
                            </Link>
                        </div>
                    </Card>
                )}

                {/* Aktiviti Terkini */}
                <div className="pb-10">
                    <div className="flex items-center justify-between mb-3">
                        <h2 className="font-semibold text-slate-800">Sejarah Bacaan</h2>
                        <Link href="/ibu-bapa/sejarah" className="text-sm text-emerald-600 font-medium">
                            Lihat Semua
                        </Link>
                    </div>

                    <div className="space-y-3">
                        {rekodTerkini.length > 0 ? (
                            rekodTerkini.map((rekod: RekodTasmik) => (
                                <Card key={rekod.id} className="relative overflow-hidden">
                                    {!rekod.disahkan && <div className="absolute top-0 left-0 w-1 h-full bg-amber-400" />}
                                    <div className="flex items-start justify-between">
                                        <div>
                                            <div className="flex items-center gap-2 mb-1">
                                                <span className="text-base">📖</span>
                                                <span className="font-semibold text-slate-800">{rekod.surah}: {rekod.ayat}</span>
                                            </div>
                                            <div className="flex items-center gap-2 flex-wrap text-sm text-slate-500">
                                                <Badge variant="outline" size="sm">Gred {rekod.gred}</Badge>
                                            </div>
                                            <div className="text-[10px] text-slate-400 mt-2">
                                                📅 {rekod.tarikh instanceof Object && 'toDate' in rekod.tarikh
                                                    ? rekod.tarikh.toDate().toLocaleString('ms-MY')
                                                    : 'Baru sahaja'}
                                            </div>
                                        </div>

                                        <div>
                                            {rekod.disahkan ? (
                                                <Badge variant="success" size="sm">✓ Disahkan</Badge>
                                            ) : (
                                                <Button
                                                    size="sm"
                                                    variant="primary"
                                                    onClick={() => handleSahkan(rekod.id)}
                                                    className="text-[10px] py-1 h-auto"
                                                >
                                                    ✅ Sahkan
                                                </Button>
                                            )}
                                        </div>
                                    </div>
                                </Card>
                            ))
                        ) : (
                            <Card className="text-center py-10 bg-white/50 border-dashed border-slate-200">
                                <p className="text-sm text-slate-400">Tiada aktiviti tasmik buat masa ini.</p>
                            </Card>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}

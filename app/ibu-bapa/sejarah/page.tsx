"use client";

import { useEffect, useState } from "react";
import { Header } from "@/components/layout";
import { Card, Badge, Button } from "@/components/ui";
import { useAuth } from "@/contexts/AuthContext";
import { getPelajarByPenjagaId, getRekodTasmikByPelajarId } from "@/lib/db";
import { Pelajar, RekodTasmik } from "@/types";
import { Timestamp, doc, updateDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";

export default function SejarahBacaanIbuBapaPage() {
    const { user } = useAuth();
    const [senaraiAnak, setSenaraiAnak] = useState<Pelajar[]>([]);
    const [selectedAnak, setSelectedAnak] = useState<Pelajar | null>(null);
    const [rekodTasmik, setRekodTasmik] = useState<RekodTasmik[]>([]);
    const [loading, setLoading] = useState(true);
    const [processingId, setProcessingId] = useState<string | null>(null);

    // 1. Fetch Anak
    useEffect(() => {
        if (!user) return;
        const fetchAnak = async () => {
            try {
                const data = await getPelajarByPenjagaId(user.uid);
                setSenaraiAnak(data);
                if (data.length > 0) setSelectedAnak(data[0]);
            } catch (err) {
                console.error("Gagal ambil data anak:", err);
            } finally {
                setLoading(false);
            }
        };
        fetchAnak();
    }, [user]);

    // 2. Fetch Rekod Tasmik Realtime
    useEffect(() => {
        if (!selectedAnak) return;
        const unsubscribe = getRekodTasmikByPelajarId(selectedAnak.id, (data) => {
            // Client-side sort (backend order removed to fix missing index)
            const sorted = [...data].sort((a, b) => {
                const timeA = a.tarikh && 'toMillis' in a.tarikh ? a.tarikh.toMillis() : 0;
                const timeB = b.tarikh && 'toMillis' in b.tarikh ? b.tarikh.toMillis() : 0;
                return timeB - timeA;
            });
            setRekodTasmik(sorted);
        });
        return () => unsubscribe();
    }, [selectedAnak]);

    // 3. Handle Sahkan
    const handleSahkan = async (rekodId: string) => {
        if (processingId) return;
        setProcessingId(rekodId);
        try {
            const rekodRef = doc(db, "rekod_tasmik", rekodId);
            await updateDoc(rekodRef, {
                disahkan: true
            });
            // Tak perlu update state manual karena onSnapshot akan auto-update
        } catch (error) {
            console.error("Gagal mengesahkan rekod:", error);
            alert("Gagal mengesahkan rekod. Sila cuba lagi.");
        } finally {
            setProcessingId(null);
        }
    };

    return (
        <div>
            <Header title={`Sejarah: ${selectedAnak?.nama || 'Memuatkan...'}`} showBack />

            <div className="px-4 py-4">
                {/* Anak Selector */}
                {senaraiAnak.length > 1 && (
                    <div className="flex gap-2 mb-6 overflow-x-auto pb-2 scrollbar-none">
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

                {loading ? (
                    <div className="py-20 text-center text-slate-500">Memuatkan data...</div>
                ) : !selectedAnak ? (
                    <div className="py-20 text-center text-slate-500">Tiada data anak dijumpai.</div>
                ) : (
                    <>
                        <div className="mb-6">
                            <Card className="bg-emerald-50 border-emerald-100 text-center py-4">
                                <span className="text-xs text-emerald-600 font-bold uppercase tracking-wider">Total Hafazan</span>
                                <div className="text-3xl font-bold text-slate-800">
                                    {selectedAnak.juzukSelesai || 0} <span className="text-sm font-normal text-slate-500">Juzuk</span>
                                </div>
                            </Card>
                        </div>

                        <div className="relative border-l-2 border-slate-200 ml-4 space-y-8 pb-8">
                            {rekodTasmik.length === 0 && (
                                <div className="pl-8 text-slate-400 italic text-sm">Belum ada rekod.</div>
                            )}

                            {rekodTasmik.map((rekod) => {
                                let tarikhDisplay = "Baru sahaja";
                                if (rekod.tarikh instanceof Timestamp) {
                                    tarikhDisplay = rekod.tarikh.toDate().toLocaleDateString('ms-MY', {
                                        day: '2-digit', month: 'short', year: 'numeric',
                                        hour: '2-digit', minute: '2-digit'
                                    });
                                }

                                return (
                                    <div key={rekod.id} className="relative pl-8">
                                        {/* Timeline Dot */}
                                        <div className={`absolute left-[-9px] top-1 w-4 h-4 rounded-full border-4 border-white shadow-sm ${rekod.disahkan ? 'bg-emerald-500' : 'bg-amber-400'}`}></div>

                                        <div className="text-xs text-slate-400 font-medium mb-1 uppercase tracking-tight">{tarikhDisplay}</div>
                                        <Card className="shadow-none border-slate-200">
                                            <div className="flex justify-between items-start">
                                                <div className="flex-1">
                                                    <h4 className="font-bold text-slate-800">{rekod.surah}</h4>
                                                    <p className="text-sm text-slate-500">Ayat {rekod.ayat}</p>

                                                    <div className="mt-3">
                                                        {rekod.disahkan ? (
                                                            <div className="flex items-center gap-1 text-emerald-600 text-xs font-semibold">
                                                                <span>✓</span> Disahkan Ibu Bapa
                                                            </div>
                                                        ) : (
                                                            <Button
                                                                size="sm"
                                                                onClick={() => handleSahkan(rekod.id)}
                                                                disabled={processingId === rekod.id}
                                                                className={`h-7 px-3 text-xs ${processingId === rekod.id ? 'opacity-70' : ''}`}
                                                            >
                                                                {processingId === rekod.id ? 'Memproses...' : '✅ Sahkan Bacaan'}
                                                            </Button>
                                                        )}
                                                    </div>
                                                </div>
                                                <Badge variant={rekod.gred === 'A' ? 'success' : rekod.gred === 'B' ? 'warning' : 'error'} size="sm">
                                                    Gred {rekod.gred}
                                                </Badge>
                                            </div>
                                        </Card>
                                    </div>
                                );
                            })}
                        </div>
                    </>
                )}
            </div>
        </div>
    );
}

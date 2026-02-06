"use client";

import { useState, useEffect } from "react";
import { useParams } from "next/navigation";
import { Header } from "@/components/layout";
import { Card, Badge, Button } from "@/components/ui";
import { db } from "@/lib/firebase";
import { doc, getDoc, collection, query, where, getDocs } from "firebase/firestore";
import { Kelas, Pelajar } from "@/types";
import Link from "next/link";

export default function DetailKelasGuruPage() {
    const params = useParams();
    const kelasId = params.kelasId as string;

    const [kelas, setKelas] = useState<Kelas | null>(null);
    const [senaraiPelajar, setSenaraiPelajar] = useState<Pelajar[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (!kelasId) return;

        const fetchData = async () => {
            try {
                // Fetch Kelas Info
                const kelasSnap = await getDoc(doc(db, "kelas", kelasId));
                if (kelasSnap.exists()) {
                    setKelas({ id: kelasSnap.id, ...kelasSnap.data() } as Kelas);
                }

                // Fetch Pelajar di kelas ini
                let q = query(collection(db, "pelajar"), where("kelasId", "==", kelasId));
                let snap = await getDocs(q);
                let pelajarData = snap.docs.map(d => ({ id: d.id, ...d.data() } as Pelajar));

                // Fallback: Jika kosong, coba cari berdasarkan nama kelas (legacy)
                if (pelajarData.length === 0 && kelasSnap.exists()) {
                    const namaKelas = kelasSnap.data()?.nama;
                    if (namaKelas) {
                        const qLegacy = query(collection(db, "pelajar"), where("kelas", "==", namaKelas));
                        const snapLegacy = await getDocs(qLegacy);
                        pelajarData = snapLegacy.docs.map(d => ({ id: d.id, ...d.data() } as Pelajar));
                    }
                }

                setSenaraiPelajar(pelajarData);
            } catch (error) {
                console.error("Error fetching kelas detail:", error);
            } finally {
                setLoading(false);
            }
        };

        fetchData();
    }, [kelasId]);

    if (loading) {
        return (
            <div>
                <Header title="Detail Kelas" showBack />
                <div className="py-20 text-center">
                    <div className="w-10 h-10 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
                    <p className="text-slate-500">Memuatkan data...</p>
                </div>
            </div>
        );
    }

    if (!kelas) {
        return (
            <div>
                <Header title="Detail Kelas" showBack />
                <div className="py-20 text-center text-slate-500">
                    <span className="text-4xl block mb-2">❌</span>
                    <p>Kelas tidak dijumpai.</p>
                </div>
            </div>
        );
    }

    return (
        <div>
            <Header title={kelas.nama || "Detail Kelas"} showBack />

            <div className="px-4 py-4 space-y-4">
                {/* Info Kelas */}
                <Card className="bg-emerald-50 border-emerald-100">
                    <div className="flex justify-between items-center">
                        <div>
                            <h2 className="font-bold text-lg text-slate-800">{kelas.nama}</h2>
                            <p className="text-sm text-slate-600">
                                📅 {kelas.hari || 'Hari belum ditetapkan'} | ⏰ {kelas.masaMula || kelas.masa || '??:??'} - {kelas.masaTamat || '??:??'}
                            </p>
                        </div>
                        <Badge variant="success" size="md">
                            {senaraiPelajar.length} Pelajar
                        </Badge>
                    </div>
                </Card>

                {/* Action Buttons */}
                <div className="grid grid-cols-2 gap-3">
                    <Link href={`/guru/kehadiran?kelasId=${kelasId}`}>
                        <Button variant="secondary" className="w-full gap-2">
                            <span>📋</span> Ambil Kehadiran
                        </Button>
                    </Link>
                    <Link href="/guru/tasmik">
                        <Button className="w-full gap-2">
                            <span>📖</span> Mula Tasmik
                        </Button>
                    </Link>
                </div>

                {/* Senarai Pelajar */}
                <div>
                    <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-3">
                        Senarai Pelajar ({senaraiPelajar.length})
                    </h3>

                    {senaraiPelajar.length > 0 ? (
                        <div className="space-y-3">
                            {senaraiPelajar.map((p) => {
                                // Hitung progress dari juzuk jika progresKhatam belum ada
                                const juzuk = p.juzukSelesai || p.juzukSemasa || 0;
                                const progress = p.progresKhatam || Math.round((juzuk / 30) * 100);

                                return (
                                    <Card key={p.id} className="flex items-center gap-4">
                                        <div className="w-12 h-12 bg-gradient-to-br from-emerald-400 to-teal-500 rounded-full flex items-center justify-center text-white font-bold text-lg">
                                            {p.nama?.charAt(0) || '?'}
                                        </div>
                                        <div className="flex-1">
                                            <div className="font-semibold text-slate-800">{p.nama}</div>
                                            <div className="text-xs text-slate-500">
                                                Juzuk: {juzuk}/30
                                            </div>
                                            <div className="mt-1 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                                                <div
                                                    className="h-full bg-emerald-500 rounded-full transition-all"
                                                    style={{ width: `${progress}%` }}
                                                />
                                            </div>
                                        </div>
                                        <div className="text-right">
                                            <Badge variant={progress >= 50 ? "success" : "default"} size="sm">
                                                {progress}%
                                            </Badge>
                                        </div>
                                    </Card>
                                );
                            })}
                        </div>
                    ) : (
                        <div className="text-center py-12 border-2 border-dashed border-slate-200 rounded-3xl">
                            <span className="text-4xl block mb-2">👤</span>
                            <p className="text-slate-500">Tiada pelajar dalam kelas ini.</p>
                            <p className="text-xs text-slate-400 mt-1">Sila hubungi admin untuk penambahan pelajar.</p>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}

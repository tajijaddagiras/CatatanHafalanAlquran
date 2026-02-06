"use client";

import { useState, useEffect } from "react";
import { Header } from "@/components/layout";
import { Card, Badge, Button } from "@/components/ui";
import Link from "next/link";
import { useAuth } from "@/contexts/AuthContext";
import { db } from "@/lib/firebase";
import { collection, query, where, getDocs } from "firebase/firestore";
import { getKelasByGuruId } from "@/lib/db";
import { Kelas } from "@/types";

export default function SenaraiKelasGuruPage() {
    const { user } = useAuth();
    const [senaraiKelas, setSenaraiKelas] = useState<Kelas[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (!user) return;
        const fetchKelasAndCount = async () => {
            try {
                const kelasData = await getKelasByGuruId(user.uid);

                // Fetch student counts for each class
                const kelasWithCounts = await Promise.all(kelasData.map(async (k) => {
                    // Method 1: Count by Class ID
                    let q = query(collection(db, "pelajar"), where("kelasId", "==", k.id));
                    let snap = await getDocs(q);
                    let count = snap.size;

                    // Method 2: Fallback to Class Name (Legacy) if Count is 0
                    if (count === 0 && k.nama) {
                        const qLegacy = query(collection(db, "pelajar"), where("kelas", "==", k.nama));
                        const snapLegacy = await getDocs(qLegacy);
                        if (snapLegacy.size > 0) {
                            count = snapLegacy.size;
                        }
                    }

                    return { ...k, pelajarCount: count };
                }));

                setSenaraiKelas(kelasWithCounts);
            } catch (error) {
                console.error("Error fetching kelas:", error);
            } finally {
                setLoading(false);
            }
        };
        fetchKelasAndCount();
    }, [user]);

    if (loading) {
        return (
            <div>
                <Header title="Senarai Kelas Saya" showBack />
                <div className="p-8 text-center text-slate-500">Memuatkan senarai kelas...</div>
            </div>
        );
    }

    return (
        <div>
            <Header title="Senarai Kelas Saya" showBack />

            <div className="px-4 py-4 space-y-4">
                <p className="text-sm text-slate-600 mb-2">
                    Anda mempunyai <strong>{senaraiKelas.length}</strong> kelas di bawah bimbingan anda.
                </p>

                {senaraiKelas.length > 0 ? (
                    senaraiKelas.map((k) => (
                        <Link key={k.id} href={`/guru/kelas/${k.id}`} className="block">
                            <Card interactive className="border-l-4 border-l-emerald-500">
                                <div className="flex justify-between items-start">
                                    <div>
                                        <h3 className="font-bold text-slate-800 text-lg">{k.nama}</h3>
                                        <div className="flex items-center gap-2 text-sm text-slate-500 mt-1">
                                            <span>📅 {k.hari || 'Hari belum ditetapkan'}</span>
                                        </div>
                                        <div className="flex items-center gap-2 text-sm text-slate-500">
                                            <span>⏰ {k.masaMula || k.masa || '??:??'} - {k.masaTamat || '??:??'}</span>
                                        </div>
                                    </div>
                                    <Badge variant="success" size="sm">
                                        {k.pelajarCount} Pelajar
                                    </Badge>
                                </div>
                                <div className="mt-4 flex gap-2">
                                    <Button variant="ghost" size="sm" className="text-emerald-600 font-semibold p-0 h-auto">
                                        Lihat Senarai Pelajar →
                                    </Button>
                                </div>
                            </Card>
                        </Link>
                    ))
                ) : (
                    <div className="text-center py-12 border-2 border-dashed border-slate-200 rounded-3xl">
                        <span className="text-4xl block mb-2">📂</span>
                        <p className="text-slate-500">Tiada kelas dijumpai.</p>
                        <p className="text-xs text-slate-400 mt-1">Sila hubungi admin untuk penetapan kelas.</p>
                    </div>
                )}

                <div className="bg-amber-50 rounded-2xl p-4 border border-amber-100 flex gap-3">
                    <span className="text-2xl">💡</span>
                    <p className="text-xs text-amber-700 leading-relaxed">
                        Klik pada kelas untuk melihat senarai pelajar dan memulakan sesi tasmik atau mengambil kehadiran.
                    </p>
                </div>
            </div>
        </div>
    );
}

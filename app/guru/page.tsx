"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { PageHeader } from "@/components/layout";
import { Card, CardContent, Badge, Button } from "@/components/ui";
import {
    getKelasByGuruId,
    getRekodTasmikByPelajarId
} from "@/lib/db";
import { Kelas, RekodTasmik } from "@/types";
import { collection, query, where, getDocs, limit, orderBy } from "firebase/firestore";
import { db } from "@/lib/firebase";

export default function GuruDashboard() {
    const { user, userRole, loading: authLoading } = useAuth();
    const router = useRouter();
    const [senaraiKelas, setSenaraiKelas] = useState<Kelas[]>([]);
    const [rekodTerkini, setRekodTerkini] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (!authLoading && !user) {
            router.push("/login");
            return;
        }

        if (!user || userRole !== "guru") {
            if (!authLoading) setLoading(false);
            return;
        }

        const fetchDashboardData = async () => {
            try {
                // Fetch Kelas
                const kelasData = await getKelasByGuruId(user.uid);
                setSenaraiKelas(kelasData);

                // Fetch Recent Records (direct query for dashboard)
                // Fetch Recent Records (Filtered for active students)
                // Strategi: Ambil 20 rekod terakhir, filter yang pelajarnya masih wujud, ambil 5 teratas.
                const qTasmik = query(
                    collection(db, "rekod_tasmik"),
                    where("guruId", "==", user.uid),
                    orderBy("tarikh", "desc"),
                    limit(20)
                );

                const tasmikSnap = await getDocs(qTasmik);
                const validRecords = [];

                // Ambil unique pelajar IDs dari rekod
                const pelajarIds = [...new Set(tasmikSnap.docs.map(d => d.data().pelajarId))];

                // Fetch status pelajar ini (sekaligus)
                const pelajarChecks = await Promise.all(
                    pelajarIds.map(async (pid) => {
                        if (!pid) return { id: null, exists: false };
                        const pDoc = await getDocs(query(collection(db, "pelajar"), where("__name__", "==", pid)));
                        return { id: pid, exists: !pDoc.empty };
                    })
                );

                const validPelajarMap = new Map();
                pelajarChecks.forEach(p => validPelajarMap.set(p.id, p.exists));

                // Filter rekod
                for (const doc of tasmikSnap.docs) {
                    const data = doc.data();
                    if (validPelajarMap.get(data.pelajarId)) {
                        validRecords.push({ id: doc.id, ...data });
                    }
                    if (validRecords.length >= 5) break;
                }

                setRekodTerkini(validRecords);
            } catch (error) {
                console.error("Error fetching dashboard data:", error);
            } finally {
                setLoading(false);
            }
        };

        fetchDashboardData();
    }, [user, userRole, authLoading]);

    const today = new Date();
    const hariIni = new Intl.DateTimeFormat("ms-MY", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
    }).format(today);

    // 1. Loading state
    if (authLoading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-800">
                <div className="flex flex-col items-center gap-3">
                    <div className="w-12 h-12 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin"></div>
                    <p className="text-slate-500 font-medium">Memuatkan data...</p>
                </div>
            </div>
        );
    }

    // 2. Skip mounting if about to redirect
    if (!user && !authLoading) {
        return null;
    }

    // 3. Wait for role to be fetched
    if (user && !userRole) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-800">
                <div className="flex flex-col items-center gap-3">
                    <div className="w-12 h-12 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin"></div>
                    <p className="text-slate-500 font-medium">Mengesahkan identiti...</p>
                </div>
            </div>
        );
    }

    // 4. Access Denied if role is not guru or admin
    if (userRole !== "guru" && userRole !== "admin") {
        return (
            <div className="p-8 text-center min-h-screen flex flex-col items-center justify-center bg-slate-50 text-slate-800">
                <div className="text-6xl mb-4">🚫</div>
                <h1 className="text-2xl font-bold text-red-600 mb-2">Akses Ditolak</h1>
                <p className="text-slate-600 mb-6">Anda tidak mempunyai kebenaran sebagai Guru untuk melihat halaman ini.</p>
                <Link href="/login" className="inline-flex items-center justify-center px-6 py-3 bg-emerald-600 text-white font-semibold rounded-2xl hover:bg-emerald-700 transition-colors shadow-lg shadow-emerald-500/20">
                    Kembali ke Login
                </Link>
            </div>
        );
    }

    return (
        <div>
            <PageHeader
                userName={user?.displayName || "Ustaz"}
                subtitle={`📅 ${hariIni}`}
                showNotification={false}
            />

            <div className="px-4 -mt-4">
                {/* Quick Stats */}
                <div className="grid grid-cols-2 gap-3 mb-6">
                    <Card className="text-center py-4 bg-emerald-50 border-emerald-100">
                        <div className="text-2xl font-bold text-emerald-600">{senaraiKelas.length}</div>
                        <div className="text-xs text-slate-500 uppercase tracking-wider font-semibold">Kelas Aktif</div>
                    </Card>
                    <Card className="text-center py-4 bg-amber-50 border-amber-100">
                        <div className="text-2xl font-bold text-amber-600">{rekodTerkini.length}</div>
                        <div className="text-xs text-slate-500 uppercase tracking-wider font-semibold">Sesi Baru</div>
                    </Card>
                </div>

                {/* Quick Actions */}
                <div className="grid grid-cols-2 gap-3 mb-6">
                    <Link href="/guru/tasmik" className="block">
                        <Card interactive className="flex items-center gap-3 h-full bg-gradient-to-r from-emerald-500 to-emerald-600 text-white border-0">
                            <div className="w-10 h-10 bg-white/20 rounded-xl flex items-center justify-center">
                                <span className="text-xl">➕</span>
                            </div>
                            <div>
                                <div className="font-semibold text-sm">Rekod Tasmik</div>
                                <div className="text-[10px] text-emerald-100 uppercase font-bold">Mula</div>
                            </div>
                        </Card>
                    </Link>
                    <Link href="/guru/kehadiran" className="block">
                        <Card interactive className="flex items-center gap-3 h-full">
                            <div className="w-10 h-10 bg-blue-100 rounded-xl flex items-center justify-center">
                                <span className="text-xl">✅</span>
                            </div>
                            <div>
                                <div className="font-semibold text-slate-800 text-sm">Kehadiran</div>
                                <div className="text-[10px] text-slate-400 uppercase font-bold">Tandai</div>
                            </div>
                        </Card>
                    </Link>
                </div>

                {/* Kelas Hari Ini */}
                <div className="mb-6">
                    <div className="flex items-center justify-between mb-3">
                        <h2 className="font-semibold text-slate-800">Kelas Anda</h2>
                        <Link href="/guru/kelas" className="text-sm text-emerald-600 font-medium">
                            Lihat Semua
                        </Link>
                    </div>

                    {senaraiKelas.length > 0 ? (
                        <div className="space-y-3">
                            {senaraiKelas.map((kelas) => (
                                <Link key={kelas.id} href={`/guru/kelas/${kelas.id}`} className="block">
                                    <Card interactive className="flex items-center justify-between">
                                        <div className="flex items-center gap-3">
                                            <div className="w-10 h-10 bg-emerald-100 rounded-xl flex items-center justify-center">
                                                <span className="text-lg">📚</span>
                                            </div>
                                            <div>
                                                <div className="font-medium text-slate-800">{kelas.nama}</div>
                                                <div className="text-[10px] text-slate-500 flex items-center gap-1">
                                                    <span>⏰ {kelas.hari || (kelas.jadual && kelas.jadual[0]?.hari) || 'Belum ditetapkan'}</span>
                                                </div>
                                            </div>
                                        </div>
                                        <svg className="w-4 h-4 text-slate-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                                        </svg>
                                    </Card>
                                </Link>
                            ))}
                        </div>
                    ) : (
                        <Card className="text-center py-10 border-dashed border-slate-200 shadow-none bg-slate-50/50">
                            <span className="text-4xl block mb-2">📋</span>
                            <p className="text-sm text-slate-500">Tiada kelas didaftarkan untuk anda.</p>
                        </Card>
                    )}
                </div>

                {/* Rekod Terkini */}
                <div className="pb-6">
                    <div className="flex items-center justify-between mb-3">
                        <h2 className="font-semibold text-slate-800">Rekod Terkini</h2>
                    </div>

                    <Card>
                        <CardContent className="divide-y divide-slate-100">
                            {rekodTerkini.length > 0 ? (
                                rekodTerkini.map((rekod) => (
                                    <div key={rekod.id} className="flex items-center justify-between py-3 first:pt-0 last:pb-0">
                                        <div className="flex items-center gap-3">
                                            <div className="w-8 h-8 bg-emerald-100 rounded-full flex items-center justify-center text-xs">
                                                📖
                                            </div>
                                            <div>
                                                <div className="font-medium text-slate-800 text-xs">{rekod.pelajarNama || 'Pelajar'}</div>
                                                <div className="text-[10px] text-slate-500">{rekod.surah}: {rekod.ayat}</div>
                                            </div>
                                        </div>
                                        <Badge variant={rekod.gred === 'A' ? 'success' : rekod.gred === 'B' ? 'warning' : 'default'} size="xs">
                                            {rekod.gred}
                                        </Badge>
                                    </div>
                                ))
                            ) : (
                                <div className="text-center py-6">
                                    <p className="text-xs text-slate-400">Tiada rekod tasmik terkini.</p>
                                </div>
                            )}
                        </CardContent>
                    </Card>
                </div>
            </div>
        </div>
    );
}

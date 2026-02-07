"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { useGuruData } from "@/contexts/GuruDataContext";
import { Badge } from "@/components/ui";

export default function GuruDashboard() {
    const { user, userRole, loading: authLoading } = useAuth();
    const { senaraiKelas, senaraiPelajar, rekodTerkini, statistik, isDataReady, syncing } = useGuruData();
    const router = useRouter();

    useEffect(() => {
        if (!authLoading && !user) {
            router.push("/login");
            return;
        }
    }, [authLoading, user, router]);

    // Format date helper
    const formatDate = (date: any) => {
        if (!date) return "-";
        const d = date?.toDate ? date.toDate() : new Date(date);
        return d.toLocaleDateString("ms-MY", { day: "numeric", month: "short" });
    };

    // Loading state
    if (authLoading || !isDataReady) {
        return (
            <div className="p-4 sm:p-6 lg:p-8 space-y-8 max-w-7xl mx-auto">
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-6">
                    {[1, 2, 3, 4].map(i => (
                        <div key={i} className="h-28 bg-slate-200 dark:bg-slate-800 rounded-2xl animate-pulse"></div>
                    ))}
                </div>
                <div className="h-8 w-48 bg-slate-200 dark:bg-slate-800 rounded-lg animate-pulse"></div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {[1, 2, 3].map(i => (
                        <div key={i} className="h-32 bg-slate-200 dark:bg-slate-800 rounded-2xl animate-pulse"></div>
                    ))}
                </div>
            </div>
        );
    }

    if (!user && !authLoading) return null;

    if (userRole !== "guru") {
        return (
            <div className="p-8 text-center min-h-screen flex flex-col items-center justify-center bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-white">
                <div className="text-6xl mb-4">🚫</div>
                <h1 className="text-2xl font-bold text-red-600 mb-2">Akses Ditolak</h1>
                <p className="text-slate-600 dark:text-slate-400 mb-6">Anda tidak mempunyai kebenaran untuk melihat halaman ini.</p>
                <Link href="/login" className="inline-flex items-center justify-center px-6 py-3 bg-emerald-600 text-white font-semibold rounded-2xl hover:bg-emerald-700 transition-colors shadow-lg shadow-emerald-500/20">
                    Kembali ke Login
                </Link>
            </div>
        );
    }

    return (
        <div className="p-4 sm:p-6 lg:p-8 space-y-8 max-w-7xl mx-auto animate-fade-in pb-24">
            {/* Syncing Indicator */}
            {syncing && (
                <div className="fixed top-20 right-8 z-50 flex items-center gap-3 bg-white/90 dark:bg-slate-800/90 backdrop-blur-sm px-4 py-2 rounded-xl shadow-lg border border-slate-100 dark:border-slate-700">
                    <div className="w-4 h-4 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin"></div>
                    <span className="text-xs font-bold text-slate-600 dark:text-slate-300">Mengemas kini...</span>
                </div>
            )}

            {/* Stats Grid */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-6">
                <div className="bg-blue-50 dark:bg-blue-900/10 border border-blue-100 dark:border-blue-800/50 p-4 md:p-6 rounded-2xl flex items-center space-x-4 transition-transform hover:scale-[1.02]">
                    <div className="w-12 h-12 md:w-14 md:h-14 bg-blue-500/10 text-blue-600 dark:text-blue-400 rounded-2xl flex items-center justify-center">
                        <span className="material-icons-round text-2xl md:text-3xl">meeting_room</span>
                    </div>
                    <div>
                        <p className="text-[10px] md:text-xs font-bold text-blue-600 dark:text-blue-400 uppercase tracking-widest">Kelas</p>
                        <h3 className="text-2xl md:text-3xl font-extrabold text-blue-900 dark:text-blue-200">{statistik.totalKelas}</h3>
                    </div>
                </div>

                <div className="bg-emerald-50 dark:bg-emerald-900/10 border border-emerald-100 dark:border-emerald-800/50 p-4 md:p-6 rounded-2xl flex items-center space-x-4 transition-transform hover:scale-[1.02]">
                    <div className="w-12 h-12 md:w-14 md:h-14 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 rounded-2xl flex items-center justify-center">
                        <span className="material-icons-round text-2xl md:text-3xl">school</span>
                    </div>
                    <div>
                        <p className="text-[10px] md:text-xs font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-widest">Pelajar</p>
                        <h3 className="text-2xl md:text-3xl font-extrabold text-emerald-900 dark:text-emerald-200">{statistik.totalPelajar}</h3>
                    </div>
                </div>

                <div className="bg-amber-50 dark:bg-amber-900/10 border border-amber-100 dark:border-amber-800/50 p-4 md:p-6 rounded-2xl flex items-center space-x-4 transition-transform hover:scale-[1.02]">
                    <div className="w-12 h-12 md:w-14 md:h-14 bg-amber-500/10 text-amber-600 dark:text-amber-400 rounded-2xl flex items-center justify-center">
                        <span className="material-icons-round text-2xl md:text-3xl">menu_book</span>
                    </div>
                    <div>
                        <p className="text-[10px] md:text-xs font-bold text-amber-600 dark:text-amber-400 uppercase tracking-widest">Tasmik</p>
                        <h3 className="text-2xl md:text-3xl font-extrabold text-amber-900 dark:text-amber-200">{statistik.tasmikHariIni}</h3>
                    </div>
                </div>

                <div className="bg-purple-50 dark:bg-purple-900/10 border border-purple-100 dark:border-purple-800/50 p-4 md:p-6 rounded-2xl flex items-center space-x-4 transition-transform hover:scale-[1.02]">
                    <div className="w-12 h-12 md:w-14 md:h-14 bg-purple-500/10 text-purple-600 dark:text-purple-400 rounded-2xl flex items-center justify-center">
                        <span className="material-icons-round text-2xl md:text-3xl">check_circle</span>
                    </div>
                    <div>
                        <p className="text-[10px] md:text-xs font-bold text-purple-600 dark:text-purple-400 uppercase tracking-widest">Hadir</p>
                        <h3 className="text-2xl md:text-3xl font-extrabold text-purple-900 dark:text-purple-200">{statistik.kehadiranHariIni}</h3>
                    </div>
                </div>
            </div>

            {/* Quick Actions */}
            <section className="space-y-4">
                <div className="flex items-center justify-between">
                    <h2 className="text-lg md:text-xl font-bold text-slate-800 dark:text-white">Tindakan Pantas</h2>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6">
                    <Link href="/guru/tasmik" className="flex items-start p-4 md:p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl hover:shadow-xl hover:shadow-slate-200/50 dark:hover:shadow-none transition-all group text-left">
                        <div className="p-3 bg-slate-50 dark:bg-slate-800 rounded-xl group-hover:bg-emerald-600 group-hover:text-white transition-colors duration-200 mr-4">
                            <span className="material-icons-round">edit_note</span>
                        </div>
                        <div>
                            <h4 className="font-bold text-slate-800 dark:text-white group-hover:text-emerald-600 transition-colors">Rekod Tasmik</h4>
                            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">Rekod bacaan dan hafazan.</p>
                        </div>
                    </Link>

                    <Link href="/guru/kehadiran" className="flex items-start p-4 md:p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl hover:shadow-xl hover:shadow-slate-200/50 dark:hover:shadow-none transition-all group text-left">
                        <div className="p-3 bg-slate-50 dark:bg-slate-800 rounded-xl group-hover:bg-emerald-600 group-hover:text-white transition-colors duration-200 mr-4">
                            <span className="material-icons-round">how_to_reg</span>
                        </div>
                        <div>
                            <h4 className="font-bold text-slate-800 dark:text-white group-hover:text-emerald-600 transition-colors">Rekod Kehadiran</h4>
                            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">Tandai kehadiran hari ini.</p>
                        </div>
                    </Link>

                    <Link href="/guru/laporan" className="flex items-start p-4 md:p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl hover:shadow-xl hover:shadow-slate-200/50 dark:hover:shadow-none transition-all group text-left">
                        <div className="p-3 bg-slate-50 dark:bg-slate-800 rounded-xl group-hover:bg-emerald-600 group-hover:text-white transition-colors duration-200 mr-4">
                            <span className="material-icons-round">bar_chart</span>
                        </div>
                        <div>
                            <h4 className="font-bold text-slate-800 dark:text-white group-hover:text-emerald-600 transition-colors">Laporan Prestasi</h4>
                            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">Lihat analisis kemajuan.</p>
                        </div>
                    </Link>

                    <Link href="/guru/kelas" className="flex items-start p-4 md:p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl hover:shadow-xl hover:shadow-slate-200/50 dark:hover:shadow-none transition-all group text-left">
                        <div className="p-3 bg-slate-50 dark:bg-slate-800 rounded-xl group-hover:bg-emerald-600 group-hover:text-white transition-colors duration-200 mr-4">
                            <span className="material-icons-round">auto_stories</span>
                        </div>
                        <div>
                            <h4 className="font-bold text-slate-800 dark:text-white group-hover:text-emerald-600 transition-colors">Kelas Saya</h4>
                            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">Urus senarai pelajar kelas.</p>
                        </div>
                    </Link>
                </div>
            </section>

            {/* Main Grid: Kelas Anda & Rekod Terkini */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

                {/* Kelas Anda */}
                <section className="space-y-4">
                    <div className="flex items-center justify-between">
                        <h2 className="text-lg md:text-xl font-bold text-slate-800 dark:text-white">Kelas Anda</h2>
                        <Link href="/guru/kelas" className="text-sm font-medium text-emerald-600 hover:underline">Lihat Semua</Link>
                    </div>

                    <div className="space-y-4">
                        {senaraiKelas.length > 0 ? (
                            senaraiKelas.slice(0, 3).map((kelas) => {
                                const pelajarCount = senaraiPelajar.filter(p => p.kelasId === kelas.id).length;
                                return (
                                    <Link key={kelas.id} href={`/guru/kelas/${kelas.id}`} className="block bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 hover:border-emerald-500/50 transition-all group">
                                        <div className="flex items-center justify-between mb-2">
                                            <div className="flex items-center gap-3">
                                                <div className="w-10 h-10 bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 rounded-xl flex items-center justify-center">
                                                    <span className="material-icons-round">class</span>
                                                </div>
                                                <div>
                                                    <h3 className="font-bold text-slate-800 dark:text-white group-hover:text-emerald-600 transition-colors">{kelas.nama}</h3>
                                                    <p className="text-xs text-slate-500">
                                                        {typeof kelas.jadual === 'string'
                                                            ? (kelas.jadual || "Setiap hari")
                                                            : (Array.isArray(kelas.jadual) && kelas.jadual.length > 0
                                                                ? `${kelas.jadual[0].hari}, ${kelas.jadual[0].masaMula}`
                                                                : "Setiap hari")}
                                                    </p>
                                                </div>
                                            </div>
                                            <Badge variant="default" size="sm">{pelajarCount} Pelajar</Badge>
                                        </div>
                                    </Link>
                                );
                            })
                        ) : (
                            <div className="bg-white dark:bg-slate-900 p-8 rounded-2xl border border-slate-200 dark:border-slate-800 text-center">
                                <span className="material-icons-round text-4xl text-slate-300 dark:text-slate-700 mb-2">meeting_room</span>
                                <p className="text-sm text-slate-400">Tiada kelas didaftarkan</p>
                            </div>
                        )}
                    </div>
                </section>

                {/* Rekod Terkini */}
                <section className="space-y-4">
                    <div className="flex items-center justify-between">
                        <h2 className="text-lg md:text-xl font-bold text-slate-800 dark:text-white">Rekod Terkini</h2>
                    </div>

                    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                        {rekodTerkini.length > 0 ? (
                            <div className="divide-y divide-slate-100 dark:divide-slate-800">
                                {rekodTerkini.slice(0, 5).map((rekod) => (
                                    <div key={rekod.id} className="p-4 flex items-center justify-between hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                                        <div className="flex items-center gap-4">
                                            <div className="w-10 h-10 bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 rounded-xl flex items-center justify-center">
                                                <span className="material-icons-round text-lg">menu_book</span>
                                            </div>
                                            <div>
                                                <p className="font-bold text-slate-800 dark:text-white text-sm">{rekod.pelajarNama || "Pelajar"}</p>
                                                <p className="text-xs text-slate-500">
                                                    {rekod.surahNama || rekod.surah || "Surah"} • Ayat {rekod.ayat}
                                                </p>
                                            </div>
                                        </div>
                                        <div className="text-right">
                                            <Badge
                                                variant={rekod.gred === 'A' ? 'success' : rekod.gred === 'B' ? 'warning' : 'error'}
                                                size="sm"
                                            >
                                                {rekod.gred}
                                            </Badge>
                                            <p className="text-[10px] text-slate-400 mt-1">{formatDate(rekod.tarikh)}</p>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <div className="h-full flex flex-col items-center justify-center py-12 text-center">
                                <span className="material-icons-round text-4xl text-slate-300 dark:text-slate-700 mb-2">history</span>
                                <p className="text-sm text-slate-400">Tiada rekod terkini</p>
                            </div>
                        )}
                    </div>
                </section>
            </div>
        </div>
    );
}

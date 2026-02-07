"use client";

import { useAuth } from "@/contexts/AuthContext";
import { useAdminData } from "@/contexts/AdminDataContext";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

export default function AdminDashboard() {
    const { user, userRole, loading: authLoading } = useAuth();
    const { senaraiGuru, senaraiIbuBapa, senaraiKelas, senaraiPelajar, isDataReady } = useAdminData();
    const router = useRouter();

    const stats = {
        totalUsers: senaraiGuru.length + senaraiIbuBapa.length,
        totalKelas: senaraiKelas.length,
        totalPelajar: senaraiPelajar.length
    };

    useEffect(() => {
        if (!authLoading && !user) {
            router.push("/login");
            return;
        }
    }, [authLoading, user, router]);

    // 1. Loading state
    if (authLoading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-slate-50">
                <div className="text-center">
                    <div className="w-12 h-12 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
                    <p className="text-slate-600 font-medium">Memuatkan data...</p>
                </div>
            </div>
        );
    }

    // 2. Skip mounting if about to redirect
    if (!user && !authLoading) {
        return null;
    }

    // 3. Wait for role to be fetched if user exists
    if (user && !userRole) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-slate-50">
                <div className="text-center">
                    <div className="w-12 h-12 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
                    <p className="text-slate-600 font-medium">Mengesahkan identiti...</p>
                </div>
            </div>
        );
    }

    // 4. Access Denied if role is not admin
    if (userRole !== "admin") {
        return (
            <div className="p-8 text-center min-h-screen flex flex-col items-center justify-center bg-slate-50 text-slate-800">
                <div className="text-6xl mb-4">🚫</div>
                <h1 className="text-2xl font-bold text-red-600 mb-2">Akses Ditolak</h1>
                <p className="text-slate-600 mb-6">Anda tidak mempunyai kebenaran untuk melihat halaman ini.</p>
                <Link href="/login" className="inline-flex items-center justify-center px-6 py-3 bg-emerald-600 text-white font-semibold rounded-2xl hover:bg-emerald-700 transition-colors shadow-lg shadow-emerald-500/20">
                    Kembali ke Login
                </Link>
            </div>
        );
    }

    return (
        <div className="p-4 sm:p-6 lg:p-8 space-y-8 max-w-7xl mx-auto animate-fade-in">
            {/* Stats Grid */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="bg-blue-50 dark:bg-blue-900/10 border border-blue-100 dark:border-blue-800/50 p-6 rounded-2xl flex items-center space-x-5 transition-transform hover:scale-[1.02]">
                    <div className="w-14 h-14 bg-blue-500/10 text-blue-600 dark:text-blue-400 rounded-2xl flex items-center justify-center">
                        <span className="material-icons-round text-3xl">people</span>
                    </div>
                    <div>
                        <p className="text-xs font-bold text-blue-600 dark:text-blue-400 uppercase tracking-widest">User</p>
                        <h3 className="text-3xl font-extrabold text-blue-900 dark:text-blue-200">{stats.totalUsers}</h3>
                    </div>
                </div>

                <div className="bg-emerald-50 dark:bg-emerald-900/10 border border-emerald-100 dark:border-emerald-800/50 p-6 rounded-2xl flex items-center space-x-5 transition-transform hover:scale-[1.02]">
                    <div className="w-14 h-14 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 rounded-2xl flex items-center justify-center">
                        <span className="material-icons-round text-3xl">meeting_room</span>
                    </div>
                    <div>
                        <p className="text-xs font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-widest">Kelas</p>
                        <h3 className="text-3xl font-extrabold text-emerald-900 dark:text-emerald-200">{stats.totalKelas}</h3>
                    </div>
                </div>

                <div className="bg-amber-50 dark:bg-amber-900/10 border border-amber-100 dark:border-amber-800/50 p-6 rounded-2xl flex items-center space-x-5 transition-transform hover:scale-[1.02]">
                    <div className="w-14 h-14 bg-amber-500/10 text-amber-600 dark:text-amber-400 rounded-2xl flex items-center justify-center">
                        <span className="material-icons-round text-3xl">school</span>
                    </div>
                    <div>
                        <p className="text-xs font-bold text-amber-600 dark:text-amber-400 uppercase tracking-widest">Pelajar</p>
                        <h3 className="text-3xl font-extrabold text-amber-900 dark:text-amber-200">{stats.totalPelajar}</h3>
                    </div>
                </div>
            </div>

            {/* Quick Actions Section */}
            <section className="space-y-4">
                <div className="flex items-center justify-between">
                    <h2 className="text-xl font-bold text-slate-800 dark:text-white">Tindakan Pantas</h2>
                    <span className="text-sm font-medium text-emerald-600 hover:underline cursor-pointer">Lihat Semua</span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    <Link href="/admin/guru" className="flex items-start p-5 bg-white dark:bg-white/5 border border-slate-200 dark:border-slate-800 rounded-2xl hover:shadow-xl hover:shadow-slate-200/50 dark:hover:shadow-none transition-all group text-left">
                        <div className="p-3 bg-slate-50 dark:bg-slate-800 rounded-xl group-hover:bg-emerald-600 group-hover:text-white transition-colors duration-200 mr-4">
                            <span className="material-icons-round">person_outline</span>
                        </div>
                        <div>
                            <h4 className="font-bold text-slate-800 dark:text-white group-hover:text-emerald-600 transition-colors">Guru</h4>
                            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">Urus akaun dan profil guru tasmik sekolah.</p>
                        </div>
                    </Link>

                    <Link href="/admin/ibu-bapa" className="flex items-start p-5 bg-white dark:bg-white/5 border border-slate-200 dark:border-slate-800 rounded-2xl hover:shadow-xl hover:shadow-slate-200/50 dark:hover:shadow-none transition-all group text-left">
                        <div className="p-3 bg-slate-50 dark:bg-slate-800 rounded-xl group-hover:bg-emerald-600 group-hover:text-white transition-colors duration-200 mr-4">
                            <span className="material-icons-round">family_restroom</span>
                        </div>
                        <div>
                            <h4 className="font-bold text-slate-800 dark:text-white group-hover:text-emerald-600 transition-colors">Ibu Bapa</h4>
                            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">Penyelarasan maklumat penjaga & waris.</p>
                        </div>
                    </Link>

                    <Link href="/admin/kelas" className="flex items-start p-5 bg-white dark:bg-white/5 border border-slate-200 dark:border-slate-800 rounded-2xl hover:shadow-xl hover:shadow-slate-200/50 dark:hover:shadow-none transition-all group text-left">
                        <div className="p-3 bg-slate-50 dark:bg-slate-800 rounded-xl group-hover:bg-emerald-600 group-hover:text-white transition-colors duration-200 mr-4">
                            <span className="material-icons-round">auto_stories</span>
                        </div>
                        <div>
                            <h4 className="font-bold text-slate-800 dark:text-white group-hover:text-emerald-600 transition-colors">Pengurusan Kelas</h4>
                            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">Susun jadual dan pendaftaran kelas baru.</p>
                        </div>
                    </Link>

                    <Link href="/admin/pelajar" className="flex items-start p-5 bg-white dark:bg-white/5 border border-slate-200 dark:border-slate-800 rounded-2xl hover:shadow-xl hover:shadow-slate-200/50 dark:hover:shadow-none transition-all group text-left">
                        <div className="p-3 bg-slate-50 dark:bg-slate-800 rounded-xl group-hover:bg-emerald-600 group-hover:text-white transition-colors duration-200 mr-4">
                            <span className="material-icons-round">badge</span>
                        </div>
                        <div>
                            <h4 className="font-bold text-slate-800 dark:text-white group-hover:text-emerald-600 transition-colors">Pengurusan Pelajar</h4>
                            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">Pantau kemajuan bacaan Iqra/Al-Quran.</p>
                        </div>
                    </Link>

                    <Link href="/admin/laporan" className="flex items-start p-5 bg-white dark:bg-white/5 border border-slate-200 dark:border-slate-800 rounded-2xl hover:shadow-xl hover:shadow-slate-200/50 dark:hover:shadow-none transition-all group text-left">
                        <div className="p-3 bg-slate-50 dark:bg-slate-800 rounded-xl group-hover:bg-emerald-600 group-hover:text-white transition-colors duration-200 mr-4">
                            <span className="material-icons-round">bar_chart</span>
                        </div>
                        <div>
                            <h4 className="font-bold text-slate-800 dark:text-white group-hover:text-emerald-600 transition-colors">Laporan & Statistik</h4>
                            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">Analisis pencapaian tasmik bulanan.</p>
                        </div>
                    </Link>

                    <Link href="/admin/bantuan" className="flex items-start p-5 bg-white dark:bg-white/5 border border-slate-200 dark:border-slate-800 rounded-2xl hover:shadow-xl hover:shadow-slate-200/50 dark:hover:shadow-none transition-all group text-left border-dashed">
                        <div className="p-3 bg-slate-50 dark:bg-slate-800 rounded-xl group-hover:bg-emerald-600 group-hover:text-white transition-colors duration-200 mr-4">
                            <span className="material-icons-round">help_outline</span>
                        </div>
                        <div>
                            <h4 className="font-bold text-slate-800 dark:text-white group-hover:text-emerald-600 transition-colors">Pusat Bantuan</h4>
                            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">Panduan penggunaan & sokongan teknikal.</p>
                        </div>
                    </Link>
                </div>
            </section>

            {/* System Status Banner */}
            <div className="bg-emerald-600 dark:bg-emerald-600/20 text-white dark:text-emerald-400 p-6 rounded-2xl shadow-lg shadow-emerald-200/50 dark:shadow-none relative overflow-hidden transition-all duration-300">
                <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="flex items-center space-x-4">
                        <div className="w-12 h-12 bg-white/20 dark:bg-emerald-500/20 backdrop-blur-md rounded-full flex items-center justify-center">
                            <div className="w-3 h-3 bg-white dark:bg-emerald-400 rounded-full pulse-green"></div>
                        </div>
                        <div>
                            <h3 className="text-lg font-bold">Status Sistem</h3>
                            <p className="text-emerald-50 dark:text-emerald-400/70 text-sm opacity-90">Semua perkaitan database Firestore berfungsi dengan normal.</p>
                        </div>
                    </div>
                    <div className="flex items-center space-x-2 bg-white/10 dark:bg-emerald-500/10 px-4 py-2 rounded-lg backdrop-blur-sm border border-white/20 dark:border-emerald-500/20">
                        <span className="material-icons-round text-sm">update</span>
                        <span className="text-xs font-medium uppercase tracking-tighter">Dikemaskini 2 minit yang lepas</span>
                    </div>
                </div>
                <div className="absolute -right-10 -bottom-10 w-40 h-40 bg-white/5 rounded-full blur-2xl"></div>
                <div className="absolute -left-10 -top-10 w-32 h-32 bg-emerald-400/10 rounded-full blur-2xl"></div>
            </div>
        </div>
    );
}

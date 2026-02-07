"use client";

import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { getUserProfile } from "@/lib/db";
import { Badge } from "@/components/ui";

export default function GenericProfilPage({ role }: { role: string }) {
    const { user, userProfile, logout, loading: authLoading } = useAuth();

    const handleLogout = async () => {
        if (window.confirm("Adakah anda pasti ingin log keluar?")) {
            await logout();
            window.location.href = "/login"; // Force full reload to clear states
        }
    };

    if (authLoading) {
        return (
            <div className="min-h-screen bg-[#f8fafc] dark:bg-[#0f172a] p-8">
                <div className="max-w-7xl mx-auto space-y-6">
                    <div className="h-10 bg-slate-200 dark:bg-slate-800 rounded-xl w-1/3 animate-pulse"></div>
                    <div className="flex flex-col items-center gap-4">
                        <div className="w-20 h-20 bg-slate-200 dark:bg-slate-800 rounded-full animate-pulse"></div>
                        <div className="h-6 w-32 bg-slate-200 dark:bg-slate-800 rounded animate-pulse"></div>
                    </div>
                </div>
            </div>
        );
    }

    const displayData = {
        nama: userProfile?.nama || user?.displayName || "Pengguna",
        email: userProfile?.email || user?.email || "-",
        telefon: userProfile?.telefon || "-",
        id: user?.uid ? user.uid.substring(0, 6).toUpperCase() : "ID",
        roleDisplay: userProfile?.role || role
    };

    return (
        <div className="min-h-screen bg-[#f8fafc] dark:bg-[#0f172a] transition-colors duration-200">
            {/* Header */}
            <header className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 transition-colors duration-200 px-4 py-4 md:px-8 md:py-5">
                <div className="max-w-7xl mx-auto">
                    <h1 className="text-xl font-bold text-slate-800 dark:text-white tracking-tight">Profil Saya</h1>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Maklumat akaun anda</p>
                </div>
            </header>

            <div className="p-4 md:p-8 space-y-6 max-w-7xl mx-auto pb-24">
                {/* Two Column Layout */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    {/* Left Column - Profile Card */}
                    <div className="lg:col-span-1">
                        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 text-center sticky top-24">
                            <div className="w-20 h-20 bg-emerald-500 rounded-full flex items-center justify-center text-2xl text-white font-bold mx-auto shadow-lg shadow-emerald-500/20">
                                {displayData.nama[0]}
                            </div>
                            <h2 className="mt-4 text-lg font-bold text-slate-800 dark:text-white">{displayData.nama}</h2>
                            <p className="text-xs text-slate-400 mt-0.5">ID: {displayData.id}</p>
                            <div className="mt-3">
                                <Badge variant="success" size="sm" className="uppercase tracking-widest">
                                    {displayData.roleDisplay}
                                </Badge>
                            </div>

                            <div className="mt-6 pt-6 border-t border-slate-100 dark:border-slate-800 text-left space-y-4">
                                <div className="flex items-center gap-3">
                                    <div className="w-9 h-9 bg-blue-100 dark:bg-blue-900/20 text-blue-600 rounded-lg flex items-center justify-center">
                                        <span className="material-icons-round text-lg">email</span>
                                    </div>
                                    <div>
                                        <p className="text-[10px] text-slate-400 uppercase tracking-wider">E-mel</p>
                                        <p className="text-xs font-medium text-slate-700 dark:text-slate-300 break-all">{displayData.email}</p>
                                    </div>
                                </div>
                                <div className="flex items-center gap-3">
                                    <div className="w-9 h-9 bg-emerald-100 dark:bg-emerald-900/20 text-emerald-600 rounded-lg flex items-center justify-center">
                                        <span className="material-icons-round text-lg">phone</span>
                                    </div>
                                    <div>
                                        <p className="text-[10px] text-slate-400 uppercase tracking-wider">Telefon</p>
                                        <p className="text-xs font-medium text-slate-700 dark:text-slate-300">{displayData.telefon}</p>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Right Column - Menu Cards */}
                    <div className="lg:col-span-2 space-y-6">
                        {/* Quick Menu Cards - Grid */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <button
                                onClick={() => alert('Fungsi ini dalam pembangunan')}
                                className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 flex items-start gap-4 hover:border-emerald-500/30 hover:shadow-lg transition-all group text-left"
                            >
                                <div className="w-12 h-12 bg-amber-50 dark:bg-amber-900/10 text-amber-600 rounded-xl flex items-center justify-center group-hover:scale-110 transition-transform">
                                    <span className="material-icons-round text-2xl">credit_card</span>
                                </div>
                                <div>
                                    <h4 className="font-bold text-slate-800 dark:text-white group-hover:text-emerald-600 transition-colors">Pembayaran</h4>
                                    <p className="text-xs text-slate-500 mt-0.5">Urus kaedah pembayaran & yuran</p>
                                </div>
                            </button>

                            <button
                                onClick={() => alert('Fungsi ini dalam pembangunan')}
                                className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 flex items-start gap-4 hover:border-emerald-500/30 hover:shadow-lg transition-all group text-left"
                            >
                                <div className="w-12 h-12 bg-purple-50 dark:bg-purple-900/10 text-purple-600 rounded-xl flex items-center justify-center group-hover:scale-110 transition-transform">
                                    <span className="material-icons-round text-2xl">settings</span>
                                </div>
                                <div>
                                    <h4 className="font-bold text-slate-800 dark:text-white group-hover:text-emerald-600 transition-colors">Tetapan</h4>
                                    <p className="text-xs text-slate-500 mt-0.5">Urus tetapan akaun anda</p>
                                </div>
                            </button>

                            <button
                                onClick={() => alert('Fungsi ini dalam pembangunan')}
                                className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 flex items-start gap-4 hover:border-emerald-500/30 hover:shadow-lg transition-all group text-left"
                            >
                                <div className="w-12 h-12 bg-blue-50 dark:bg-blue-900/10 text-blue-600 rounded-xl flex items-center justify-center group-hover:scale-110 transition-transform">
                                    <span className="material-icons-round text-2xl">lock</span>
                                </div>
                                <div>
                                    <h4 className="font-bold text-slate-800 dark:text-white group-hover:text-emerald-600 transition-colors">Keselamatan</h4>
                                    <p className="text-xs text-slate-500 mt-0.5">Tukar kata laluan & 2FA</p>
                                </div>
                            </button>

                            <button
                                onClick={() => alert('Fungsi ini dalam pembangunan')}
                                className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 flex items-start gap-4 hover:border-emerald-500/30 hover:shadow-lg transition-all group text-left"
                            >
                                <div className="w-12 h-12 bg-rose-50 dark:bg-rose-900/10 text-rose-600 rounded-xl flex items-center justify-center group-hover:scale-110 transition-transform">
                                    <span className="material-icons-round text-2xl">help</span>
                                </div>
                                <div>
                                    <h4 className="font-bold text-slate-800 dark:text-white group-hover:text-emerald-600 transition-colors">Bantuan</h4>
                                    <p className="text-xs text-slate-500 mt-0.5">FAQ & hubungi sokongan</p>
                                </div>
                            </button>
                        </div>

                        {/* App Info */}
                        <div className="text-center pt-4">
                            <p className="text-[10px] text-slate-400">
                                Dikuasakan oleh Tasmik App v1.0
                            </p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}

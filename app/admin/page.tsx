"use client";

import { useAuth } from "@/contexts/AuthContext";
import { PageHeader } from "@/components/layout";
import { Card, CardContent, Button } from "@/components/ui";
import { useEffect, useState } from "react";
import { collection, getDocs, query, limit } from "firebase/firestore";
import { db } from "@/lib/firebase";
import Link from "next/link";
import { useRouter } from "next/navigation";

export default function AdminDashboard() {
    const { user, userRole, loading: authLoading } = useAuth();
    const router = useRouter();
    const [stats, setStats] = useState({
        totalUsers: 0,
        totalKelas: 0,
        totalPelajar: 0
    });
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (!authLoading && !user) {
            router.push("/login");
            return;
        }

        const fetchStats = async () => {
            try {
                // In a real app, we might use a dedicated stats collection
                const usersSnap = await getDocs(query(collection(db, "users"), limit(100)));
                const kelasSnap = await getDocs(query(collection(db, "kelas"), limit(100)));
                const pelajarSnap = await getDocs(query(collection(db, "pelajar"), limit(100)));

                setStats({
                    totalUsers: usersSnap.size,
                    totalKelas: kelasSnap.size,
                    totalPelajar: pelajarSnap.size
                });
            } catch (error) {
                console.error("Error fetching admin stats:", error);
            } finally {
                setLoading(false);
            }
        };

        if (userRole === "admin") {
            fetchStats();
        }
    }, [userRole]);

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
        <div>
            <PageHeader
                userName={user?.displayName || "Administrator"}
                subtitle="Pengurusan Sistem Tasmik"
                showNotification={false}
            />

            <div className="px-4 -mt-4 space-y-6 pb-24">
                {/* Stats Grid */}
                <div className="grid grid-cols-3 gap-3">
                    <Card className="text-center p-3 bg-blue-50 border-blue-100">
                        <div className="text-xl font-bold text-blue-600">{stats.totalUsers}</div>
                        <div className="text-[10px] text-slate-500 uppercase font-bold">User</div>
                    </Card>
                    <Card className="text-center p-3 bg-emerald-50 border-emerald-100">
                        <div className="text-xl font-bold text-emerald-600">{stats.totalKelas}</div>
                        <div className="text-[10px] text-slate-500 uppercase font-bold">Kelas</div>
                    </Card>
                    <Card className="text-center p-3 bg-amber-50 border-amber-100">
                        <div className="text-xl font-bold text-amber-600">{stats.totalPelajar}</div>
                        <div className="text-[10px] text-slate-500 uppercase font-bold">Pelajar</div>
                    </Card>
                </div>

                {/* Quick Actions */}
                <Card>
                    <CardContent className="p-4 space-y-4">
                        <h3 className="font-semibold text-slate-800">Tindakan Pantas</h3>
                        <div className="grid grid-cols-2 gap-3">
                            <Link href="/admin/guru">
                                <Button variant="secondary" className="w-full justify-start gap-2 h-auto py-3">
                                    <span className="text-xl">👨‍🏫</span>
                                    <div className="text-left">
                                        <div className="font-semibold text-slate-700">Guru</div>
                                        <div className="text-[10px] text-slate-500">Urus Akaun</div>
                                    </div>
                                </Button>
                            </Link>
                            <Link href="/admin/ibu-bapa">
                                <Button variant="secondary" className="w-full justify-start gap-2 h-auto py-3">
                                    <span className="text-xl">👪</span>
                                    <div className="text-left">
                                        <div className="font-semibold text-slate-700">Ibu Bapa</div>
                                        <div className="text-[10px] text-slate-500">Urus Akaun</div>
                                    </div>
                                </Button>
                            </Link>
                        </div>
                        <div className="grid grid-cols-1 gap-3">
                            <Link href="/admin/kelas">
                                <Button variant="secondary" className="w-full justify-start gap-3">
                                    <span className="text-lg">📚</span> Pengurusan Kelas
                                </Button>
                            </Link>
                            <Link href="/admin/pelajar">
                                <Button variant="secondary" className="w-full justify-start gap-3">
                                    <span className="text-lg">🎓</span> Pengurusan Pelajar
                                </Button>
                            </Link>
                            <Link href="/admin/laporan">
                                <Button variant="secondary" className="w-full justify-start gap-3">
                                    <span className="text-lg">📊</span> Laporan & Statistik
                                </Button>
                            </Link>
                        </div>
                    </CardContent>
                </Card>

                <div className="bg-emerald-600 rounded-3xl p-6 text-white relative overflow-hidden">
                    <div className="relative z-10">
                        <h3 className="text-lg font-bold mb-1">Status Sistem</h3>
                        <p className="text-emerald-100 text-sm opacity-90">
                            Semua perkaitan database Firestore berfungsi dengan normal.
                        </p>
                    </div>
                    <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full -mr-16 -mt-16 blur-2xl"></div>
                </div>
            </div>
        </div>
    );
}

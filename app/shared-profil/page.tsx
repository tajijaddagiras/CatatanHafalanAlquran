"use client";

import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { getUserProfile } from "@/lib/db";

import { Header } from "@/components/layout";
import { Card, Button, Badge } from "@/components/ui";
import { useRouter } from "next/navigation";

// Since Avatar is not built yet, I will use a simple circle with icon
const SimpleAvatar = ({ char }: { char: string }) => (
    <div className="w-24 h-24 bg-emerald-500 rounded-full border-4 border-white shadow-lg flex items-center justify-center text-3xl text-white font-bold mx-auto">
        {char}
    </div>
);

export default function GenericProfilPage({ role }: { role: string }) {
    const router = useRouter();
    const { user, logout } = useAuth();
    const [profile, setProfile] = useState<any>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchProfile = async () => {
            if (user?.uid) {
                const userData = await getUserProfile(user.uid);
                setProfile(userData);
            }
            setLoading(false);
        };
        fetchProfile();
    }, [user]);

    const handleLogout = async () => {
        if (window.confirm("Adakah anda pasti ingin log keluar?")) {
            await logout();
            router.push("/login"); // Sebenarnya auth context akan auto-redirect, tapi ini safetynya
        }
    };

    if (loading) return <div className="p-8 text-center text-slate-500">Memuatkan profil...</div>;

    const displayData = {
        nama: profile?.nama || user?.displayName || "Pengguna",
        email: profile?.email || user?.email || "-",
        telefon: profile?.telefon || "-",
        id: user?.uid ? user.uid.substring(0, 6).toUpperCase() : "ID",
        roleDisplay: profile?.role || role
    };

    return (
        <div>
            <Header title="Profil Saya" showBack />

            <div className="px-4 py-8">
                <div className="text-center mb-8">
                    <SimpleAvatar char={displayData.nama[0]} />
                    <h2 className="mt-4 text-xl font-bold text-slate-800">{displayData.nama}</h2>
                    <p className="text-sm text-slate-500">ID: {displayData.id}</p>
                    <Badge variant="success" className="mt-2 text-xs uppercase tracking-widest px-4 py-1">
                        {displayData.roleDisplay}
                    </Badge>
                </div>

                <div className="space-y-4">
                    <Card>
                        <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-4">Maklumat Peribadi</h3>
                        <div className="space-y-4">
                            <div>
                                <label className="text-xs text-slate-500">E-mel</label>
                                <p className="font-medium text-slate-800">{displayData.email}</p>
                            </div>
                            <div>
                                <label className="text-xs text-slate-500">No. Telefon</label>
                                <p className="font-medium text-slate-800">{displayData.telefon}</p>
                            </div>
                        </div>
                    </Card>

                    <Card interactive onClick={() => alert('Fungsi ini dalam pembangunan')}>
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                                <span className="text-xl">💳</span>
                                <span className="text-sm font-medium text-slate-700">Kaedah Pembayaran/Yuran</span>
                            </div>
                            <span className="text-slate-400">›</span>
                        </div>
                    </Card>

                    <Card interactive onClick={() => alert('Fungsi ini dalam pembangunan')}>
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                                <span className="text-xl">🛠️</span>
                                <span className="text-sm font-medium text-slate-700">Tetapan Akaun</span>
                            </div>
                            <span className="text-slate-400">›</span>
                        </div>
                    </Card>
                </div>

                <div className="mt-12 space-y-4">
                    <Button variant="danger" className="w-full py-4 rounded-2xl flex items-center justify-center gap-2" onClick={handleLogout}>
                        <span>🚪</span> Log Keluar
                    </Button>
                    <p className="text-center text-xs text-slate-400">
                        Dikuasakan oleh Tasmik App v1.0
                    </p>
                </div>
            </div>
        </div>
    );
}



"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
    signInWithEmailAndPassword,
    signInWithPopup,
    GoogleAuthProvider
} from "firebase/auth";
import { auth, db } from "@/lib/firebase";
import { doc, getDoc, setDoc, serverTimestamp } from "firebase/firestore";
import { Input, Button } from "@/components/ui";

export default function LoginPage() {
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState("");
    const [isShaking, setIsShaking] = useState(false);
    const router = useRouter();

    const handleRedirect = (role: string) => {
        if (role === "admin") {
            router.push("/admin");
        } else {
            // For now, if role is not admin, we might want to prevent login or redirect to a generic page
            // Since Guru/Parent pages are gone, maybe just show error or redirect to home? 
            // Ideally we should block non-admins. 
            // But for safety let's redirect to '/' and handle there.
            router.push("/");
        }
    };

    // Trigger shake animation
    const triggerShake = () => {
        setIsShaking(true);
        setTimeout(() => setIsShaking(false), 600);
    };

    const handleLogin = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsLoading(true);
        setError("");

        try {
            const userCredential = await signInWithEmailAndPassword(auth, email, password);
            const user = userCredential.user;

            const userDoc = await getDoc(doc(db, "users", user.uid));
            if (userDoc.exists()) {
                handleRedirect(userDoc.data().role);
            } else {
                setError("Profil pengguna tidak dijumpai. Sila hubungi admin.");
                triggerShake();
            }
        } catch (err: any) {
            // Tidak perlu console.error untuk menghindari Next.js error overlay
            setError("Emel atau kata laluan salah.");
            triggerShake();
        } finally {
            setIsLoading(false);
        }
    };

    const handleGoogleLogin = async () => {
        setIsLoading(true);
        setError("");
        const provider = new GoogleAuthProvider();

        try {
            const result = await signInWithPopup(auth, provider);
            const user = result.user;

            const userRef = doc(db, "users", user.uid);
            const userDoc = await getDoc(userRef);

            if (userDoc.exists()) {
                handleRedirect(userDoc.data().role);
            } else {
                // Pendaftaran Otomatis sebagai Admin Baru (Multi-Tenant)
                const institutionId = `inst_${user.uid}`; // Gunakan UID sebagai ID Institusi dasar

                const newProfile = {
                    uid: user.uid,
                    nama: user.displayName || "Admin",
                    email: user.email,
                    role: "admin",
                    institutionId: institutionId,
                    status: "aktif",
                    createdAt: serverTimestamp(),
                    photoURL: user.photoURL
                };

                await setDoc(userRef, newProfile);

                // Buat tetapan awal untuk institusi baru
                await setDoc(doc(db, "tetapan", institutionId), {
                    institutionId: institutionId,
                    namaInstitusi: "PUSAT TASMIK SAYA",
                    formatGred: "mumtaz",
                    alamat: "",
                    createdAt: serverTimestamp()
                });

                handleRedirect("admin");
            }
        } catch (err: any) {
            setError("Gagal masuk dengan Google.");
            triggerShake();
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="min-h-screen bg-gradient-to-br from-emerald-50 via-white to-emerald-50 flex flex-col">
            {/* Shake Animation Styles */}
            <style jsx>{`
                @keyframes shake {
                    0%, 100% { transform: translateX(0); }
                    10%, 30%, 50%, 70%, 90% { transform: translateX(-5px); }
                    20%, 40%, 60%, 80% { transform: translateX(5px); }
                }
                .shake-animation {
                    animation: shake 0.6s ease-in-out;
                }
            `}</style>

            {/* Header */}
            <div className="pt-12 pb-8 text-center">
                <Link href="/" className="inline-block">
                    <div className="inline-flex items-center justify-center w-16 h-16 bg-gradient-to-br from-emerald-500 to-emerald-600 rounded-2xl shadow-lg shadow-emerald-500/30 mb-4">
                        <span className="text-3xl">🕌</span>
                    </div>
                    <h1 className="text-2xl font-bold text-slate-800">Tasmik</h1>
                </Link>
            </div>

            {/* Login Form */}
            <div className="flex-1 px-6">
                <div className="max-w-sm mx-auto">
                    <div className="bg-white rounded-3xl shadow-xl shadow-slate-200/50 p-6 border border-slate-100">
                        <h2 className="text-xl font-semibold text-slate-800 mb-1 text-center">Log Masuk</h2>
                        <p className="text-sm text-slate-500 mb-6 text-center">Sila masukkan maklumat akaun anda</p>

                        {/* Error Message - Smooth fadein */}
                        {error && (
                            <div className="mb-4 p-3 bg-red-50 border border-red-100 text-red-600 text-sm rounded-xl text-center animate-in fade-in slide-in-from-top-2 duration-300">
                                {error}
                            </div>
                        )}

                        <form onSubmit={handleLogin} className="space-y-4">
                            {/* Input Container with Shake */}
                            <div className={isShaking ? 'shake-animation' : ''}>
                                <Input
                                    label="E-mel"
                                    type="email"
                                    placeholder="ustaz@tahfiz.my"
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    required
                                    className={error ? 'border-red-300 focus:border-red-400' : ''}
                                />
                            </div>
                            <div className={isShaking ? 'shake-animation' : ''}>
                                <Input
                                    label="Kata Laluan"
                                    type="password"
                                    placeholder="••••••••"
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    required
                                    className={error ? 'border-red-300 focus:border-red-400' : ''}
                                />
                            </div>

                            <div className="text-right">
                                <Link href="/forgot-password" title="Lupa Kata Laluan" className="text-sm font-medium text-emerald-600 hover:text-emerald-700">
                                    Lupa kata laluan?
                                </Link>
                            </div>

                            <Button type="submit" size="lg" className="w-full" isLoading={isLoading}>
                                Log Masuk
                            </Button>
                        </form>

                        <div className="relative my-8">
                            <div className="absolute inset-0 flex items-center">
                                <div className="w-full border-t border-slate-100"></div>
                            </div>
                            <div className="relative flex justify-center text-sm">
                                <span className="px-2 bg-white text-slate-400">Atau log masuk dengan</span>
                            </div>
                        </div>

                        <Button
                            variant="secondary"
                            className="w-full flex items-center justify-center gap-3"
                            onClick={handleGoogleLogin}
                            disabled={isLoading}
                        >
                            <svg className="w-5 h-5" viewBox="0 0 24 24">
                                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z" />
                                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
                            </svg>
                            Google
                        </Button>
                    </div>

                    <p className="mt-8 text-center text-slate-500 text-sm">
                        Belum mempunyai akaun?{" "}
                        <Link href="/register" className="font-semibold text-emerald-600 hover:text-emerald-700">
                            Daftar Sekarang
                        </Link>
                    </p>
                </div>
            </div>
        </div>
    );
}

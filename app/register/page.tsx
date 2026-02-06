"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
    createUserWithEmailAndPassword,
    updateProfile
} from "firebase/auth";
import { auth, db } from "@/lib/firebase";
import { doc, setDoc, serverTimestamp, collection, getDocs, limit, query } from "firebase/firestore";
import { Input, Button } from "@/components/ui";

export default function RegisterPage() {
    const [name, setName] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState("");
    const router = useRouter();

    const handleRegister = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsLoading(true);
        setError("");

        try {
            // 1. Create User in Firebase Auth
            const userCredential = await createUserWithEmailAndPassword(auth, email, password);
            const user = userCredential.user;

            // 2. Update Profile Name
            await updateProfile(user, { displayName: name });

            // 3. Logic Bootstrap Admin: Check if this is the first user
            const usersRef = collection(db, "users");
            const q = query(usersRef, limit(1));
            const querySnapshot = await getDocs(q);

            // If collection is empty, the first user is admin. Otherwise, guru.
            const role = querySnapshot.empty ? "admin" : "guru";

            // 4. Create User Document in Firestore
            await setDoc(doc(db, "users", user.uid), {
                uid: user.uid,
                nama: name,
                email: email,
                role: role,
                createdAt: serverTimestamp()
            });

            // 5. Redirect based on role
            if (role === "admin") {
                router.push("/admin");
            } else {
                router.push("/guru");
            }

        } catch (err: any) {
            console.error(err);
            if (err.code === "auth/email-already-in-use") {
                setError("Email sudah terdaftar. Silakan log masuk.");
            } else {
                setError("Gagal mendaftar. Sila cuba lagi.");
            }
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="min-h-screen bg-gradient-to-br from-emerald-50 via-white to-emerald-50 flex flex-col">
            <div className="pt-12 pb-8 text-center">
                <Link href="/" className="inline-block">
                    <div className="inline-flex items-center justify-center w-16 h-16 bg-gradient-to-br from-emerald-500 to-emerald-600 rounded-2xl shadow-lg shadow-emerald-500/30 mb-4">
                        <span className="text-3xl">🕌</span>
                    </div>
                    <h1 className="text-2xl font-bold text-slate-800">Tasmik</h1>
                </Link>
            </div>

            <div className="flex-1 px-6">
                <div className="max-w-sm mx-auto">
                    <div className="bg-white rounded-3xl shadow-xl shadow-slate-200/50 p-6 border border-slate-100">
                        <h2 className="text-xl font-semibold text-slate-800 mb-1 text-center">Daftar Akaun</h2>
                        <p className="text-sm text-slate-500 mb-6 text-center">Mula langkah tasmik digital anda</p>

                        {error && (
                            <div className="mb-4 p-3 bg-red-50 border border-red-100 text-red-600 text-sm rounded-xl text-center">
                                {error}
                            </div>
                        )}

                        <form onSubmit={handleRegister} className="space-y-4">
                            <Input
                                label="Nama Penuh"
                                type="text"
                                placeholder="Ustaz Ahmad"
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                                required
                            />
                            <Input
                                label="E-mel"
                                type="email"
                                placeholder="ustaz@tahfiz.my"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                required
                            />
                            <Input
                                label="Kata Laluan"
                                type="password"
                                placeholder="••••••••"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                required
                            />

                            <Button type="submit" size="lg" className="w-full" isLoading={isLoading}>
                                Daftar Sekarang
                            </Button>
                        </form>
                    </div>

                    <p className="mt-8 text-center text-slate-500 text-sm">
                        Sudah mempunyai akaun?{" "}
                        <Link href="/login" className="font-semibold text-emerald-600 hover:text-emerald-700">
                            Log Masuk
                        </Link>
                    </p>
                </div>
            </div>
        </div>
    );
}

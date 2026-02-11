"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import { auth } from "@/lib/firebase";
import { useAuth } from "@/contexts/AuthContext";
import { signOut } from "firebase/auth";

interface HeaderProps {
    title: string;
    showBack?: boolean;
    rightAction?: React.ReactNode;
    className?: string;
    haptic?: boolean;
}

export function Header({ title, showBack = false, rightAction, className }: HeaderProps) {
    const router = useRouter();

    return (
        <header
            className={cn(
                "sticky top-0 z-40 bg-white/80 backdrop-blur-lg border-b border-slate-200",
                className
            )}
        >
            <div className="max-w-lg mx-auto px-4 py-3 flex items-center justify-between">
                <div className="flex items-center gap-3">
                    {showBack && (
                        <button
                            onClick={() => router.back()}
                            className="p-2 -ml-2 rounded-xl text-slate-600 hover:bg-slate-100 transition-colors"
                        >
                            <svg
                                className="w-5 h-5"
                                fill="none"
                                stroke="currentColor"
                                viewBox="0 0 24 24"
                            >
                                <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    strokeWidth={2}
                                    d="M15 19l-7-7 7-7"
                                />
                            </svg>
                        </button>
                    )}
                    <h1 className="text-xl font-bold text-slate-800 dark:text-white">{title}</h1>
                </div>
                {rightAction && <div>{rightAction}</div>}
            </div>
        </header>
    );
}

interface PageHeaderProps {
    greeting?: string;
    userName: string;
    subtitle?: string;
    avatarUrl?: string;
    showNotification?: boolean;
    notificationCount?: number;
    showLogout?: boolean;
}

export function PageHeader({
    greeting = "Assalamualaikum",
    userName,
    subtitle,
    avatarUrl,
    showNotification = true,
    notificationCount = 0,
    showLogout = true,
}: PageHeaderProps) {
    const router = useRouter();
    const { userRole } = useAuth();

    const handleLogout = async () => {
        if (!window.confirm("Adakah anda pasti ingin log keluar?")) {
            return;
        }
        try {
            await signOut(auth);
            router.push("/login");
        } catch (error) {
            console.error("Error logging out:", error);
        }
    };
    return (
        <div className="bg-gradient-to-r from-emerald-600 to-emerald-500 text-white px-4 pt-6 pb-8 rounded-b-3xl">
            <div className="max-w-lg mx-auto">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className="w-12 h-12 rounded-full bg-white/20 flex items-center justify-center overflow-hidden">
                            {avatarUrl ? (
                                <img src={avatarUrl} alt={userName} className="w-full h-full object-cover" />
                            ) : (
                                <span className="text-xl">👤</span>
                            )}
                        </div>
                        <div>
                            <p className="text-emerald-100 text-sm">{greeting},</p>
                            <h2 className="font-semibold text-lg">{userName} 👋</h2>
                        </div>
                    </div>

                    <div className="flex gap-2">
                        {showNotification && userRole === 'admin' && (
                            <Link
                                href="/admin/notifikasi"
                                className="relative p-2 rounded-xl bg-white/10 hover:bg-white/20 transition-colors"
                            >
                                <span className="text-xl">🔔</span>
                                {notificationCount > 0 && (
                                    <span className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 text-white text-xs font-bold rounded-full flex items-center justify-center">
                                        {notificationCount > 9 ? "9+" : notificationCount}
                                    </span>
                                )}
                            </Link>
                        )}

                        {showLogout && (
                            <button
                                onClick={handleLogout}
                                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 transition-colors"
                                title="Log Keluar"
                            >
                                <span className="text-xl">🚪</span>
                            </button>
                        )}
                    </div>
                </div>

                {subtitle && (
                    <p className="mt-3 text-emerald-100 text-sm">{subtitle}</p>
                )}
            </div>
        </div>
    );
}

"use client";

import { BottomNav, guruNavItems } from "@/components/layout";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { GuruDataProvider } from "@/contexts/GuruDataContext";
import React from "react";
import { useTheme } from "next-themes";

export default function GuruLayout({ children }: { children: React.ReactNode }) {
    const pathname = usePathname();
    const { user, logout } = useAuth();
    const { theme, setTheme } = useTheme();
    const [mounted, setMounted] = React.useState(false);

    React.useEffect(() => {
        setMounted(true);
    }, []);

    const toggleDarkMode = () => {
        setTheme(theme === "dark" ? "light" : "dark");
    };

    if (!mounted) {
        return null;
    }

    return (
        <GuruDataProvider>
            <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex transition-colors duration-200">
                {/* Sidebar - Desktop Only */}
                <aside className="w-64 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hidden lg:flex flex-col sticky top-0 h-screen transition-colors duration-200">
                    <div className="p-6 flex items-center space-x-3">
                        <div className="w-10 h-10 bg-emerald-600 rounded-xl flex items-center justify-center shadow-lg shadow-emerald-600/20">
                            <span className="material-icons-round text-white font-bold">menu_book</span>
                        </div>
                        <span className="text-xl font-bold tracking-tight text-slate-800 dark:text-white">Tasmik Pro</span>
                    </div>

                    <nav className="flex-1 mt-4 px-3 space-y-1">
                        {[
                            { href: "/guru", label: "Dashboard", icon: "dashboard" },
                            { href: "/guru/tasmik", label: "Rekod Tasmik", icon: "edit_note" },
                            { href: "/guru/kehadiran", label: "Rekod Kehadiran", icon: "how_to_reg" },
                            { href: "/guru/kelas", label: "Senarai Kelas", icon: "class" },
                            { href: "/guru/laporan", label: "Laporan Prestasi", icon: "assessment" },
                            { href: "/guru/profil", label: "Profil Saya", icon: "person" }
                        ].map((item) => {
                            const isActive = pathname === item.href;

                            return (
                                <Link
                                    key={item.href}
                                    href={item.href}
                                    className={`flex items-center px-4 py-3 rounded-lg font-medium transition-all ${isActive
                                        ? "bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 border-r-4 border-emerald-600"
                                        : "text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800"
                                        }`}
                                >
                                    <span className="material-icons-round mr-3">{item.icon}</span>
                                    {item.label}
                                </Link>
                            );
                        })}
                    </nav>

                    <div className="p-4 mt-auto">
                        <button
                            onClick={toggleDarkMode}
                            className="w-full flex items-center justify-center p-3 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 transition-all mb-2"
                        >
                            <span className="material-icons-round mr-2 dark:hidden text-slate-600">dark_mode</span>
                            <span className="material-icons-round mr-2 hidden dark:block text-slate-300">light_mode</span>
                            <span className="text-sm font-medium">Mod Tema</span>
                        </button>

                        <button
                            onClick={logout}
                            className="w-full flex items-center justify-center p-3 rounded-xl bg-red-50 dark:bg-red-900/10 text-red-600 hover:bg-red-100 dark:hover:bg-red-900/20 transition-all font-medium"
                        >
                            <span className="material-icons-round mr-2">logout</span>
                            <span className="text-sm">Keluar</span>
                        </button>
                    </div>
                </aside>

                {/* Main Content */}
                <main className="flex-1 overflow-y-auto pb-20 lg:pb-0">
                    {/* Header for Desktop (matches Admin) - Consistent across ALL Guru pages for Sidebar layout */}
                    {/* Header for Desktop (matches Admin) - Only show on Dashboard */}
                    {pathname === '/guru' && (
                        <header className="hidden lg:flex bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-6 sm:px-8 py-4 items-center justify-between sticky top-0 z-10 transition-colors duration-200">
                            <div className="flex items-center gap-4">
                                <div>
                                    <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Selamat Datang,</p>
                                    <h1 className="text-xl font-bold text-slate-800 dark:text-white flex items-center">
                                        {user?.displayName?.toUpperCase() || "CINGGU"} 👋
                                    </h1>
                                </div>
                            </div>

                            <div className="flex items-center space-x-4">
                                <div className="flex items-center space-x-3 border-l pl-4 border-slate-200 dark:border-slate-700">
                                    <div className="text-right">
                                        <p className="text-sm font-semibold dark:text-white leading-tight">{user?.displayName || "Guru"}</p>
                                        <p className="text-[10px] text-slate-500 uppercase font-bold tracking-tighter">Guru Tasmik</p>
                                    </div>
                                    <div className="w-10 h-10 rounded-full bg-emerald-600 flex items-center justify-center text-white text-sm font-bold ring-2 ring-emerald-600/20">
                                        {user?.displayName?.substring(0, 2).toUpperCase() || "GU"}
                                    </div>
                                </div>
                            </div>
                        </header>
                    )}

                    <div className="transition-all duration-300 h-full">
                        {children}
                    </div>
                </main>

                {/* Mobile Bottom Nav */}
                <div className="lg:hidden">
                    <BottomNav items={guruNavItems} />
                </div>
            </div>
        </GuruDataProvider>
    );
}

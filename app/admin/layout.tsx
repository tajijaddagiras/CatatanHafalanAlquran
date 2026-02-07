"use client";

import { BottomNav, adminNavItems } from "@/components/layout";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { AdminDataProvider } from "@/contexts/AdminDataContext";
import React from "react";

import { useTheme } from "next-themes";
// ...

export default function AdminLayout({ children }: { children: React.ReactNode }) {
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
    // ...
    <button
        onClick={toggleDarkMode}
        className="w-full flex items-center justify-center p-3 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 transition-all"
    >
        <span className="material-icons-round mr-2 dark:hidden text-slate-600">dark_mode</span>
        <span className="material-icons-round mr-2 hidden dark:block text-slate-300">light_mode</span>
        <span className="text-sm font-medium">
            {theme === 'dark' ? 'Mod Cerah' : 'Mod Gelap'}
        </span>
    </button>

    return (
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
                    {adminNavItems.map((item) => {
                        const isActive = pathname === item.href;
                        const iconMap: Record<string, string> = {
                            "/admin": "dashboard",
                            "/admin/guru": "school",
                            "/admin/pelajar": "group",
                            "/admin/kelas": "class",
                            "/admin/laporan": "assessment",
                            "/admin/tetapan": "settings"
                        };
                        const iconName = iconMap[item.href] || "dashboard";

                        return (
                            <Link
                                key={item.href}
                                href={item.href}
                                className={`flex items-center px-4 py-3 rounded-lg font-medium transition-all ${isActive
                                    ? "bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 border-r-4 border-emerald-600"
                                    : "text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800"
                                    }`}
                            >
                                <span className="material-icons-round mr-3">{iconName}</span>
                                {item.label}
                            </Link>
                        );
                    })}

                </nav>

                <div className="p-4 mt-auto">
                    <button
                        onClick={toggleDarkMode}
                        className="w-full flex items-center justify-center p-3 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 transition-all"
                    >
                        <span className="material-icons-round mr-2 dark:hidden text-slate-600">dark_mode</span>
                        <span className="material-icons-round mr-2 hidden dark:block text-slate-300">light_mode</span>
                        <span className="text-sm font-medium">Mod Tema</span>
                    </button>

                    <button
                        onClick={logout}
                        className="w-full mt-2 flex items-center justify-center p-3 rounded-xl bg-red-50 dark:bg-red-900/10 text-red-600 hover:bg-red-100 dark:hover:bg-red-900/20 transition-all font-medium"
                    >
                        <span className="material-icons-round mr-2">logout</span>
                        <span className="text-sm">Keluar</span>
                    </button>
                </div>
            </aside>

            {/* Main Content */}
            <main className="flex-1 overflow-y-auto pb-20 lg:pb-0">
                {pathname === '/admin' && (
                    <header className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-6 sm:px-8 py-4 flex items-center justify-between sticky top-0 z-10 transition-colors duration-200">
                        <div className="lg:hidden">
                            <div className="flex items-center space-x-2">
                                <div className="w-8 h-8 bg-emerald-600 rounded-lg flex items-center justify-center">
                                    <span className="material-icons-round text-white text-sm">menu_book</span>
                                </div>
                                <span className="font-bold text-slate-800 dark:text-white">Tasmik Pro</span>
                            </div>
                        </div>

                        <div className="hidden lg:block">
                            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Selamat Datang,</p>
                            <h1 className="text-xl font-bold text-slate-800 dark:text-white flex items-center">
                                {user?.displayName?.toUpperCase() || "ADMINISTRATOR"} 👋
                            </h1>
                        </div>

                        <div className="flex items-center space-x-4">

                            <div className="flex items-center space-x-3 border-l pl-4 border-slate-200 dark:border-slate-700">
                                <div className="text-right hidden sm:block">
                                    <p className="text-sm font-semibold dark:text-white leading-tight">{user?.displayName || "Admin"}</p>
                                    <p className="text-[10px] text-slate-500 uppercase font-bold tracking-tighter">Pentadbir Sistem</p>
                                </div>
                                <div className="w-10 h-10 rounded-full bg-emerald-600 flex items-center justify-center text-white text-sm font-bold ring-2 ring-emerald-600/20">
                                    {user?.displayName?.substring(0, 2).toUpperCase() || "AD"}
                                </div>
                            </div>
                        </div>
                    </header>
                )}

                <div className="transition-all duration-300">
                    <AdminDataProvider>
                        {children}
                    </AdminDataProvider>
                </div>
            </main>

            {/* Mobile Bottom Nav */}
            <div className="lg:hidden">
                <BottomNav items={adminNavItems} />
            </div>
        </div>
    );
}

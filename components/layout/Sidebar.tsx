"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { useTheme } from "next-themes";
import { adminNavItems } from "./BottomNav"; // Reuse nav items

import { useSidebar } from "@/contexts/SidebarContext";

export function Sidebar() {
    const { isOpen, closeSidebar } = useSidebar();
    const pathname = usePathname();
    const { user, logout } = useAuth();
    const { theme, setTheme } = useTheme();

    const toggleDarkMode = () => {
        setTheme(theme === "dark" ? "light" : "dark");
    };

    return (
        <>
            {/* Backdrop for mobile */}
            <div
                className={`fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-30 lg:hidden transition-opacity duration-300 ${isOpen ? "opacity-100" : "opacity-0 pointer-events-none"
                    }`}
                onClick={closeSidebar}
            />

            {/* Sidebar Container */}
            <aside
                className={`fixed lg:sticky top-0 left-0 z-40 w-64 h-full lg:h-screen border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col transition-transform duration-300 transform ${isOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
                    }`}
            >
                <div className="p-6 flex items-center justify-between lg:justify-start space-x-3">
                    <div className="flex items-center space-x-3">
                        <div className="w-10 h-10 bg-emerald-600 rounded-xl flex items-center justify-center shadow-lg shadow-emerald-600/20">
                            <span className="material-icons-round text-white font-bold">menu_book</span>
                        </div>
                        <span className="text-xl font-bold tracking-tight text-slate-800 dark:text-white">Tasmik Pro</span>
                    </div>

                    {/* Close button for mobile */}
                    <button
                        onClick={closeSidebar}
                        className="lg:hidden p-2 text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200"
                    >
                        <span className="material-icons-round">close</span>
                    </button>
                </div>

                <nav className="flex-1 mt-4 px-3 space-y-1 overflow-y-auto">
                    {adminNavItems.map((item) => {
                        const isActive = pathname === item.href;
                        const iconMap: Record<string, string> = {
                            "/admin": "dashboard",
                            "/admin/guru": "school",
                            "/admin/pelajar": "group",
                            "/admin/kelas": "class",
                            "/admin/tasmik": "menu_book",
                            "/admin/laporan": "poll",
                            "/admin/tetapan": "settings"
                        };
                        const iconName = iconMap[item.href] || "dashboard";

                        return (
                            <Link
                                key={item.href}
                                href={item.href}
                                onClick={() => {
                                    if (window.innerWidth < 1024) closeSidebar();
                                }}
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

                <div className="p-4 mt-auto border-t border-slate-100 dark:border-slate-800">
                    <button
                        onClick={toggleDarkMode}
                        className="w-full flex items-center justify-center p-3 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 transition-all mb-2"
                    >
                        <span className="material-icons-round mr-2 dark:hidden text-slate-600">dark_mode</span>
                        <span className="material-icons-round mr-2 hidden dark:block text-slate-300">light_mode</span>
                        <span className="text-sm font-medium">
                            {theme === 'dark' ? 'Mod Cerah' : 'Mod Gelap'}
                        </span>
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
        </>
    );
}

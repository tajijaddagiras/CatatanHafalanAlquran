"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

interface NavItem {
    href: string;
    label: string;
    icon: React.ReactNode;
}

interface BottomNavProps {
    items: NavItem[];
}

export function BottomNav({ items }: BottomNavProps) {
    const pathname = usePathname();

    return (
        <nav className="fixed bottom-0 left-0 right-0 bg-white border-t border-slate-200 px-2 py-2 z-50">
            <div className="max-w-lg mx-auto">
                <ul className="flex justify-around items-center">
                    {items.map((item) => {
                        const isActive = pathname === item.href || pathname.startsWith(item.href + "/");
                        return (
                            <li key={item.href}>
                                <Link
                                    href={item.href}
                                    className={cn(
                                        "flex flex-col items-center gap-1 px-3 py-2 rounded-xl transition-all",
                                        isActive
                                            ? "text-emerald-600 bg-emerald-50"
                                            : "text-slate-500 hover:text-slate-700 hover:bg-slate-50"
                                    )}
                                >
                                    <span className="text-xl">{item.icon}</span>
                                    <span className="text-xs font-medium">{item.label}</span>
                                </Link>
                            </li>
                        );
                    })}
                </ul>
            </div>
        </nav>
    );
}

// Navigation items for Guru
export const guruNavItems: NavItem[] = [
    { href: "/guru", label: "Utama", icon: "🏠" },
    { href: "/guru/kelas", label: "Kelas", icon: "📋" },
    { href: "/guru/tasmik", label: "Tasmik", icon: "➕" },
    { href: "/guru/laporan", label: "Laporan", icon: "📊" },
    { href: "/guru/profil", label: "Profil", icon: "👤" },
];

// Navigation items for Ibu Bapa
export const ibuBapaNavItems: NavItem[] = [
    { href: "/ibu-bapa", label: "Utama", icon: "🏠" },
    { href: "/ibu-bapa/sejarah", label: "Sejarah", icon: "📜" },
    { href: "/ibu-bapa/laporan", label: "Laporan", icon: "📊" },
    { href: "/ibu-bapa/profil", label: "Profil", icon: "👤" },
];

// Navigation items for Admin
export const adminNavItems: NavItem[] = [
    { href: "/admin", label: "Utama", icon: "🏠" },
    { href: "/admin/guru", label: "Guru", icon: "👨‍🏫" },
    { href: "/admin/pelajar", label: "Pelajar", icon: "👤" },
    { href: "/admin/kelas", label: "Kelas", icon: "📋" },
    { href: "/admin/laporan", label: "Laporan", icon: "📊" },
    { href: "/admin/tetapan", label: "Tetapan", icon: "⚙️" },
];

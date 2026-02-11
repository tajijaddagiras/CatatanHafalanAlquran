"use client";

import { Sidebar } from "@/components/layout";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { AdminDataProvider } from "@/contexts/AdminDataContext";
import React, { useState } from "react";

import { useTheme } from "next-themes";
// ...

import { SidebarProvider } from "@/contexts/SidebarContext";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
    const pathname = usePathname();
    const { user } = useAuth();
    const [mounted, setMounted] = React.useState(false);

    React.useEffect(() => {
        setMounted(true);
    }, []);

    if (!mounted) {
        return null;
    }

    return (
        <SidebarProvider>
            <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex transition-colors duration-200">
                {/* Sidebar (Responsive) - Now consumes context internaly */}
                <Sidebar />

                {/* Main Content */}
                <main className="flex-1 overflow-y-auto h-screen flex flex-col">
                    <div className="flex-1 overflow-y-auto bg-slate-50 dark:bg-slate-950 transition-all duration-300">
                        <AdminDataProvider key={user?.uid || 'anonymous'}>
                            {children}
                        </AdminDataProvider>
                    </div>
                </main>
            </div>
        </SidebarProvider>
    );
}

"use client";

import { useState } from "react";
import { useSidebar } from "@/contexts/SidebarContext";
import PelajarTab from "@/app/admin/pangkalan-data/components/PelajarTab";
import GuruTab from "@/app/admin/pangkalan-data/components/GuruTab";
import KelasTab from "@/app/admin/pangkalan-data/components/KelasTab";

export default function PangkalanDataPage() {
    const [activeTab, setActiveTab] = useState<"pelajar" | "guru" | "kelas">("pelajar");
    const { toggleSidebar } = useSidebar();

    return (
        <div className="min-h-screen bg-slate-50 dark:bg-slate-950 transition-colors duration-200">
            {/* Header */}
            <header className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 sticky top-0 z-10 px-4 py-3 md:px-8 md:py-4 transition-colors">
                <div className="flex flex-col gap-4 max-w-7xl mx-auto">
                    <div className="flex flex-row items-center justify-between gap-4">
                        <div className="flex items-center gap-4">
                            <button
                                onClick={toggleSidebar}
                                className="lg:hidden p-2 -ml-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
                            >
                                <span className="material-icons-round text-2xl">menu</span>
                            </button>
                            <div>
                                <h1 className="text-xl font-bold text-slate-800 dark:text-white tracking-tight">Pangkalan Data Master</h1>
                                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Urus data Guru, Pelajar, dan Kelas di satu tempat</p>
                            </div>
                        </div>
                    </div>
                </div>
            </header>

            <main className="max-w-7xl mx-auto p-4 md:p-8 space-y-6">
                {/* Tab Navigation */}
                <div className="flex p-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full sm:w-fit shadow-sm overflow-hidden transition-all">
                    {(["pelajar", "guru", "kelas"] as const).map((tab) => (
                        <button
                            key={tab}
                            onClick={() => setActiveTab(tab)}
                            className={`flex-1 sm:flex-none px-8 py-2.5 rounded-xl text-sm font-bold transition-all capitalize ${activeTab === tab
                                ? "bg-emerald-600 text-white shadow-lg shadow-emerald-600/20"
                                : "text-slate-500 dark:text-slate-400 hover:text-emerald-500 hover:bg-emerald-50 dark:hover:bg-emerald-900/10"
                                }`}
                        >
                            {tab}
                        </button>
                    ))}
                </div>

                {/* Tab Content */}
                <div className="animate-fade-in duration-300">
                    {activeTab === "pelajar" && <PelajarTab />}
                    {activeTab === "guru" && <GuruTab />}
                    {activeTab === "kelas" && <KelasTab />}
                </div>
            </main>
        </div>
    );
}

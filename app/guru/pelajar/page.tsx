"use client";

import Link from "next/link";
import { useGuruData } from "@/contexts/GuruDataContext";
import { Card, Badge, Button } from "@/components/ui";

export default function GuruPelajarPage() {
    const { senaraiPelajar, loading } = useGuruData();

    return (
        <div className="min-h-screen">
            {/* Page Header - Matches Layout Style */}
            <header className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-6 sm:px-8 py-4 sticky top-0 z-10 transition-colors duration-200">
                <div className="max-w-7xl mx-auto flex items-center justify-between">
                    <div className="flex items-center space-x-4">
                        <div>
                            <h1 className="text-xl font-bold text-slate-900 dark:text-white uppercase tracking-tight leading-none">Senarai Pelajar</h1>
                            <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest mt-1">Pantau kemajuan & maklumat pelajar</p>
                        </div>
                    </div>
                    <Button size="sm" className="hidden sm:flex rounded-xl font-bold uppercase tracking-widest text-[10px] shadow-lg shadow-emerald-500/20 px-4">
                        <span className="material-icons-round text-sm mr-1.5">person_add</span>
                        Tambah Pelajar
                    </Button>
                </div>
            </header>

            <div className="p-6 lg:p-10 max-w-7xl mx-auto space-y-8 animate-fade-in">

                {loading ? (
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6 animate-pulse">
                        {[1, 2, 3, 4, 5, 6].map(i => (
                            <div key={i} className="h-40 bg-slate-200 dark:bg-slate-800 rounded-[32px]"></div>
                        ))}
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {senaraiPelajar.length > 0 ? (
                            senaraiPelajar.map((pelajar) => (
                                <Card key={pelajar.id} className="p-6 rounded-[32px] bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all group">
                                    <div className="flex items-start gap-4 mb-4">
                                        <div className="w-14 h-14 rounded-2xl bg-slate-50 dark:bg-slate-800 flex items-center justify-center text-2xl group-hover:bg-emerald-600 group-hover:text-white transition-colors duration-300">
                                            👤
                                        </div>
                                        <div className="flex-1">
                                            <h3 className="font-bold text-slate-900 dark:text-white leading-tight uppercase tracking-tight mb-1">{pelajar.nama}</h3>
                                            <Badge variant="info" size="xs" className="rounded-lg uppercase font-bold tracking-tighter">
                                                {pelajar.noIcPelajar?.substring(0, 6) || "ID PELAJAR"}
                                            </Badge>
                                        </div>
                                    </div>

                                    <div className="space-y-2 pt-4 border-t border-slate-50 dark:border-slate-800">
                                        <div className="flex justify-between items-center text-[10px] font-bold uppercase tracking-widest">
                                            <span className="text-slate-400">Status</span>
                                            <span className="text-emerald-600 dark:text-emerald-400">Aktif</span>
                                        </div>
                                    </div>
                                </Card>
                            ))
                        ) : (
                            <div className="col-span-full py-20 text-center bg-slate-50 dark:bg-slate-900/50 rounded-[40px] border-2 border-dashed border-slate-200 dark:border-slate-800">
                                <span className="material-icons-round text-6xl text-slate-300 dark:text-slate-700 mb-4">search_off</span>
                                <p className="text-slate-500 dark:text-slate-400 font-medium italic">Tiada pelajar dijumpai buat masa ini.</p>
                            </div>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
}

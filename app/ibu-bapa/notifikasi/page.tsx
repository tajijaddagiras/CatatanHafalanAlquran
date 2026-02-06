"use client";

import { useEffect, useState } from "react";
import { Header } from "@/components/layout";
import { Card } from "@/components/ui";
import { useAuth } from "@/contexts/AuthContext";
import { db } from "@/lib/firebase";
import { collection, query, where, orderBy, getDocs, Timestamp } from "firebase/firestore";

interface Notifikasi {
    id: string;
    tajuk: string;
    mesej: string;
    status: "read" | "unread";
    createdAt: Timestamp;
    // Additional fields for detail
    catatanGuru?: string;
    surah?: string;
    ayat?: string;
    gred?: string;
    namaPelajar?: string;
    jenis?: "tasmik" | "formal";
}

export default function NotifikasiIbuBapaPage() {
    const { user } = useAuth();
    const [notifikasi, setNotifikasi] = useState<Notifikasi[]>([]);
    const [loading, setLoading] = useState(true);
    const [selectedNotif, setSelectedNotif] = useState<Notifikasi | null>(null);

    useEffect(() => {
        if (!user) return;
        const fetchNotifikasi = async () => {
            setLoading(true);
            try {
                // 1. Ambil Notifikasi Formal
                const qNotif = query(
                    collection(db, "notifikasi"),
                    where("userId", "==", user.uid)
                );
                const snapNotif = await getDocs(qNotif);
                const formalNotif = snapNotif.docs.map(doc => ({
                    id: doc.id,
                    ...doc.data(),
                    status: (doc.data() as any).status || ((doc.data() as any).dibaca ? "read" : "unread"),
                    jenis: "formal"
                } as Notifikasi));

                // 2. Ambil data Tasmik sebagai "Notifikasi Aktivitas" (Hybrid)
                const qAnak = query(collection(db, "pelajar"), where("ibuBapaId", "==", user.uid));
                const snapAnak = await getDocs(qAnak);
                const kids = snapAnak.docs.map(d => ({ id: d.id, nama: d.data().nama }));

                let activityNotif: Notifikasi[] = [];

                for (const kid of kids) {
                    const qTasmik = query(
                        collection(db, "rekod_tasmik"),
                        where("pelajarId", "==", kid.id)
                    );
                    const snapTasmik = await getDocs(qTasmik);
                    const tasmikEvents = snapTasmik.docs.map(doc => {
                        const d = doc.data();
                        const surahName = d.surah || d.surahNama || "Tiada Nama Surah";
                        return {
                            id: `tasmik-${doc.id}`,
                            tajuk: `📖 Aktiviti Tasmik: ${kid.nama}`,
                            mesej: `${kid.nama} telah tasmik Surah ${surahName} (Ayat ${d.ayat}) dengan gred ${d.gred}.`,
                            status: "read",
                            createdAt: d.tarikh,
                            catatanGuru: d.catatanGuru || d.nota || "-",
                            surah: surahName,
                            ayat: d.ayat,
                            gred: d.gred,
                            namaPelajar: kid.nama,
                            jenis: "tasmik"
                        } as Notifikasi;
                    });
                    activityNotif = [...activityNotif, ...tasmikEvents];
                }

                const allNotif = [...formalNotif, ...activityNotif];
                allNotif.sort((a, b) => {
                    const timeA = (a.createdAt as any)?.toMillis?.() || 0;
                    const timeB = (b.createdAt as any)?.toMillis?.() || 0;
                    return timeB - timeA;
                });

                setNotifikasi(allNotif);
            } catch (err) {
                console.error("Gagal ambil notifikasi:", err);
            } finally {
                setLoading(false);
            }
        };
        fetchNotifikasi();
    }, [user]);

    return (
        <div>
            <Header title="Notifikasi" showBack />

            <div className="px-4 py-4 space-y-3">
                {loading ? (
                    <div className="py-20 text-center text-slate-500">Memuatkan notifikasi...</div>
                ) : (
                    <>
                        {notifikasi.map((n) => {
                            let masaDisplay = "Baru sahaja";
                            if (n.createdAt instanceof Timestamp) {
                                const diff = Date.now() - n.createdAt.toMillis();
                                const minutes = Math.floor(diff / 60000);
                                const hours = Math.floor(diff / 3600000);
                                const days = Math.floor(diff / 86400000);

                                if (minutes < 1) masaDisplay = "Baru sahaja";
                                else if (minutes < 60) masaDisplay = `${minutes} minit lalu`;
                                else if (hours < 24) masaDisplay = `${hours} jam lalu`;
                                else if (days === 1) masaDisplay = "Kelmarin";
                                else masaDisplay = n.createdAt.toDate().toLocaleDateString('ms-MY');
                            }

                            return (
                                <Card
                                    key={n.id}
                                    interactive
                                    className={n.status === 'unread' ? 'border-l-4 border-l-emerald-500 bg-emerald-50/30' : ''}
                                    onClick={() => setSelectedNotif(n)}
                                >
                                    <div className="flex justify-between items-start">
                                        <h4 className={`font-semibold ${n.status === 'unread' ? 'text-emerald-700' : 'text-slate-800'}`}>
                                            {n.status === 'unread' && <span className="inline-block w-2 h-2 bg-emerald-500 rounded-full mr-2"></span>}
                                            {n.tajuk}
                                        </h4>
                                        <span className="text-[10px] text-slate-400 whitespace-nowrap ml-2">{masaDisplay}</span>
                                    </div>
                                    <p className="text-sm text-slate-600 mt-1 leading-relaxed line-clamp-2">
                                        {n.mesej}
                                    </p>
                                </Card>
                            );
                        })}

                        {notifikasi.length === 0 && (
                            <div className="text-center py-20 text-slate-400">
                                <span className="text-5xl block mb-4">🔔</span>
                                <p>Tiada notifikasi baru</p>
                            </div>
                        )}
                    </>
                )}
            </div>

            {/* Detail Modal */}
            {selectedNotif && (
                <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
                    <div className="bg-white rounded-3xl w-full max-w-sm p-6 animate-in fade-in zoom-in duration-300">
                        <div className="flex justify-between items-start mb-4">
                            <div className="p-3 bg-emerald-50 rounded-2xl text-2xl">
                                {selectedNotif.jenis === 'tasmik' ? '📖' : '🔔'}
                            </div>
                            <button
                                onClick={() => setSelectedNotif(null)}
                                className="p-2 text-slate-400 hover:text-slate-600 transition-colors"
                            >
                                ✕
                            </button>
                        </div>

                        <h3 className="text-lg font-bold text-slate-800 mb-2">{selectedNotif.tajuk}</h3>
                        <p className="text-sm text-slate-600 leading-relaxed mb-6 whitespace-pre-wrap">
                            {selectedNotif.mesej}
                        </p>

                        {selectedNotif.jenis === 'tasmik' && (
                            <div className="bg-slate-50 rounded-2xl p-4 space-y-3 mb-6">
                                <div className="flex justify-between text-sm">
                                    <span className="text-slate-500">Surah</span>
                                    <span className="font-semibold text-slate-800">{selectedNotif.surah}</span>
                                </div>
                                <div className="flex justify-between text-sm">
                                    <span className="text-slate-500">Ayat</span>
                                    <span className="font-semibold text-slate-800">{selectedNotif.ayat}</span>
                                </div>
                                <div className="flex justify-between text-sm">
                                    <span className="text-slate-500">Gred</span>
                                    <span className="font-bold text-emerald-600">Gred {selectedNotif.gred}</span>
                                </div>
                                <div className="pt-2 border-t border-slate-200">
                                    <span className="text-xs text-slate-400 block mb-1">Catatan Guru:</span>
                                    <p className="text-sm text-slate-700 italic">
                                        "{selectedNotif.catatanGuru}"
                                    </p>
                                </div>
                            </div>
                        )}

                        <button
                            onClick={() => setSelectedNotif(null)}
                            className="w-full py-3 bg-emerald-600 text-white font-bold rounded-2xl shadow-lg shadow-emerald-500/20 hover:bg-emerald-700 transition-colors"
                        >
                            Tutup
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}


"use client";

import { useState, useEffect } from "react";
import { Header } from "@/components/layout";
import { Card, Button, Input, Select, GradeBadge } from "@/components/ui";
import { SURAH_LIST, JUZUK_LIST, GRED_OPTIONS } from "@/lib/constants";
import { useAuth } from "@/contexts/AuthContext";
import { db } from "@/lib/firebase";
import { collection, query, where, getDocs, addDoc, serverTimestamp, doc, updateDoc, getDoc } from "firebase/firestore";
import { Pelajar, Kelas } from "@/types";
import { useRouter } from "next/navigation";

export default function TasmikFormPage() {
    const { user } = useAuth();
    const router = useRouter();
    const [senaraiKelas, setSenaraiKelas] = useState<Kelas[]>([]);
    const [senaraiPelajar, setSenaraiPelajar] = useState<Pelajar[]>([]);
    const [selectedKelas, setSelectedKelas] = useState("");
    const [selectedPelajar, setSelectedPelajar] = useState("");
    const [surah, setSurah] = useState("1");
    const [ayat, setAyat] = useState("");
    const [juzuk, setJuzuk] = useState("1");
    const [gred, setGred] = useState("A");
    const [nota, setNota] = useState("");
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [loading, setLoading] = useState(true);

    // Fetch Guru's Classes
    useEffect(() => {
        if (!user) return;
        const fetchKelas = async () => {
            const q = query(collection(db, "kelas"), where("guruId", "==", user.uid));
            const snapshot = await getDocs(q);
            const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Kelas));
            setSenaraiKelas(data);

            // Auto Select if only 1 class
            if (data.length === 1) {
                setSelectedKelas(data[0].id);
            }

            setLoading(false);
        };
        fetchKelas();
    }, [user]);

    // Fetch Students when Class changes
    useEffect(() => {
        if (!selectedKelas) {
            setSenaraiPelajar([]);
            return;
        }

        const fetchPelajar = async () => {
            console.log("Fetching pelajar for kelas:", selectedKelas);
            try {
                // Query where kelasId matches selected class ID
                const q = query(collection(db, "pelajar"), where("kelasId", "==", selectedKelas));
                const snapshot = await getDocs(q);

                if (snapshot.empty) {
                    console.log("No pelajar found for this class ID. Trying legacy field 'kelas' as fallback...");
                    // Fallback: If no students found by ID, try finding by Name (Legacy Support)
                    const selectedKelasData = senaraiKelas.find(k => k.id === selectedKelas);
                    if (selectedKelasData) {
                        const qLegacy = query(collection(db, "pelajar"), where("kelas", "==", selectedKelasData.nama));
                        const snapLegacy = await getDocs(qLegacy);
                        const dataLegacy = snapLegacy.docs.map(doc => ({ id: doc.id, ...doc.data() } as Pelajar));
                        setSenaraiPelajar(dataLegacy);
                        return;
                    }
                }

                const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Pelajar));
                console.log("Pelajar fetched:", data);
                setSenaraiPelajar(data);
            } catch (error) {
                console.error("Error fetching pelajar:", error);
                alert("Gagal mengambil data pelajar. Sila semak sambungan internet.");
            }
        };

        fetchPelajar();
    }, [selectedKelas, senaraiKelas]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!user || !selectedPelajar) return;

        setIsSubmitting(true);
        try {
            const selectedSurah = SURAH_LIST.find((s: any) => s.nombor === parseInt(surah));
            const juzukBaru = parseInt(juzuk);

            // 1. Simpan rekod tasmik baru
            await addDoc(collection(db, "rekod_tasmik"), {
                pelajarId: selectedPelajar,
                guruId: user.uid,
                surahNama: selectedSurah?.namaRumi || "Unknown",
                surahNombor: selectedSurah?.nombor || 0,
                surah: selectedSurah?.namaRumi || "Unknown",
                ayat,
                juzuk: juzukBaru,
                gred,
                catatanGuru: nota,
                tarikh: serverTimestamp(),
                tarikhMasa: new Date(),
                disahkanIbuBapa: false,
                disahkan: false
            });

            // 2. Fetch data pelajar sedia ada untuk bandingkan progress
            const pelajarRef = doc(db, "pelajar", selectedPelajar);
            const pelajarSnap = await getDoc(pelajarRef);

            if (pelajarSnap.exists()) {
                const pelajarData = pelajarSnap.data();
                const juzukSemasa = pelajarData.juzukSelesai || pelajarData.juzukSemasa || 0;
                const namaPelajar = pelajarData.nama || "Anak anda";
                const ibuBapaId = pelajarData.ibuBapaId || pelajarData.penjagaId;

                // 3. Hanya update jika juzuk baru >= juzuk lama (progress maju atau sama)
                if (juzukBaru >= juzukSemasa) {
                    const progresKhatam = Math.round((juzukBaru / 30) * 100);

                    await updateDoc(pelajarRef, {
                        juzukSelesai: juzukBaru,
                        juzukSemasa: juzukBaru,
                        progresKhatam: progresKhatam,
                        lastTasmik: serverTimestamp()
                    });
                } else {
                    // Juzuk baru lebih rendah (mungkin ulang kaji), hanya update lastTasmik
                    await updateDoc(pelajarRef, {
                        lastTasmik: serverTimestamp()
                    });
                }

                // 4. Auto-generate notifikasi ke Ibu Bapa jika ada ibuBapaId
                if (ibuBapaId) {
                    const notifMessage = nota
                        ? `${namaPelajar} telah tasmik Juzuk ${juzukBaru}, Surah ${selectedSurah?.namaRumi || ''} (Ayat ${ayat}) dengan gred ${gred}. Catatan guru: "${nota}"`
                        : `${namaPelajar} telah tasmik Juzuk ${juzukBaru}, Surah ${selectedSurah?.namaRumi || ''} (Ayat ${ayat}) dengan gred ${gred}.`;

                    await addDoc(collection(db, "notifikasi"), {
                        userId: ibuBapaId,
                        pelajarId: selectedPelajar,
                        tajuk: `📖 Rekod Tasmik Baharu - ${namaPelajar}`,
                        mesej: notifMessage,
                        jenis: "tasmik",
                        dibaca: false,
                        createdAt: serverTimestamp()
                    });
                }
            }

            alert("Rekod Tasmik berjaya disimpan!");
            router.push("/guru");
        } catch (error) {
            alert("Gagal menyimpan rekod. Sila cuba lagi.");
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div>
            <Header title="Rekod Tasmik Baharu" showBack haptic />

            <form onSubmit={handleSubmit} className="px-4 py-6 space-y-6 pb-24">
                {/* Bahagian Pelajar */}
                <section>
                    <h2 className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-3 px-1">Maklumat Pelajar</h2>
                    <Card className="space-y-4">
                        <Select
                            label="Pilih Kelas"
                            value={selectedKelas}
                            onChange={(e) => setSelectedKelas(e.target.value)}
                            required
                        >
                            <option value="">-- Pilih Kelas --</option>
                            {senaraiKelas.map((k: Kelas) => (
                                <option key={k.id} value={k.id}>{k.nama}</option>
                            ))}
                        </Select>

                        <Select
                            label="Pilih Pelajar"
                            value={selectedPelajar}
                            onChange={(e) => setSelectedPelajar(e.target.value)}
                            disabled={!selectedKelas}
                            required
                        >
                            <option value="">-- Pilih Pelajar --</option>
                            {senaraiPelajar.map((p: Pelajar) => (
                                <option key={p.id} value={p.id}>{p.nama}</option>
                            ))}
                        </Select>
                    </Card>
                </section>

                {/* Bahagian Bacaan */}
                <section>
                    <h2 className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-3 px-1">Butiran Bacaan</h2>
                    <Card className="space-y-4">
                        <div className="grid grid-cols-2 gap-4">
                            <Select
                                label="Juzuk"
                                value={juzuk}
                                onChange={(e) => setJuzuk(e.target.value)}
                            >
                                {JUZUK_LIST.map((j: number) => (
                                    <option key={j} value={j}>Juzuk {j}</option>
                                ))}
                            </Select>
                            <Select
                                label="Surah"
                                value={surah}
                                onChange={(e) => setSurah(e.target.value)}
                            >
                                {SURAH_LIST.map((s: any) => (
                                    <option key={s.nombor} value={s.nombor}>{s.nombor}. {s.namaRumi}</option>
                                ))}
                            </Select>
                        </div>
                        <Input
                            label="Ayat"
                            placeholder="Contoh: 1-10"
                            value={ayat}
                            onChange={(e) => setAyat(e.target.value)}
                            required
                        />
                    </Card>
                </section>

                {/* Bahagian Penilaian */}
                <section>
                    <h2 className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-3 px-1">Penilaian & Gred</h2>
                    <Card>
                        <div className="grid grid-cols-3 gap-3">
                            {GRED_OPTIONS.map((opt: any) => (
                                <button
                                    key={opt.value}
                                    type="button"
                                    onClick={() => setGred(opt.value)}
                                    className={`flex flex-col items-center p-3 rounded-2xl border-2 transition-all ${gred === opt.value
                                        ? "border-emerald-500 bg-emerald-50 ring-4 ring-emerald-500/10"
                                        : "border-slate-100 hover:border-slate-200"
                                        }`}
                                >
                                    <GradeBadge gred={opt.value} size="lg" className="mb-2" />
                                    <span className={`text-[10px] font-bold ${gred === opt.value ? 'text-emerald-700' : 'text-slate-400'}`}>
                                        {opt.label}
                                    </span>
                                </button>
                            ))}
                        </div>

                        <div className="mt-6">
                            <label className="text-sm font-semibold text-slate-700 mb-2 block">Nota / Teguran</label>
                            <textarea
                                className="w-full h-24 p-4 rounded-2xl bg-slate-50 border border-slate-100 focus:bg-white focus:border-emerald-300 focus:ring-4 focus:ring-emerald-500/5 transition-all outline-none text-sm resize-none"
                                placeholder="Contoh: Perlu perbaiki makhraj huruf..."
                                value={nota}
                                onChange={(e) => setNota(e.target.value)}
                            />
                        </div>
                    </Card>
                </section>

                {/* Buttons */}
                <div className="fixed bottom-24 left-0 right-0 px-4">
                    <Button type="submit" size="lg" className="w-full shadow-lg shadow-emerald-500/20" isLoading={isSubmitting}>
                        Simpan Rekod Tasmik
                    </Button>
                </div>
            </form>
        </div>
    );
}

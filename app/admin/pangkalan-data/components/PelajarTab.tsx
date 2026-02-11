"use client";

import { useState } from "react";
import { collection, addDoc, serverTimestamp, doc, updateDoc, deleteDoc, query, where, getDocs, writeBatch } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAdminData } from "@/contexts/AdminDataContext";
import { useAuth } from "@/contexts/AuthContext";
import { SURAH_LIST } from "@/lib/constants";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

export default function PelajarTab() {
    const { userProfile } = useAuth();
    const {
        senaraiPelajar: rawPelajar,
        senaraiKelas: rawKelas,
        senaraiTasmik,
        syncing
    } = useAdminData();

    const [saving, setSaving] = useState(false);
    const [searchQuery, setSearchQuery] = useState("");
    const [filterKelas, setFilterKelas] = useState("");
    const [filterTahun, setFilterTahun] = useState("Semua");
    const [showAddModal, setShowAddModal] = useState(false);
    const [showEditModal, setShowEditModal] = useState(false);
    const [showBulkModal, setShowBulkModal] = useState(false);
    const [selectedPelajar, setSelectedPelajar] = useState<any>(null);
    const [csvFile, setCsvFile] = useState<File | null>(null);

    const [formData, setFormData] = useState({
        nama: "", ic: "", kelasId: "", namaKelas: "",
        jantina: "Lelaki", tahapSemasa: "Iqra' 1", tahun: "",
        surah: "", ayat: "", juzuk: ""
    });

    const senaraiKelas = rawKelas || [];
    const kelasOptions = [
        { value: "", label: "Semua Kelas" },
        ...senaraiKelas.map(k => ({ value: k.id, label: k.nama }))
    ];

    const senaraiPelajar = (rawPelajar || []).map(p => {
        const kelasObj = senaraiKelas.find(k => k.id === p.kelasId);
        const latestTasmik = (senaraiTasmik || []).find(t => t.pelajarId === p.id);

        let tahap = p.tahapSemasa || "Iqra' 1";
        let surah = p.lastSurah || "";
        let ayat = p.lastAyat || "";
        let juzuk = p.lastJuzuk || p.juzukSelesai || 0;

        if (latestTasmik) {
            tahap = latestTasmik.jenisBacaan === "iqra" ? `Iqra' ${latestTasmik.iqraJilid}` : "Al-Quran";
            surah = latestTasmik.surahNama || latestTasmik.surah || "";
            ayat = latestTasmik.ayat || "";
            juzuk = latestTasmik.juzuk || 0;
        }

        return {
            ...p,
            kelas: kelasObj ? kelasObj.nama : (p.kelas || "Tanpa Kelas"),
            tahapSemasa: tahap,
            lastSurah: surah,
            lastAyat: ayat,
            lastJuzuk: juzuk,
            kehadiran: p.kehadiran || 0
        };
    });

    const resetForm = () => {
        setFormData({
            nama: "", ic: "", kelasId: "", namaKelas: "",
            jantina: "Lelaki", tahapSemasa: "Iqra' 1", tahun: "",
            surah: "", ayat: "", juzuk: ""
        });
    };

    const handleAddPelajar = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!formData.nama || !formData.kelasId || !userProfile?.institutionId) {
            alert("Sila isi maklumat yang diperlukan.");
            return;
        }
        setSaving(true);
        try {
            await addDoc(collection(db, "pelajar"), {
                nama: formData.nama,
                ic: formData.ic,
                kelasId: formData.kelasId,
                kelas: formData.namaKelas,
                institutionId: userProfile.institutionId,
                jantina: formData.jantina,
                tahun: formData.tahun,
                tahapSemasa: formData.tahapSemasa,
                lastSurah: formData.surah,
                lastAyat: formData.ayat,
                juzukSelesai: parseInt(formData.juzuk) || 0,
                lastJuzuk: parseInt(formData.juzuk) || 0,
                status: "aktif",
                kehadiran: 100,
                createdAt: serverTimestamp()
            });
            resetForm();
            setShowAddModal(false);
        } catch (error) {
            alert("Gagal menyimpan data pelajar.");
        } finally {
            setSaving(false);
        }
    };

    const handleUpdatePelajar = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedPelajar) return;
        setSaving(true);
        try {
            await updateDoc(doc(db, "pelajar", selectedPelajar.id), {
                nama: formData.nama,
                ic: formData.ic,
                kelasId: formData.kelasId,
                kelas: formData.namaKelas,
                jantina: formData.jantina,
                tahun: formData.tahun,
                tahapSemasa: formData.tahapSemasa,
                lastSurah: formData.surah,
                lastAyat: formData.ayat,
                juzukSelesai: parseInt(formData.juzuk) || 0,
                lastJuzuk: parseInt(formData.juzuk) || 0
            });
            setShowEditModal(false);
            setSelectedPelajar(null);
            resetForm();
            alert("Berjaya dikemas kini!");
        } catch (error) {
            alert("Gagal mengemas kini.");
        } finally {
            setSaving(false);
        }
    };

    const handleDeletePelajar = async (id: string, nama: string) => {
        if (!window.confirm(`Hapus pelajar "${nama}" dan semua rekod tasmik?`)) return;
        try {
            const qTasmik = query(collection(db, "rekod_tasmik"), where("pelajarId", "==", id));
            const tasmikSnap = await getDocs(qTasmik);
            const deleteTasmikPromises = tasmikSnap.docs.map(d => deleteDoc(d.ref));
            await Promise.all(deleteTasmikPromises);
            await deleteDoc(doc(db, "pelajar", id));
            alert("Hapus berjaya.");
        } catch (error) {
            alert("Gagal hapus.");
        }
    };

    const openEditModal = (p: any) => {
        setSelectedPelajar(p);
        setFormData({
            nama: p.nama || "", ic: p.ic || "",
            kelasId: p.kelasId || "", namaKelas: p.kelas || "",
            jantina: p.jantina || "Lelaki", tahapSemasa: p.tahapSemasa || "Iqra' 1",
            tahun: p.tahun || "", surah: p.lastSurah || "",
            ayat: p.lastAyat || "", juzuk: p.lastJuzuk || ""
        });
        setShowEditModal(true);
    };

    const filteredPelajar = senaraiPelajar.filter(p => {
        const matchSearch = (p.nama || "").toLowerCase().includes(searchQuery.toLowerCase()) || (p.ic || "").toLowerCase().includes(searchQuery.toLowerCase());
        const matchKelas = filterKelas === "" || p.kelasId === filterKelas;
        const studentYear = p.tahun || (() => {
            const match = (p.kelas || "").match(/\d/);
            return match ? match[0] : null;
        })();
        const matchTahun = filterTahun === "Semua" || studentYear === filterTahun;
        return matchSearch && matchKelas && matchTahun;
    });

    const handleBulkUpload = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!csvFile || !userProfile?.institutionId) return;
        setSaving(true);
        const instId = userProfile.institutionId;
        const reader = new FileReader();
        reader.onload = async (evt) => {
            const text = evt.target?.result as string;
            const lines = text.split("\n");
            const headers = lines[0].split(",").map(h => h.trim().toLowerCase());
            const parsedRows: any[] = [];

            for (let i = 1; i < lines.length; i++) {
                if (!lines[i].trim()) continue;
                const vals = lines[i].split(",").map(v => v.trim());
                const row: any = {
                    status: "aktif",
                    kehadiran: 100,
                    createdAt: serverTimestamp(),
                    tahapSemasa: "Iqra' 1",
                    juzukSelesai: 0,
                    lastJuzuk: 0,
                    institutionId: instId
                };
                headers.forEach((h, idx) => {
                    if (h === "nama") row.nama = vals[idx];
                    if (h === "ic") row.ic = vals[idx];
                    if (h === "jantina") row.jantina = vals[idx];
                    if (h === "kelas") row._kelasNama = vals[idx];
                    if (h === "tahun") row.tahun = vals[idx];
                    if (h === "tahap") row._tahap = vals[idx];
                    if (h === "surah") row._surah = vals[idx];
                    if (h === "ayat") row._ayat = vals[idx];
                    if (h === "juzuk") row._juzuk = vals[idx];
                });

                if (row._tahap) {
                    const t = row._tahap.toLowerCase();
                    if (t.includes("quran")) {
                        row.tahapSemasa = "Al-Quran";
                        row.lastSurah = row._surah || "";
                        row.lastAyat = row._ayat || "";
                        row.lastJuzuk = parseInt(row._juzuk) || 0;
                    } else {
                        const n = parseInt(t.replace(/\D/g, ""));
                        if (n >= 1 && n <= 6) row.tahapSemasa = `Iqra' ${n}`;
                    }
                }
                delete row._tahap; delete row._surah; delete row._ayat; delete row._juzuk;
                if (row.nama) parsedRows.push(row);
            }

            const kMap: any = {};
            senaraiKelas.forEach(k => kMap[k.nama.toLowerCase()] = k);
            const batch = writeBatch(db);
            for (const r of parsedRows) {
                const kn = r._kelasNama; delete r._kelasNama;
                if (kn && kMap[kn.toLowerCase()]) {
                    r.kelasId = kMap[kn.toLowerCase()].id;
                    r.kelas = kMap[kn.toLowerCase()].nama;
                }
                else if (kn) {
                    const nRef = doc(collection(db, "kelas"));
                    batch.set(nRef, {
                        nama: kn,
                        institutionId: instId,
                        createdAt: serverTimestamp()
                    });
                    r.kelasId = nRef.id; r.kelas = kn;
                    kMap[kn.toLowerCase()] = { id: nRef.id, nama: kn };
                }
                batch.set(doc(collection(db, "pelajar")), r);
            }
            await batch.commit();
            alert("Bulk upload selesai!");
            setShowBulkModal(false);
            setSaving(false);
        };
        reader.readAsText(csvFile);
    };

    return (
        <div className="space-y-6">
            <div className="flex flex-col md:flex-row items-center justify-between gap-4">
                <div className="flex overflow-x-auto pb-2 gap-2 no-scrollbar w-full md:w-auto">
                    {["Semua", "1", "2", "3", "4", "5", "6"].map(t => (
                        <button key={t} onClick={() => setFilterTahun(t)} className={`px-5 py-2 rounded-full text-xs font-bold whitespace-nowrap transition-all ${filterTahun === t ? "bg-emerald-600 text-white shadow-lg shadow-emerald-600/20" : "bg-white dark:bg-slate-900 text-slate-500 border border-slate-200 dark:border-slate-800"}`}>
                            {t === "Semua" ? "Semua Tahun" : `Tahun ${t}`}
                        </button>
                    ))}
                </div>
                <div className="flex items-center gap-2 w-full md:w-auto">
                    <button onClick={() => setShowBulkModal(true)} className="flex-1 md:flex-none bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 px-4 py-2.5 rounded-xl text-xs font-bold flex items-center justify-center transition-all">
                        <span className="material-symbols-outlined mr-2 text-lg">upload_file</span> Bulk Upload
                    </button>
                    <button onClick={() => {
                        const doc = new jsPDF();
                        doc.text("SENARAI PELAJAR - TASMIK PRO", 14, 15);
                        autoTable(doc, {
                            startY: 25,
                            head: [["Nama", "Kelas", "Tahap", "Pencapaian"]],
                            body: filteredPelajar.map(p => [p.nama, p.kelas, p.tahapSemasa, p.lastSurah ? `${p.lastSurah} (${p.lastAyat})` : "-"]),
                        });
                        doc.save(`Senarai_Pelajar_${filterTahun !== "Semua" ? "Tahun_" + filterTahun : "Semua"}.pdf`);
                    }} className="flex-1 md:flex-none bg-blue-600 text-white px-5 py-2.5 rounded-xl text-xs font-bold flex items-center justify-center shadow-lg transition-all">
                        <span className="material-symbols-outlined mr-2 text-lg">picture_as_pdf</span> Cetak PDF
                    </button>
                    <button onClick={() => { resetForm(); setShowAddModal(true); }} className="flex-1 md:flex-none bg-emerald-600 text-white px-5 py-2.5 rounded-xl text-xs font-bold flex items-center justify-center shadow-lg transition-all">
                        <span className="material-symbols-outlined mr-2 text-lg">person_add</span> Tambah Pelajar
                    </button>
                </div>
            </div>

            <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 flex flex-wrap gap-3 items-center shadow-sm">
                <div className="flex-1 min-w-[280px] relative">
                    <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">search</span>
                    <input type="text" placeholder="Cari nama atau ID..." className="w-full pl-10 pr-4 py-2.5 bg-slate-50 dark:bg-slate-800 border-none rounded-xl text-sm focus:ring-2 focus:ring-emerald-500 outline-none" value={searchQuery} onChange={e => setSearchQuery(e.target.value)} />
                </div>
                <select className="bg-slate-50 dark:bg-slate-800 border-none rounded-xl text-sm py-2.5 px-4 min-w-[150px] outline-none" value={filterKelas} onChange={e => setFilterKelas(e.target.value)}>
                    {kelasOptions.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden overflow-x-auto">
                <table className="w-full text-left">
                    <thead>
                        <tr className="bg-slate-50 dark:bg-slate-800/50 border-b border-slate-100 dark:border-slate-800">
                            <th className="px-6 py-4 text-[10px] font-bold text-slate-400 uppercase tracking-widest text-center">Nama Pelajar</th>
                            <th className="px-6 py-4 text-[10px] font-bold text-slate-400 uppercase tracking-widest text-center">Kelas</th>
                            <th className="px-6 py-4 text-[10px] font-bold text-slate-400 uppercase tracking-widest text-center">Tahap</th>
                            <th className="px-6 py-4 text-[10px] font-bold text-slate-400 uppercase tracking-widest text-center">Kehadiran</th>
                            <th className="px-6 py-4 text-[10px] font-bold text-slate-400 uppercase tracking-widest text-center">Tindakan</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-50 dark:divide-slate-800">
                        {filteredPelajar.map(p => (
                            <tr key={p.id} className="hover:bg-slate-50/40 dark:hover:bg-slate-800/20 transition-all">
                                <td className="px-6 py-3.5">
                                    <div className="flex items-center space-x-3">
                                        <div className="w-9 h-9 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center font-bold text-slate-500 text-xs">{p.nama?.substring(0, 1)}</div>
                                        <div>
                                            <p className="font-bold text-slate-800 dark:text-white text-sm line-clamp-1">{p.nama}</p>
                                            <p className="text-[10px] text-slate-400 font-medium tracking-tight">{p.ic || "TIADA ID"}</p>
                                        </div>
                                    </div>
                                </td>
                                <td className="px-6 py-3.5 text-center">
                                    <span className="px-2.5 py-1 bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-300 rounded-lg text-[10px] font-black uppercase">{p.kelas}</span>
                                </td>
                                <td className="px-6 py-3.5 text-center">
                                    <div className="flex flex-col items-center">
                                        <p className="text-xs font-black text-slate-700 dark:text-slate-200 uppercase">{p.tahapSemasa}</p>
                                        <p className="text-[9px] text-slate-400 font-bold uppercase">{p.lastSurah ? `${p.lastSurah} (${p.lastAyat})` : "-"}</p>
                                    </div>
                                </td>
                                <td className="px-6 py-3.5 text-center">
                                    <span className="text-[10px] font-black text-emerald-600 bg-emerald-50 dark:bg-emerald-900/20 px-2.5 py-0.5 rounded-lg">{p.kehadiran}%</span>
                                </td>
                                <td className="px-6 py-3.5 text-center">
                                    <div className="flex items-center justify-center space-x-1">
                                        <button onClick={() => openEditModal(p)} className="p-1.5 text-slate-400 hover:text-emerald-500 transition-all"><span className="material-symbols-outlined text-lg">edit_square</span></button>
                                        <button onClick={() => handleDeletePelajar(p.id, p.nama)} className="p-1.5 text-slate-400 hover:text-red-500 transition-all"><span className="material-symbols-outlined text-lg">delete</span></button>
                                    </div>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            {(showAddModal || showEditModal) && (
                <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm">
                    <div className="bg-white dark:bg-slate-900 w-full max-w-lg rounded-2xl p-6 shadow-2xl animate-in zoom-in duration-200 flex flex-col max-h-[90vh]">
                        <div className="flex justify-between items-center mb-6 shrink-0">
                            <h3 className="text-xl font-bold text-slate-800 dark:text-white uppercase tracking-tighter">{showAddModal ? "Tambah Pelajar" : "Kemaskini Profil"}</h3>
                            <button onClick={() => { setShowAddModal(false); setShowEditModal(false); }} className="text-slate-400 hover:text-slate-600"><span className="material-symbols-outlined">close</span></button>
                        </div>
                        <div className="overflow-y-auto pr-2 space-y-4">
                            <form onSubmit={showAddModal ? handleAddPelajar : handleUpdatePelajar} className="space-y-4">
                                <div>
                                    <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1.5 tracking-widest">Nama Penuh</label>
                                    <input className="w-full bg-slate-50 dark:bg-slate-800 border-none rounded-xl p-3 text-sm focus:ring-2 focus:ring-emerald-500 outline-none transition-all" value={formData.nama} onChange={e => setFormData({ ...formData, nama: e.target.value })} required />
                                </div>
                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1.5 tracking-widest">ID / MyKid</label>
                                        <input className="w-full bg-slate-50 dark:bg-slate-800 border-none rounded-xl p-3 text-sm" value={formData.ic} onChange={e => setFormData({ ...formData, ic: e.target.value })} />
                                    </div>
                                    <div>
                                        <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1.5 tracking-widest">Jantina</label>
                                        <select className="w-full bg-slate-50 dark:bg-slate-800 border-none rounded-xl p-3 text-sm" value={formData.jantina} onChange={e => setFormData({ ...formData, jantina: e.target.value })}>
                                            <option value="Lelaki">Lelaki</option>
                                            <option value="Perempuan">Perempuan</option>
                                        </select>
                                    </div>
                                </div>
                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1.5 tracking-widest">Kelas</label>
                                        <select className="w-full bg-slate-50 dark:bg-slate-800 border-none rounded-xl p-3 text-sm" value={formData.kelasId} onChange={e => setFormData({ ...formData, kelasId: e.target.value, namaKelas: kelasOptions.find(o => o.value === e.target.value)?.label || "" })} required>
                                            <option value="">Pilih Kelas</option>
                                            {kelasOptions.slice(1).map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1.5 tracking-widest">Tahun</label>
                                        <select className="w-full bg-slate-50 dark:bg-slate-800 border-none rounded-xl p-3 text-sm" value={formData.tahun} onChange={e => setFormData({ ...formData, tahun: e.target.value })} required>
                                            <option value="">Pilih Tahun</option>
                                            {[1, 2, 3, 4, 5, 6].map(v => <option key={v} value={v}>Tahun {v}</option>)}
                                        </select>
                                    </div>
                                </div>
                                <div>
                                    <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1.5 tracking-widest">Tahap Semasa</label>
                                    <select className="w-full bg-slate-50 dark:bg-slate-800 border-none rounded-xl p-3 text-sm" value={formData.tahapSemasa} onChange={e => setFormData({ ...formData, tahapSemasa: e.target.value })}>
                                        <option value="Iqra' 1">Iqra' 1</option>
                                        <option value="Iqra' 2">Iqra' 2</option>
                                        <option value="Iqra' 3">Iqra' 3</option>
                                        <option value="Iqra' 4">Iqra' 4</option>
                                        <option value="Iqra' 5">Iqra' 5</option>
                                        <option value="Iqra' 6">Iqra' 6</option>
                                        <option value="Al-Quran">Al-Quran</option>
                                    </select>
                                </div>
                                {formData.tahapSemasa === "Al-Quran" && (
                                    <div className="bg-emerald-50 dark:bg-emerald-950/30 p-4 rounded-2xl grid grid-cols-2 gap-3">
                                        <div className="col-span-2">
                                            <label className="block text-[9px] font-bold text-emerald-600 uppercase mb-1">Surah Terkini</label>
                                            <select className="w-full bg-white dark:bg-slate-800 border-none rounded-lg p-2 text-xs" value={formData.surah} onChange={e => setFormData({ ...formData, surah: e.target.value })}>
                                                <option value="">-- Pilih Surah --</option>
                                                {SURAH_LIST.map((s: any) => <option key={s.nombor} value={s.namaRumi}>{s.nombor}. {s.namaRumi}</option>)}
                                            </select>
                                        </div>
                                        <div>
                                            <label className="block text-[9px] font-bold text-emerald-600 uppercase mb-1">Ayat</label>
                                            <input className="w-full bg-white dark:bg-slate-800 border-none rounded-lg p-2 text-xs" placeholder="Cth: 1-5" value={formData.ayat} onChange={e => setFormData({ ...formData, ayat: e.target.value })} />
                                        </div>
                                        <div>
                                            <label className="block text-[9px] font-bold text-emerald-600 uppercase mb-1">Juzuk</label>
                                            <input className="w-full bg-white dark:bg-slate-800 border-none rounded-lg p-2 text-xs" type="number" value={formData.juzuk} onChange={e => setFormData({ ...formData, juzuk: e.target.value })} />
                                        </div>
                                    </div>
                                )}
                                <div className="pt-4 flex justify-end gap-3 shrink-0">
                                    <button type="button" onClick={() => { setShowAddModal(false); setShowEditModal(false); }} className="px-6 py-2.5 text-xs font-black text-slate-500 uppercase tracking-widest">Batal</button>
                                    <button type="submit" disabled={saving} className="bg-emerald-600 text-white px-10 py-2.5 rounded-xl text-xs font-black uppercase tracking-widest shadow-lg shadow-emerald-600/20">{saving ? "Menyimpan..." : "Simpan Data"}</button>
                                </div>
                            </form>
                        </div>
                    </div>
                </div>
            )}

            {showBulkModal && (
                <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm">
                    <div className="bg-white dark:bg-slate-900 w-full max-w-md rounded-2xl p-6 shadow-2xl animate-in zoom-in duration-200">
                        <div className="flex justify-between items-center mb-6">
                            <h3 className="text-xl font-bold text-slate-800 dark:text-white uppercase tracking-tighter">Bulk Upload Pelajar</h3>
                            <button onClick={() => setShowBulkModal(false)} className="text-slate-400 hover:text-slate-600"><span className="material-symbols-outlined">close</span></button>
                        </div>
                        <div className="p-8 border-2 border-dashed border-slate-200 dark:border-slate-800 rounded-2xl flex flex-col items-center text-center">
                            <span className="material-symbols-outlined text-4xl text-slate-300 mb-4">csv</span>
                            <p className="text-sm font-bold text-slate-600 dark:text-slate-400 mb-2">Muat Naik Fail CSV</p>
                            <p className="text-xs text-slate-400 mb-6">Sila pastikan kolum: Nama, IC, Jantina, Kelas, Tahun, Tahap, Surah, Ayat, Juzuk</p>
                            <input type="file" accept=".csv" onChange={e => setCsvFile(e.target.files?.[0] || null)} className="hidden" id="csv-input" />
                            <label htmlFor="csv-input" className="bg-slate-100 dark:bg-slate-800 px-6 py-2.5 rounded-xl text-xs font-black cursor-pointer hover:bg-emerald-50 transition-all">{csvFile ? csvFile.name : "Pilih Fail .csv"}</label>
                        </div>
                        <div className="mt-6 flex justify-end gap-3">
                            <button onClick={() => setShowBulkModal(false)} className="px-5 text-xs font-black text-slate-400 uppercase">Batal</button>
                            <button onClick={handleBulkUpload} disabled={!csvFile || saving} className="bg-emerald-600 text-white px-8 py-2.5 rounded-xl text-xs font-black uppercase shadow-lg disabled:opacity-50">{saving ? "Memproses..." : "Muat Naik"}</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

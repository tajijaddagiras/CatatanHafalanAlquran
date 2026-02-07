// TypeScript Types for Tasmik Application

export type UserRole = 'guru' | 'ibu-bapa' | 'admin';

export type GradeType = 'A' | 'B' | 'C';
export type GradeLabel = 'Mumtaz' | 'Jayyid' | 'Perlu Bimbingan';

export type JenisBacaan = 'hafazan' | 'tilawah';

export interface User {
    id: string;
    nama: string;
    email: string;
    noTelefon: string;
    role: UserRole;
    avatarUrl?: string;
    createdAt: Date;
}

export interface Guru extends User {
    role: 'guru';
    kelasIds: string[];
}

export interface IbuBapa extends User {
    role: 'ibu-bapa';
    anakIds: string[];
}

export interface Admin extends User {
    role: 'admin';
    pusatTahfizId: string;
}

export interface Pelajar {
    id: string;
    nama: string;
    noIcPelajar?: string;
    tarikhLahir?: Date;
    kelasId: string;
    kelas?: string; // Cache nama kelas
    ibuBapaId: string;
    avatarUrl?: string;
    progresKhatam: number; // 0-100 percentage
    juzukSemasa: number;
    juzukSelesai?: number; // Alias
    lastTasmik?: Date | any; // Last tasmik timestamp
    status?: string; // aktif / tidak-aktif
    createdAt: Date;
}

export interface Kelas {
    id: string;
    nama: string;
    guruId: string;
    guru?: string; // Nama guru (optional)
    pusatTahfizId?: string;
    pelajarIds?: string[];
    pelajarCount?: number; // Jumlah pelajar (cache)
    deskripsi?: string;
    jadual?: JadualKelas[] | string; // Allow string for legacy or simple display
    hari?: string; // Cache primary day for easy listing
    masa?: string; // Legacy time string
    masaMula?: string;
    masaTamat?: string;
}

export interface JadualKelas {
    hari: 'Isnin' | 'Selasa' | 'Rabu' | 'Khamis' | 'Jumaat' | 'Sabtu' | 'Ahad';
    masaMula: string; // HH:mm format
    masaTamat: string;
}

export interface Surah {
    nombor: number;
    namaArab: string;
    namaRumi: string;
    juzuk: number[];
    jumlahAyat: number;
}

export interface RekodTasmik {
    id: string;
    pelajarId: string;
    guruId: string;
    kelasId: string;
    tarikhMasa: Date;

    // Maklumat Bacaan
    jenisBacaan: JenisBacaan;
    surahNombor: number;
    surahNama: string;
    surah?: string; // Alias for compatibility
    ayat: string;   // Use string for ranges like "1-10"
    ayatMula?: number;
    ayatAkhir?: number;
    juzuk: number;
    halaman?: number;

    // Penilaian
    gred: GradeType;
    gredLabel: GradeLabel;

    // Optional
    catatanGuru?: string;
    rakamanSuaraUrl?: string;

    // Status
    disahkanIbuBapa: boolean;
    disahkan?: boolean; // Alias
    tarikhPengesahan?: Date;
    tarikh?: any; // Alias for Firestore timestamp or Date
    pelajarNama?: string; // Cached name for listing
}

export interface Kehadiran {
    id: string;
    pelajarId: string;
    kelasId: string;
    tarikh: Date;
    status: 'hadir' | 'tidak-hadir' | 'cuti';
    catatan?: string;
}

export interface Notifikasi {
    id: string;
    userId: string;
    jenis: 'tasmik' | 'kehadiran' | 'laporan' | 'umum';
    tajuk: string;
    mesej: string;
    dibaca: boolean;
    tarikhMasa: Date;
    linkTo?: string;
}

export interface LaporanBulanan {
    pelajarId: string;
    bulan: number;
    tahun: number;
    jumlahSesi: number;
    jumlahAyat: number;
    peratusKehadiran: number;
    gredPurata: string;
    pecahanGred: {
        A: number;
        B: number;
        C: number;
    };
}

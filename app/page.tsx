import Link from "next/link";
import { Button } from "@/components/ui";

export default function HomePage() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-emerald-50 via-white to-emerald-50">
      {/* Hero Section */}
      <div className="relative overflow-hidden">
        {/* Decorative Elements */}
        <div className="absolute top-0 right-0 w-64 h-64 bg-emerald-200/30 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2" />
        <div className="absolute bottom-0 left-0 w-48 h-48 bg-amber-200/30 rounded-full blur-3xl translate-y-1/2 -translate-x-1/2" />

        <div className="relative max-w-lg mx-auto px-6 pt-16 pb-12 text-center">
          {/* Logo */}
          <div className="inline-flex items-center justify-center w-20 h-20 bg-gradient-to-br from-emerald-500 to-emerald-600 rounded-2xl shadow-lg shadow-emerald-500/30 mb-6">
            <span className="text-4xl">🕌</span>
          </div>

          <h1 className="text-3xl font-bold text-slate-800 mb-3">
            Tasmik
          </h1>
          <p className="text-lg text-emerald-600 font-medium mb-2">
            Rekod Digital Al-Quran
          </p>
          <p className="text-slate-600 mb-8">
            Sistem perekodan tasmik moden untuk sekolah, pusat tahfiz dan kelas mengaji di Malaysia
          </p>

          {/* Features */}
          <div className="grid grid-cols-3 gap-4 mb-10">
            <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100">
              <div className="text-2xl mb-2">📖</div>
              <p className="text-xs text-slate-600">Rekod Tasmik Digital</p>
            </div>
            <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100">
              <div className="text-2xl mb-2">📊</div>
              <p className="text-xs text-slate-600">Pantau Progres</p>
            </div>
            <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100">
              <div className="text-2xl mb-2">🔔</div>
              <p className="text-xs text-slate-600">Notifikasi Real-time</p>
            </div>
          </div>

          {/* CTA Buttons */}
          <div className="space-y-3">
            <Link href="/login" className="block">
              <Button size="lg" className="w-full">
                Log Masuk
              </Button>
            </Link>
            <Link href="/register" className="block">
              <Button variant="secondary" size="lg" className="w-full">
                Daftar Akaun Baru
              </Button>
            </Link>
          </div>
        </div>
      </div>

      {/* User Types Section */}
      <div className="max-w-lg mx-auto px-6 py-12">
        <h2 className="text-lg font-semibold text-slate-800 mb-6 text-center">
          Untuk Siapa?
        </h2>

        <div className="space-y-4">
          <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-100 flex items-start gap-4">
            <div className="w-12 h-12 bg-emerald-100 rounded-xl flex items-center justify-center flex-shrink-0">
              <span className="text-2xl">👨‍🏫</span>
            </div>
            <div>
              <h3 className="font-semibold text-slate-800 mb-1">Guru (Ustaz/Ustazah)</h3>
              <p className="text-sm text-slate-600">
                Rekod bacaan pelajar dengan cepat dan mudah. Tiada lagi buku rekod lusuh!
              </p>
            </div>
          </div>

          <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-100 flex items-start gap-4">
            <div className="w-12 h-12 bg-amber-100 rounded-xl flex items-center justify-center flex-shrink-0">
              <span className="text-2xl">👨‍👩‍👧</span>
            </div>
            <div>
              <h3 className="font-semibold text-slate-800 mb-1">Ibu Bapa / Penjaga</h3>
              <p className="text-sm text-slate-600">
                Pantau progres anak secara real-time. Terima notifikasi setiap sesi tasmik.
              </p>
            </div>
          </div>

          <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-100 flex items-start gap-4">
            <div className="w-12 h-12 bg-blue-100 rounded-xl flex items-center justify-center flex-shrink-0">
              <span className="text-2xl">🏫</span>
            </div>
            <div>
              <h3 className="font-semibold text-slate-800 mb-1">Admin (Pihak Sekolah)</h3>
              <p className="text-sm text-slate-600">
                Urus guru, pelajar dan kelas. Lihat laporan keseluruhan pusat tahfiz.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Footer */}
      <footer className="text-center py-6 text-sm text-slate-500">
        <p>© 2026 Tasmik. Hak Cipta Terpelihara.</p>
      </footer>
    </div>
  );
}

import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { AuthProvider } from "@/contexts/AuthContext";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Tasmik - Rekod Digital Al-Quran",
  description: "Sistem rekod tasmik digital untuk sekolah, pusat tahfiz dan kelas mengaji di Malaysia",
  keywords: ["tasmik", "al-quran", "hafazan", "tilawah", "tahfiz", "malaysia"],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ms">
      <body className={`${inter.variable} antialiased`}>
        <AuthProvider>
          {children}
        </AuthProvider>
      </body>
    </html>
  );
}

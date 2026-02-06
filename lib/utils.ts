import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
    return twMerge(clsx(inputs));
}

export function formatTarikh(date: Date): string {
    return new Intl.DateTimeFormat("ms-MY", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
    }).format(date);
}

export function formatTarikhRingkas(date: Date): string {
    return new Intl.DateTimeFormat("ms-MY", {
        day: "numeric",
        month: "short",
        year: "numeric",
    }).format(date);
}

export function formatMasa(date: Date): string {
    return new Intl.DateTimeFormat("ms-MY", {
        hour: "2-digit",
        minute: "2-digit",
    }).format(date);
}

export function hitungProgresKhatam(juzukSelesai: number): number {
    return Math.round((juzukSelesai / 30) * 100);
}

export function getGredColor(gred: string): string {
    switch (gred) {
        case "A":
            return "badge-grade-a";
        case "B":
            return "badge-grade-b";
        case "C":
            return "badge-grade-c";
        default:
            return "bg-slate-200";
    }
}

export function getGredLabel(gred: string): string {
    switch (gred) {
        case "A":
            return "Mumtaz";
        case "B":
            return "Jayyid";
        case "C":
            return "Perlu Bimbingan";
        default:
            return "";
    }
}

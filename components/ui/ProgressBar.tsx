import { cn } from "@/lib/utils";

interface ProgressBarProps {
    value: number; // 0-100
    max?: number;
    showLabel?: boolean;
    label?: string;
    size?: "sm" | "md" | "lg";
    className?: string;
}

export function ProgressBar({
    value,
    max = 100,
    showLabel = true,
    label,
    size = "md",
    className,
}: ProgressBarProps) {
    const percentage = Math.min(Math.max((value / max) * 100, 0), 100);

    const sizes = {
        sm: "h-2",
        md: "h-3",
        lg: "h-4",
    };

    return (
        <div className={cn("w-full", className)}>
            {(showLabel || label) && (
                <div className="flex justify-between items-center mb-1.5">
                    <span className="text-sm text-slate-600">{label}</span>
                    <span className="text-sm font-semibold text-emerald-600">
                        {Math.round(percentage)}%
                    </span>
                </div>
            )}
            <div className={cn("progress-bar", sizes[size])}>
                <div
                    className="progress-bar-fill"
                    style={{ width: `${percentage}%` }}
                />
            </div>
        </div>
    );
}

// Progress Khatam khusus untuk progres 30 Juzuk
interface KhatamProgressProps {
    juzukSelesai: number;
    totalJuzuk?: number;
    showDetails?: boolean;
}

export function KhatamProgress({
    juzukSelesai,
    totalJuzuk = 30,
    showDetails = true,
}: KhatamProgressProps) {
    const percentage = (juzukSelesai / totalJuzuk) * 100;

    return (
        <div className="bg-gradient-to-br from-emerald-50 to-emerald-100 rounded-2xl p-4 border border-emerald-200">
            <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                    <span className="text-2xl">📖</span>
                    <span className="font-semibold text-slate-800">Progres Khatam</span>
                </div>
                <span className="text-2xl font-bold text-emerald-600">
                    {Math.round(percentage)}%
                </span>
            </div>

            <div className="progress-bar h-4 mb-3">
                <div
                    className="progress-bar-fill"
                    style={{ width: `${percentage}%` }}
                />
            </div>

            {showDetails && (
                <div className="flex justify-between text-sm">
                    <span className="text-slate-600">
                        <span className="font-semibold text-emerald-700">{juzukSelesai}</span> / {totalJuzuk} Juzuk
                    </span>
                    <span className="text-slate-500">
                        {totalJuzuk - juzukSelesai} juzuk lagi
                    </span>
                </div>
            )}
        </div>
    );
}

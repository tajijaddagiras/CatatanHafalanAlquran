import { cn } from "@/lib/utils";

type BadgeVariant = "success" | "warning" | "error" | "info" | "default" | "secondary" | "grade-a" | "grade-b" | "grade-c" | "outline";

interface BadgeProps {
    children: React.ReactNode;
    variant?: BadgeVariant;
    size?: "xs" | "sm" | "md";
    icon?: React.ReactNode;
    className?: string;
}

export function Badge({
    children,
    variant = "default",
    size = "md",
    icon,
    className
}: BadgeProps) {
    const variants: Record<BadgeVariant, string> = {
        success: "bg-green-100 text-green-700",
        warning: "bg-amber-100 text-amber-700",
        error: "bg-red-100 text-red-700",
        info: "bg-blue-100 text-blue-700",
        default: "bg-slate-100 text-slate-700",
        secondary: "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300",
        "grade-a": "badge-grade-a",
        "grade-b": "badge-grade-b",
        "grade-c": "badge-grade-c",
        outline: "border border-slate-200 text-slate-500 bg-transparent",
    };

    const sizes = {
        xs: "px-1.5 py-0.5 text-[10px]",
        sm: "px-2 py-0.5 text-xs",
        md: "px-3 py-1 text-sm",
    };

    return (
        <span
            className={cn(
                "inline-flex items-center gap-1 font-medium rounded-full",
                variants[variant],
                sizes[size],
                className
            )}
        >
            {icon}
            {children}
        </span>
    );
}

// Grade Badge khusus untuk penilaian tasmik
interface GradeBadgeProps {
    gred: "A" | "B" | "C";
    showLabel?: boolean;
    size?: "xs" | "sm" | "md" | "lg";
    className?: string;
}

export function GradeBadge({ gred, showLabel = true, size = "md", className }: GradeBadgeProps) {
    const config = {
        A: { label: "Mumtaz", icon: "🏆", sublabel: "Lancar" },
        B: { label: "Jayyid", icon: "⭐", sublabel: "Baik" },
        C: { label: "Perlu Bimbingan", icon: "📚", sublabel: "Merangkak" },
    };

    const sizes = {
        xs: "px-1.5 py-0.5 text-[10px]",
        sm: "px-2 py-1 text-xs",
        md: "px-3 py-1.5 text-sm",
        lg: "px-4 py-2 text-base",
    };

    const { label, icon, sublabel } = config[gred];

    return (
        <span
            className={cn(
                "inline-flex items-center gap-1.5 font-semibold rounded-xl",
                `badge-grade-${gred.toLowerCase()}`,
                sizes[size],
                className
            )}
        >
            <span>{icon}</span>
            {showLabel && (
                <span>
                    {gred} <span className="font-normal opacity-90">({sublabel})</span>
                </span>
            )}
        </span>
    );
}

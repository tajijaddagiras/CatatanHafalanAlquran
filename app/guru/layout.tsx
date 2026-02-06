import { BottomNav, guruNavItems } from "@/components/layout";

export default function GuruLayout({ children }: { children: React.ReactNode }) {
    return (
        <div className="min-h-screen bg-slate-50 pb-20">
            {children}
            <BottomNav items={guruNavItems} />
        </div>
    );
}

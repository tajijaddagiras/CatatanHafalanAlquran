import { NextRequest, NextResponse } from "next/server";
import { adminAuth } from "@/lib/firebase-admin";

export async function GET() {
    return NextResponse.json({ status: "API Route is active" });
}

export async function POST(req: NextRequest) {
    console.log("--- API DELETE USER CALLED ---");
    try {
        const body = await req.json().catch(() => ({}));
        console.log("UID to delete:", body.uid);
        const { uid } = body;

        if (!uid) {
            return NextResponse.json({ error: "UID tidak disediakan." }, { status: 400 });
        }

        // TODO: Tambahkan pengecekan apakah requester adalah Admin
        // Untuk saat ini kita asumsikan pemanggil memiliki hak (Client side akan handle validasi awal)

        await adminAuth.deleteUser(uid);

        return NextResponse.json({ message: "User berjaya dihapus dari Authentication." });
    } catch (error: any) {
        console.error("Error deleting user from Auth:", error);
        return NextResponse.json(
            { error: "Gagal menghapus user dari Auth: " + error.message },
            { status: 500 }
        );
    }
}

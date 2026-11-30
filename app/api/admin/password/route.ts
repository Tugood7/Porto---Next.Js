import { NextResponse } from "next/server";
import {
  createSessionToken,
  getAdminSession,
  getSessionCookieOptions,
  updateAdminCredentials,
  verifyAdminCredentials,
} from "@/app/lib/auth";

export async function POST(request: Request) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json()) as {
      currentPassword?: string;
      newUsername?: string;
      newPassword?: string;
    };

    const currentPassword = body.currentPassword ?? "";
    const newUsername = (body.newUsername || session.username).trim();
    const newPassword = body.newPassword ?? "";

    if (!currentPassword || !newPassword) {
      return NextResponse.json(
        { error: "Password saat ini dan password baru wajib diisi." },
        { status: 400 }
      );
    }

    if (newPassword.length < 6) {
      return NextResponse.json(
        { error: "Password baru minimal 6 karakter." },
        { status: 400 }
      );
    }

    const valid = await verifyAdminCredentials(session.username, currentPassword);
    if (!valid) {
      return NextResponse.json(
        { error: "Password saat ini salah." },
        { status: 403 }
      );
    }

    await updateAdminCredentials(newUsername, newPassword);
    const token = createSessionToken(newUsername);
    const res = NextResponse.json({ ok: true, username: newUsername });
    res.cookies.set({ ...getSessionCookieOptions(request), value: token });
    return res;
  } catch {
    return NextResponse.json(
      { error: "Gagal memperbarui password." },
      { status: 500 }
    );
  }
}


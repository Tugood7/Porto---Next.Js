import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { getAdminSession } from "@/app/lib/auth";
import {
  getPortfolioData,
  resetPortfolioData,
  savePortfolioData,
} from "@/app/lib/store";
import { autoTranslatePortfolioData } from "@/app/lib/translate";
import { PortfolioData } from "@/interfaces/post";

export async function GET() {
  const data = await getPortfolioData();
  return NextResponse.json(data);
}

export async function PUT(request: Request) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json()) as PortfolioData;
    if (!body || !body.profile || !Array.isArray(body.projects)) {
      return NextResponse.json(
        { error: "Struktur data portofolio tidak valid." },
        { status: 400 }
      );
    }

    const previous = await getPortfolioData();
    const translated = await autoTranslatePortfolioData(body, previous);

    await savePortfolioData(translated);
    revalidatePath("/", "layout");
    return NextResponse.json({ ok: true, data: translated });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json(
      { error: `Gagal menyimpan perubahan: ${message}` },
      { status: 500 }
    );
  }
}

export async function DELETE() {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const data = await resetPortfolioData();
  revalidatePath("/", "layout");
  return NextResponse.json({ ok: true, data });
}


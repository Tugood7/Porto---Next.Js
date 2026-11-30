import fs from "fs/promises";
import path from "path";
import { NextResponse } from "next/server";
import { getAdminSession } from "@/app/lib/auth";
import { UPLOADS_DIR } from "@/app/lib/store";

const IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/svg+xml",
]);

const VIDEO_TYPES = new Set([
  "video/mp4",
  "video/webm",
  "video/quicktime",
  "video/ogg",
]);

const DOC_TYPES = new Set(["application/pdf"]);

const ALLOWED_EXTS = new Set([
  "jpg",
  "jpeg",
  "png",
  "webp",
  "gif",
  "svg",
  "pdf",
  "mp4",
  "webm",
  "mov",
  "ogv",
]);

const MAX_IMAGE_OR_DOC_BYTES = 15 * 1024 * 1024; // 15 MB
const MAX_VIDEO_BYTES = 95 * 1024 * 1024; // 95 MB

export async function POST(request: Request) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "File tidak ditemukan." },
        { status: 400 }
      );
    }

    const isImage = IMAGE_TYPES.has(file.type);
    const isVideo = VIDEO_TYPES.has(file.type);
    const isDoc = DOC_TYPES.has(file.type);

    if (!isImage && !isVideo && !isDoc) {
      return NextResponse.json(
        {
          error:
            "Format file harus gambar (JPG, PNG, WebP, GIF, SVG), video (MP4, WebM, MOV), atau PDF.",
        },
        { status: 400 }
      );
    }

    const maxBytes = isVideo ? MAX_VIDEO_BYTES : MAX_IMAGE_OR_DOC_BYTES;
    if (file.size > maxBytes) {
      return NextResponse.json(
        {
          error: isVideo
            ? "Ukuran video maksimal 95 MB."
            : "Ukuran file maksimal 15 MB.",
        },
        { status: 400 }
      );
    }

    const rawExt = file.name.split(".").pop()?.toLowerCase() ?? "";
    const fallbackExt = isVideo ? "mp4" : isDoc ? "pdf" : "jpg";
    const safeExt = ALLOWED_EXTS.has(rawExt) ? rawExt : fallbackExt;
    const safeBase =
      file.name
        .replace(/\.[^/.]+$/, "")
        .toLowerCase()
        .replace(/[^a-z0-9-_]/g, "-")
        .replace(/-+/g, "-")
        .slice(0, 40) || "media";

    const filename = `${Date.now()}-${safeBase}.${safeExt}`;
    await fs.mkdir(UPLOADS_DIR, { recursive: true });
    const buffer = Buffer.from(await file.arrayBuffer());
    await fs.writeFile(path.join(UPLOADS_DIR, filename), buffer);

    return NextResponse.json(
      {
        url: `/api/uploads/${filename}`,
        filename,
        mediaType: isVideo ? "video" : isImage ? "image" : "file",
      },
      { status: 201 }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Upload failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

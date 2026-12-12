import { NextResponse } from "next/server";
import { z } from "zod";
import { UPLOAD_FOLDERS } from "@/lib/constants";
import { AuthError, requireRole } from "@/server/auth/session";
import { getStorageProvider } from "@/server/integrations/storage";

const folderSchema = z.enum(UPLOAD_FOLDERS);

export async function POST(request: Request): Promise<NextResponse> {
  try {
    await requireRole(["staff", "admin"]);

    const formData = await request.formData();
    const file = formData.get("file");
    const folderRaw = formData.get("folder");

    const folderParsed = folderSchema.safeParse(folderRaw);
    if (!folderParsed.success) {
      return NextResponse.json({ error: "Invalid upload folder." }, { status: 400 });
    }
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Missing image file." }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const uploaded = await getStorageProvider().saveImage({
      folder: folderParsed.data,
      buffer,
      declaredMimeType: file.type,
    });

    return NextResponse.json({ ok: true, url: uploaded.url, key: uploaded.key });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Image upload failed." },
      { status: 400 },
    );
  }
}

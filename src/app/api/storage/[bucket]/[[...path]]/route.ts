import { promises as fs } from "node:fs";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedServerUser } from "@/lib/auth/session";

const ALLOWED_BUCKETS = new Set(["avatars", "progress-photos"]);

function getStorageRoot(): string {
  return process.env.UPLOAD_STORAGE_DIR || path.join(process.cwd(), ".shaperadar_uploads");
}

function resolveSafeTargetPath(bucket: string, relPath: string): string | null {
  if (!ALLOWED_BUCKETS.has(bucket)) return null;
  const cleanRel = relPath.replace(/^\/+/, "");
  if (!cleanRel || cleanRel.includes("..") || cleanRel.includes("\0")) return null;
  const root = path.resolve(getStorageRoot(), bucket);
  const full = path.resolve(root, cleanRel);
  if (!full.startsWith(root + path.sep)) return null;
  return full;
}

function contentTypeFromExt(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === ".png") return "image/png";
  if (ext === ".webp") return "image/webp";
  if (ext === ".gif") return "image/gif";
  return "image/jpeg";
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ bucket: string; path?: string[] }> }
) {
  const { bucket, path: pathParts } = await context.params;
  const relPath = (pathParts || []).join("/");
  const fullPath = resolveSafeTargetPath(bucket, relPath);
  if (!fullPath) {
    return NextResponse.json({ error: "Invalid file path" }, { status: 400 });
  }

  // Strictly enforce privacy on progress-photos
  if (bucket === "progress-photos") {
    const user = await getAuthenticatedServerUser(req);
    if (!user) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }
    const ownerPrefix = relPath.split("/")[0];
    if (ownerPrefix !== user.id && user.role !== "admin" && user.role !== "coach") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
  }

  try {
    const buf = await fs.readFile(fullPath);
    return new NextResponse(buf, {
      status: 200,
      headers: {
        "Content-Type": contentTypeFromExt(fullPath),
        "Cache-Control": bucket === "progress-photos" ? "private, max-age=300" : "public, max-age=86400"
      }
    });
  } catch {
    return NextResponse.json({ error: "File not found" }, { status: 404 });
  }
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ bucket: string; path?: string[] }> }
) {
  const user = await getAuthenticatedServerUser(req);
  if (!user) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }

  const { bucket } = await context.params;
  if (!ALLOWED_BUCKETS.has(bucket)) {
    return NextResponse.json({ error: "Invalid storage bucket" }, { status: 400 });
  }

  const formData = await req.formData().catch(() => null);
  if (!formData) {
    return NextResponse.json({ error: "Multipart form data required" }, { status: 400 });
  }

  const file = formData.get("file");
  const rawPath = String(formData.get("path") || "");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "No file uploaded" }, { status: 400 });
  }

  if (file.size > 10 * 1024 * 1024) {
    return NextResponse.json({ error: "File size exceeds 10 MB limit" }, { status: 400 });
  }

  const cleanRel = rawPath.replace(/^\/+/, "");
  if (!cleanRel.startsWith(`${user.id}/`)) {
    return NextResponse.json({ error: "Storage path must stay inside your user folder" }, { status: 403 });
  }

  const fullPath = resolveSafeTargetPath(bucket, cleanRel);
  if (!fullPath) {
    return NextResponse.json({ error: "Invalid storage path" }, { status: 400 });
  }

  await fs.mkdir(path.dirname(fullPath), { recursive: true });
  const arrayBuffer = await file.arrayBuffer();
  await fs.writeFile(fullPath, Buffer.from(arrayBuffer));

  const publicUrl = `/api/storage/${bucket}/${cleanRel
    .split("/")
    .map(encodeURIComponent)
    .join("/")}`;

  return NextResponse.json({ path: cleanRel, publicUrl });
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ bucket: string; path?: string[] }> }
) {
  const user = await getAuthenticatedServerUser(req);
  if (!user) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }

  const { bucket } = await context.params;
  const body = await req.json().catch(() => null);
  const paths: string[] = Array.isArray(body?.paths) ? body.paths : [];

  for (const rel of paths) {
    const cleanRel = String(rel).replace(/^\/+/, "");
    if (!cleanRel.startsWith(`${user.id}/`) && user.role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const fullPath = resolveSafeTargetPath(bucket, cleanRel);
    if (fullPath) {
      await fs.unlink(fullPath).catch(() => undefined);
    }
  }

  return NextResponse.json({ ok: true });
}

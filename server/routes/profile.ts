import fs from "fs/promises";
import path from "path";
import type { Request, Response } from "express";
import { createClient } from "@supabase/supabase-js";
import { SUPABASE_ANON_KEY, SUPABASE_URL } from "../config";

const AVATARS_DIR = path.resolve(process.cwd(), "data", "avatars");
const MAX_AVATAR_BYTES = 5 * 1024 * 1024;

const MIME_TO_EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
};

const EXT_TO_MIME: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif",
};

const SAFE_FILENAME_RE = /^[0-9a-zA-Z_-]+\.(jpg|jpeg|png|webp|gif)$/;

export async function handleUploadProfileAvatar(req: Request, res: Response) {
  try {
    const authHeader = req.headers["authorization"];
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({ error: "Unauthorized" });
    }

    const userSupabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: { user } } = await userSupabase.auth.getUser();
    if (!user) return res.status(401).json({ error: "Unauthorized" });

    const dataBase64 = typeof req.body?.dataBase64 === "string" ? req.body.dataBase64.trim() : "";
    const rawMime = typeof req.body?.mimeType === "string" ? req.body.mimeType.trim().toLowerCase() : "image/jpeg";
    const ext = MIME_TO_EXT[rawMime];

    if (!dataBase64 || !ext) {
      return res.status(400).json({ error: "지원되는 이미지 파일(JPG, PNG, WEBP, GIF)을 선택해주세요." });
    }

    const base64Body = dataBase64.includes(",") ? dataBase64.split(",").pop() || "" : dataBase64;
    const buffer = Buffer.from(base64Body, "base64");
    if (!buffer.length || buffer.length > MAX_AVATAR_BYTES) {
      return res.status(400).json({ error: "이미지 크기는 5MB 이하여야 합니다." });
    }

    await fs.mkdir(AVATARS_DIR, { recursive: true });
    const fileName = `${user.id}-${Date.now()}.${ext}`;
    const targetPath = path.join(AVATARS_DIR, fileName);
    await fs.writeFile(targetPath, buffer);

    res.json({ url: `/api/avatars/${fileName}` });
  } catch (error) {
    console.error("upload profile avatar error:", error);
    res.status(500).json({ error: "프로필 이미지 업로드에 실패했습니다." });
  }
}

export async function handleGetProfileAvatar(req: Request, res: Response) {
  try {
    const fileName = String(req.params.fileName || "").trim();
    if (!SAFE_FILENAME_RE.test(fileName)) {
      return res.status(404).end();
    }

    const targetPath = path.join(AVATARS_DIR, fileName);
    const data = await fs.readFile(targetPath);
    const ext = fileName.split(".").pop()?.toLowerCase() || "jpg";
    res.setHeader("Content-Type", EXT_TO_MIME[ext] || "image/jpeg");
    res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
    res.send(data);
  } catch {
    res.status(404).end();
  }
}

import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.86.0";
import { Response as ShimResponse, type Request as ShimRequest } from "./shim.ts";
import { SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY, SUPABASE_URL } from "./config.ts";
import * as A from "./analytics.ts";

type Handler = (req: ShimRequest, res: ShimResponse) => unknown;

// Same paths the old local server exposed under /api, so the app's behaviour is unchanged.
const routes: Array<[string, string, Handler]> = [
  ["GET", "/analytics/privacy", A.handleGetPrivacySettings],
  ["POST", "/analytics/privacy", A.handleUpdatePrivacySettings],
  ["POST", "/analytics/vocab-view", A.handleRecordVocabView],
  ["GET", "/analytics/vocab-views/:vocabId", A.handleGetVocabViews],
  ["POST", "/analytics/site-visit", A.handleRecordSiteVisit],
  ["GET", "/analytics/admin/site-views", A.handleGetAdminSiteViews],
  ["GET", "/share-links/status/:vocabId", A.handleGetShareLinkStatus],
  ["POST", "/share-links", A.handleUpsertShareLink],
  ["POST", "/share-links/sync", A.handleSyncShareLink],
  ["GET", "/share-links/resolve/:token", A.handleResolveShareToken],
  ["GET", "/share-links/vocab/:vocabId", A.handleGetLinkSharedVocabulary],
  ["GET", "/share-policy/:vocabId", A.handleGetSharePolicy],
  ["POST", "/share-policy/:vocabId", A.handleUpdateSharePolicy],
  ["POST", "/vocabularies/register-clone", A.handleRegisterClonedVocab],
  ["GET", "/vocabularies/restrictions", A.handleGetClonedRestrictions],
  ["GET", "/vocabularies/restriction/:vocabId", A.handleGetSingleVocabRestriction],
  ["POST", "/profile/avatar", handleUploadAvatar],
];

function match(pattern: string, path: string): Record<string, string> | null {
  const p = pattern.split("/"), a = path.split("/");
  if (p.length !== a.length) return null;
  const params: Record<string, string> = {};
  for (let i = 0; i < p.length; i++) {
    if (p[i].startsWith(":")) params[p[i].slice(1)] = decodeURIComponent(a[i]);
    else if (p[i] !== a[i]) return null;
  }
  return params;
}

const MIME_TO_EXT: Record<string, string> = { "image/jpeg": "jpg", "image/jpg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif" };

async function handleUploadAvatar(req: ShimRequest, res: ShimResponse) {
  const auth = req.headers["authorization"];
  if (!auth?.startsWith("Bearer ")) return res.status(401).json({ error: "Unauthorized" });
  const userClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { global: { headers: { Authorization: auth } } });
  const { data: { user } } = await userClient.auth.getUser();
  if (!user) return res.status(401).json({ error: "Unauthorized" });
  const dataBase64 = typeof req.body?.dataBase64 === "string" ? req.body.dataBase64.trim() : "";
  const mime = typeof req.body?.mimeType === "string" ? req.body.mimeType.trim().toLowerCase() : "image/jpeg";
  const ext = MIME_TO_EXT[mime];
  if (!dataBase64 || !ext) return res.status(400).json({ error: "지원되는 이미지 파일(JPG, PNG, WEBP, GIF)을 선택해주세요." });
  const b64 = dataBase64.includes(",") ? dataBase64.split(",").pop() || "" : dataBase64;
  const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  if (!bytes.length || bytes.length > 5 * 1024 * 1024) return res.status(400).json({ error: "이미지 크기는 5MB 이하여야 합니다." });
  const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
  const path = `${user.id}/${Date.now()}.${ext}`;
  const { error } = await admin.storage.from("avatars").upload(path, bytes, { contentType: mime });
  if (error) return res.status(500).json({ error: "프로필 이미지 업로드에 실패했습니다." });
  return res.json({ url: admin.storage.from("avatars").getPublicUrl(path).data.publicUrl });
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const url = new URL(request.url);
  const path = url.pathname.replace(/^.*?\/app-api/, "") || "/";
  for (const [method, pattern, handler] of routes) {
    if (method !== request.method) continue;
    const params = match(pattern, path);
    if (!params) continue;
    const headers: Record<string, string> = {};
    request.headers.forEach((v, k) => { headers[k.toLowerCase()] = v; });
    let body: unknown = {};
    if (request.method !== "GET") {
      try { body = await request.json(); } catch { body = {}; }
    }
    const req: ShimRequest = { headers, body, params, query: Object.fromEntries(url.searchParams) };
    const res = new ShimResponse();
    try {
      await handler(req, res);
    } catch (err) {
      console.error("app-api error", path, err);
      res.status(500).json({ error: "요청을 처리하지 못했습니다." });
    }
    return new Response(res.bodyText, { status: res.statusCode, headers: { ...corsHeaders, ...res.headers } });
  }
  return new Response(JSON.stringify({ error: "Not found" }), { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } });
});

import path from "path";
import { fileURLToPath } from "url";
import cors from "cors";
import express from "express";
import { PORT } from "./config";
import { handleDeleteUser, handleGetAdminUsers } from "./routes/admin";
import {
  handleGetAdminSiteViews,
  handleGetClonedRestrictions,
  handleGetLinkSharedVocabulary,
  handleGetPrivacySettings,
  handleGetShareLinkStatus,
  handleGetSharePolicy,
  handleGetSingleVocabRestriction,
  handleGetVocabViews,
  handleRecordSiteVisit,
  handleRecordVocabView,
  handleRegisterClonedVocab,
  handleResolveShareToken,
  handleSyncShareLink,
  handleUpdatePrivacySettings,
  handleUpdateSharePolicy,
  handleUpsertShareLink,
} from "./routes/analytics";
import { handleExtractVocabulary } from "./routes/extractVocabulary";
import { handleGenerateAiQuiz } from "./routes/generateAiQuiz";
import { handleGenerateVocabularies } from "./routes/generateVocabularies";
import { handleGetWordMeaning } from "./routes/wordMeaning";
import { handleGradeSentence } from "./routes/gradeSentence";
import { handleValidateMeaning } from "./routes/validateMeaning";
import { handleGetProfileAvatar, handleUploadProfileAvatar } from "./routes/profile";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");

async function startServer() {
  const app = express();

  app.use(cors());
  app.use(express.json({ limit: "50mb" }));

  app.post("/api/get-word-meaning", handleGetWordMeaning);
  app.post("/api/validate-meaning", handleValidateMeaning);
  app.post("/api/grade-sentence", handleGradeSentence);
  app.post("/api/generate-ai-quiz", handleGenerateAiQuiz);
  app.post("/api/extract-vocabulary", handleExtractVocabulary);
  app.post("/api/generate-vocabularies", handleGenerateVocabularies);
  app.post("/api/delete-user", handleDeleteUser);
  app.get("/api/admin/users", handleGetAdminUsers);

  app.get("/api/analytics/privacy", handleGetPrivacySettings);
  app.post("/api/analytics/privacy", handleUpdatePrivacySettings);
  app.post("/api/analytics/vocab-view", handleRecordVocabView);
  app.get("/api/analytics/vocab-views/:vocabId", handleGetVocabViews);
  app.post("/api/analytics/site-visit", handleRecordSiteVisit);
  app.get("/api/analytics/admin/site-views", handleGetAdminSiteViews);

  app.get("/api/share-links/status/:vocabId", handleGetShareLinkStatus);
  app.post("/api/share-links", handleUpsertShareLink);
  app.post("/api/share-links/sync", handleSyncShareLink);
  app.get("/api/share-links/resolve/:token", handleResolveShareToken);
  app.get("/api/share-links/vocab/:vocabId", handleGetLinkSharedVocabulary);
  app.get("/api/share-policy/:vocabId", handleGetSharePolicy);
  app.post("/api/share-policy/:vocabId", handleUpdateSharePolicy);
  app.post("/api/vocabularies/register-clone", handleRegisterClonedVocab);
  app.get("/api/vocabularies/restrictions", handleGetClonedRestrictions);
  app.get("/api/vocabularies/restriction/:vocabId", handleGetSingleVocabRestriction);

  app.post("/api/profile/avatar", handleUploadProfileAvatar);
  app.get("/api/avatars/:fileName", handleGetProfileAvatar);

  app.get("/api/health", (_req, res) => res.json({ status: "ok" }));

  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(rootDir, "dist");
    app.use(
      express.static(distDir, {
        setHeaders: (res, filePath) => {
          if (
            filePath.endsWith("sw.js") ||
            filePath.endsWith("manifest.webmanifest") ||
            filePath.endsWith("index.html")
          ) {
            res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
          }
        },
      }),
    );
    app.get("/{*splat}", (_req, res) => {
      res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
      res.sendFile(path.join(distDir, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});

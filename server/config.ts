const PLACEHOLDERS = new Set([
  "MY_GEMINI_API_KEY",
  "your-cerebras-api-key",
  "your-anon-key",
  "your-project-id",
  "your-service-role-key",
  "https://your-project.supabase.co",
]);

const readEnv = (name: string, fallback = ""): string => {
  const val = (process.env[name] ?? "").trim();
  return !val || PLACEHOLDERS.has(val) ? fallback : val;
};

export const PORT = Number(process.env.PORT || 3000);
export const CEREBRAS_API_KEY = readEnv("CEREBRAS_API_KEY");
export const GEMINI_API_KEY = readEnv("GEMINI_API_KEY");
export const SUPABASE_URL = readEnv("VITE_SUPABASE_URL", "https://blrtzldmsktzrxpbogfu.supabase.co");
export const SUPABASE_SERVICE_ROLE_KEY = readEnv("SUPABASE_SERVICE_ROLE_KEY");
export const SUPABASE_ANON_KEY = readEnv(
  "VITE_SUPABASE_PUBLISHABLE_KEY",
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJscnR6bGRtc2t0enJ4cGJvZ2Z1Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzI3OTA2MzMsImV4cCI6MjA4ODM2NjYzM30.b9mNlriXMzI8j_bID0kZDSfX4nwQ9Y9orlYzVDvKQi8",
);

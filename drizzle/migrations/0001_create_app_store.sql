CREATE TABLE public.app_store (
  key text PRIMARY KEY,
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.app_store TO service_role;
ALTER TABLE public.app_store ENABLE ROW LEVEL SECURITY;
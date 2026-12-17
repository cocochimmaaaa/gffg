CREATE TABLE public.rs_store (
  key text PRIMARY KEY,
  value jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.rs_store TO service_role;
ALTER TABLE public.rs_store ENABLE ROW LEVEL SECURITY;
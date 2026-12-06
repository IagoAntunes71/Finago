-- Finago: Migração 01 - Teto por competência, opção de fluxo de caixa e subtetos por categoria

ALTER TABLE IF EXISTS public.finago_config
  ADD COLUMN IF NOT EXISTS show_cashflow_metrics boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS budget_history jsonb NOT NULL DEFAULT '{}'::jsonb;

CREATE TABLE IF NOT EXISTS public.finago_category_subbudgets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  competencia text NOT NULL CHECK (competencia ~ '^\d{4}-\d{2}$'),
  category text NOT NULL CHECK (category IN ('food', 'transport', 'market', 'bills', 'installments', 'other')),
  limit_amount numeric(14, 2) NOT NULL CHECK (limit_amount > 0),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, competencia, category)
);

CREATE INDEX IF NOT EXISTS idx_finago_category_subbudgets_user_comp
  ON public.finago_category_subbudgets (user_id, competencia);

ALTER TABLE public.finago_category_subbudgets ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'finago_category_subbudgets'
      AND policyname = 'finago_category_subbudgets_owner_all'
  ) THEN
    CREATE POLICY finago_category_subbudgets_owner_all
      ON public.finago_category_subbudgets
      FOR ALL
      USING (auth.uid() = user_id)
      WITH CHECK (auth.uid() = user_id);
  END IF;
END $$;

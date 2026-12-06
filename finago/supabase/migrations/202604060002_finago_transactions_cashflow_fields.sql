-- Finago: Migração 02 - Campos de fluxo de caixa, parcelas futuras e histórico Pluggy

ALTER TABLE IF EXISTS public.finago_transactions
  ADD COLUMN IF NOT EXISTS account_type text,
  ADD COLUMN IF NOT EXISTS is_future_forecast boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS bill_id text,
  ADD COLUMN IF NOT EXISTS bill_due_month text;

ALTER TABLE IF EXISTS public.finago_transactions
  DROP CONSTRAINT IF EXISTS finago_transactions_kind_check;

ALTER TABLE IF EXISTS public.finago_transactions
  ADD CONSTRAINT finago_transactions_kind_check
  CHECK (kind IN ('expense', 'invoice_payment', 'transfer', 'income'));

CREATE INDEX IF NOT EXISTS idx_finago_transactions_user_date
  ON public.finago_transactions (user_id, date DESC);

CREATE INDEX IF NOT EXISTS idx_finago_transactions_user_future
  ON public.finago_transactions (user_id, is_future_forecast, date);

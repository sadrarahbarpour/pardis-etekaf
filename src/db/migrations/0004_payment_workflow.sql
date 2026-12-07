-- Payment workflow for registrations (Card-to-Card receipt verification + Pay at Mosque)

ALTER TABLE registrations
  ALTER COLUMN payment_status DROP DEFAULT,
  ALTER COLUMN payment_status TYPE TEXT USING payment_status::text;

UPDATE registrations
SET payment_status = CASE
  WHEN fee_snapshot_toman = 0 OR payment_status = 'NOT_REQUIRED' THEN 'FREE'
  WHEN payment_status = 'RECEIPT_UPLOADED' THEN 'RECEIPT_SUBMITTED'
  WHEN payment_status = 'PAID' THEN 'PAID'
  ELSE 'PAY_AT_MOSQUE'
END;

ALTER TABLE registrations
  ALTER COLUMN payment_status SET DEFAULT 'PAY_AT_MOSQUE',
  ADD COLUMN IF NOT EXISTS payment_method TEXT NOT NULL DEFAULT 'AT_MOSQUE',
  ADD COLUMN IF NOT EXISTS payment_receipt_data TEXT,
  ADD COLUMN IF NOT EXISTS payment_reference TEXT,
  ADD COLUMN IF NOT EXISTS payment_verified_by UUID REFERENCES users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS payment_verified_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS payment_reject_reason TEXT;

UPDATE registrations
SET payment_method = CASE
  WHEN payment_status = 'FREE' THEN 'FREE'
  WHEN payment_status IN ('RECEIPT_SUBMITTED', 'PAID') THEN 'CARD_TO_CARD'
  ELSE 'AT_MOSQUE'
END;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'registrations_payment_method_chk'
  ) THEN
    ALTER TABLE registrations
      ADD CONSTRAINT registrations_payment_method_chk
      CHECK (payment_method IN ('CARD_TO_CARD', 'AT_MOSQUE', 'FREE'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'registrations_payment_status_chk'
  ) THEN
    ALTER TABLE registrations
      ADD CONSTRAINT registrations_payment_status_chk
      CHECK (payment_status IN ('PAY_AT_MOSQUE', 'RECEIPT_SUBMITTED', 'PAID', 'RECEIPT_REJECTED', 'FREE'));
  END IF;
END $$;

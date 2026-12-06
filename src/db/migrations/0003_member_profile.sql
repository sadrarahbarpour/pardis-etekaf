-- Member profile fields for one-time user registration before mosque signup

ALTER TABLE members
  ADD COLUMN IF NOT EXISTS first_name TEXT,
  ADD COLUMN IF NOT EXISTS last_name TEXT,
  ADD COLUMN IF NOT EXISTS national_code TEXT,
  ADD COLUMN IF NOT EXISTS birth_date_jalali TEXT,
  ADD COLUMN IF NOT EXISTS gender gender,
  ADD COLUMN IF NOT EXISTS phase_id UUID REFERENCES pardis_phases(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS parent_mobile TEXT,
  ADD COLUMN IF NOT EXISTS profile_completed BOOLEAN NOT NULL DEFAULT FALSE;

CREATE UNIQUE INDEX IF NOT EXISTS members_national_code_uidx
  ON members (national_code)
  WHERE national_code IS NOT NULL;

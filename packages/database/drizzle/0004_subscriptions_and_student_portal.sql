-- EducationOS Migration 0004: Subscription Pricing (LKR 3,000/mo Institution, LKR 500/mo Student Portal) & Student ID Login

ALTER TABLE subscriptions
  ADD COLUMN IF NOT EXISTS monthly_fee_minor BIGINT NOT NULL DEFAULT 300000 CHECK (monthly_fee_minor >= 0),
  ADD COLUMN IF NOT EXISTS billing_status TEXT NOT NULL DEFAULT 'pending_payment',
  ADD COLUMN IF NOT EXISTS last_payment_reference TEXT,
  ADD COLUMN IF NOT EXISTS last_paid_at TIMESTAMPTZ;

ALTER TABLE students
  ADD COLUMN IF NOT EXISTS student_login_code TEXT,
  ADD COLUMN IF NOT EXISTS grade_level TEXT,
  ADD COLUMN IF NOT EXISTS guardian_name TEXT,
  ADD COLUMN IF NOT EXISTS guardian_phone TEXT,
  ADD COLUMN IF NOT EXISTS portal_access_status TEXT NOT NULL DEFAULT 'inactive' CHECK (portal_access_status IN ('inactive', 'active', 'expired')),
  ADD COLUMN IF NOT EXISTS portal_monthly_fee_minor BIGINT NOT NULL DEFAULT 50000 CHECK (portal_monthly_fee_minor >= 0),
  ADD COLUMN IF NOT EXISTS portal_access_expires_at TIMESTAMPTZ;

-- Backfill existing students with their admission_number as their Student ID login code
UPDATE students
SET student_login_code = admission_number
WHERE student_login_code IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS students_login_code_uq ON students(student_login_code);

CREATE TABLE IF NOT EXISTS subscription_payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id UUID NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
  student_id UUID REFERENCES students(id) ON DELETE SET NULL,
  payment_category TEXT NOT NULL CHECK (payment_category IN ('institution_monthly', 'student_portal_monthly')),
  amount_minor BIGINT NOT NULL CHECK (amount_minor > 0),
  currency TEXT NOT NULL DEFAULT 'LKR',
  method TEXT NOT NULL DEFAULT 'bank_transfer',
  reference_number TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'verified' CHECK (status IN ('pending_verification', 'verified', 'rejected')),
  submitted_by_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  verified_by_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  period_start TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  period_end TIMESTAMPTZ NOT NULL,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS subscription_payments_inst_idx ON subscription_payments(institution_id);

-- Enforce tenant RLS on subscription_payments
ALTER TABLE subscription_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE subscription_payments FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation_policy ON subscription_payments;
CREATE POLICY tenant_isolation_policy ON subscription_payments
  USING (institution_id = app_current_institution_uuid() OR app_is_platform_admin())
  WITH CHECK (institution_id = app_current_institution_uuid() OR app_is_platform_admin());

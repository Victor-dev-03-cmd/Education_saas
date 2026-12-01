-- EducationOS Migration 0002: PostgreSQL Row-Level Security (RLS) & Immutability Guards

CREATE OR REPLACE FUNCTION app_current_institution_uuid() RETURNS UUID AS $$
DECLARE
  v TEXT;
BEGIN
  v := current_setting('app.current_institution_id', true);
  IF v IS NULL OR v = '' THEN
    RETURN NULL;
  END IF;
  RETURN v::uuid;
EXCEPTION WHEN invalid_text_representation THEN
  RETURN NULL;
END;
$$ LANGUAGE plpgsql STABLE;

CREATE OR REPLACE FUNCTION app_is_platform_admin() RETURNS BOOLEAN AS $$
BEGIN
  RETURN COALESCE(current_setting('app.is_platform_admin', true), 'false') = 'true';
END;
$$ LANGUAGE plpgsql STABLE;

DO $$
DECLARE
  tbl TEXT;
  tenant_tables TEXT[] := ARRAY[
    'branches',
    'subscriptions',
    'academic_years',
    'subjects',
    'teachers',
    'classes',
    'students',
    'guardians',
    'student_guardians',
    'admissions',
    'enrollments',
    'attendance_sessions',
    'attendance_records',
    'journey_sessions',
    'journey_events',
    'fee_structures',
    'invoices',
    'invoice_items',
    'payments',
    'payment_allocations',
    'refunds',
    'accounts',
    'journal_entries',
    'journal_lines',
    'conversations',
    'messages',
    'notifications',
    'notification_deliveries'
  ];
BEGIN
  FOREACH tbl IN ARRAY tenant_tables LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY;', tbl);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY;', tbl);
    EXECUTE format('DROP POLICY IF EXISTS tenant_isolation_policy ON %I;', tbl);
    EXECUTE format(
      'CREATE POLICY tenant_isolation_policy ON %I
         USING (institution_id = app_current_institution_uuid() OR app_is_platform_admin())
         WITH CHECK (institution_id = app_current_institution_uuid() OR app_is_platform_admin());',
      tbl
    );
  END LOOP;
END $$;

-- STRICT SAFEGUARDING RLS FOR STUDENT LOCATION DATA:
-- Platform Super Admins do NOT receive automatic bypass on location_requests or location_samples.
ALTER TABLE location_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE location_requests FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS location_requests_safeguarding_policy ON location_requests;
CREATE POLICY location_requests_safeguarding_policy ON location_requests
  USING (institution_id = app_current_institution_uuid() AND NOT app_is_platform_admin())
  WITH CHECK (institution_id = app_current_institution_uuid() AND NOT app_is_platform_admin());

ALTER TABLE location_samples ENABLE ROW LEVEL SECURITY;
ALTER TABLE location_samples FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS location_samples_safeguarding_policy ON location_samples;
CREATE POLICY location_samples_safeguarding_policy ON location_samples
  USING (institution_id = app_current_institution_uuid() AND NOT app_is_platform_admin())
  WITH CHECK (institution_id = app_current_institution_uuid() AND NOT app_is_platform_admin());

-- Immutability guards: prevent deleting posted journal entries or mutating audit/location logs
CREATE OR REPLACE FUNCTION prevent_posted_journal_delete() RETURNS TRIGGER AS $$
BEGIN
  IF OLD.status = 'posted' THEN
    RAISE EXCEPTION 'Posted journal entries cannot be deleted; create a reversal entry instead.';
  END IF;
  RETURN OLD;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_prevent_posted_journal_delete ON journal_entries;
CREATE TRIGGER trg_prevent_posted_journal_delete
  BEFORE DELETE ON journal_entries
  FOR EACH ROW
  EXECUTE FUNCTION prevent_posted_journal_delete();

CREATE OR REPLACE FUNCTION prevent_audit_log_mutation() RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'Audit and location access logs are append-only and cannot be modified or deleted.';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_prevent_audit_log_mutation ON audit_logs;
CREATE TRIGGER trg_prevent_audit_log_mutation
  BEFORE UPDATE OR DELETE ON audit_logs
  FOR EACH ROW
  EXECUTE FUNCTION prevent_audit_log_mutation();

DROP TRIGGER IF EXISTS trg_prevent_location_access_log_mutation ON location_access_logs;
CREATE TRIGGER trg_prevent_location_access_log_mutation
  BEFORE UPDATE OR DELETE ON location_access_logs
  FOR EACH ROW
  EXECUTE FUNCTION prevent_audit_log_mutation();

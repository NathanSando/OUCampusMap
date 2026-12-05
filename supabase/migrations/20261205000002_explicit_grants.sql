-- 0006 — Explicit table privileges.
--
-- Earlier migrations relied on Supabase's default privileges, which used to grant every new
-- public table to anon, authenticated and service_role automatically. Newer hosted projects
-- no longer do that, so reads failed with 403 (permission denied) even though RLS allowed
-- them. These grants are what the RLS policies in 0002 assume; RLS still decides which rows
-- each role sees. Writes to reports and report_votes stay with the API / service role (0005).

grant usage on schema public to anon, authenticated, service_role;

-- Server side (Node API and AI service): full access. service_role bypasses RLS.
grant all on all tables in schema public to service_role;

-- Reference data and read views: public read.
grant select on
  buildings, accessibility_features, dining_locations, printers, study_spaces,
  v_buildings, v_accessibility_features, v_dining_locations, v_printers, v_active_reports,
  reports, profiles
  to anon, authenticated;

-- Signed-in users: their own votes (read), profile (update) and class schedule (all),
-- each limited to their own rows by the RLS policies in 0002.
grant select on report_votes to authenticated;
grant update on profiles to authenticated;
grant select, insert, update, delete on schedule_entries to authenticated;

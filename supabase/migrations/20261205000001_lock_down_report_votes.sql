-- 0005 — report_votes and reports are written only by the Node API / cast_report_vote()
-- (service role). CWE-862 (Missing Authorization) hardening.
--
-- The old "Insert own votes" policy let any signed-in user insert votes directly with
-- supabase-js, bypassing the API's rate limit and the active/unexpired report check.
drop policy if exists "Insert own votes" on report_votes;

-- Default deny at the privilege level too, in case a policy is ever added by mistake.
-- service_role and the SECURITY DEFINER function cast_report_vote() are unaffected.
revoke insert, update, delete on report_votes from anon, authenticated;
revoke insert, update, delete on reports      from anon, authenticated;

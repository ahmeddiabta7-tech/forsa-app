-- ============================================================
-- Forsa AI mentor: nightly self-training. Run ONCE in the Supabase SQL editor, after v1_26.sql and after the
-- "advisor" Edge Function is updated. Every night at 03:00 (Cairo, winter time) the database asks the advisor to study the
-- new results and experiences and save what it learned. The secret code stays inside the database (app_secrets).
-- The long key below is Forsa's PUBLIC app key (the same one inside the app). Safe to run more than once.
-- ============================================================
create extension if not exists pg_cron;
create extension if not exists pg_net;

select cron.unschedule(jobid) from cron.job where jobname = 'forsa-mentor-training';
select cron.schedule('forsa-mentor-training', '0 1 * * *', $job$
  select net.http_post(
    url := 'https://zkmbifplbpvwlvzbpnqc.supabase.co/functions/v1/advisor',
    headers := jsonb_build_object('Content-Type', 'application/json', 'apikey', 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InprbWJpZnBsYnB2d2x2emJwbnFjIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTE2NzIyNjgsImV4cCI6MjEwNzI0ODI2OH0.9GeYb9aRI7CqRJ4E6PAw-AcIBhg-Mkn2TGoMqfzGU38', 'Authorization', 'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InprbWJpZnBsYnB2d2x2emJwbnFjIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTE2NzIyNjgsImV4cCI6MjEwNzI0ODI2OH0.9GeYb9aRI7CqRJ4E6PAw-AcIBhg-Mkn2TGoMqfzGU38',
                                  'x-cron-secret', (select value from public.app_secrets where key = 'cron')),
    body := '{"action":"train"}'::jsonb,
    timeout_milliseconds := 120000);
$job$);

-- Check: the job exists (read-only).
select jobname, schedule, active from cron.job where jobname = 'forsa-mentor-training';

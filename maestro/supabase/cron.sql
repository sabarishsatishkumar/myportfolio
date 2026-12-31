-- Maestro: schedule the progress email. Run once in the Supabase SQL editor,
-- after deploying the progress-digest function and setting its secrets.
-- Replace YOUR_CRON_SECRET first.

create extension if not exists pg_cron;
create extension if not exists pg_net;

-- Runs every day at 09:00 UTC. The function itself only emails players whose
-- last update is at least two days old, so each player hears from Maestro every two days.
select cron.schedule(
  'maestro-progress-digest',
  '0 9 * * *',
  $$
  select net.http_post(
    url := 'https://qyeecaeyhutqdzkpohqh.supabase.co/functions/v1/progress-digest',
    headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer YOUR_CRON_SECRET'),
    body := '{}'::jsonb
  );
  $$
);

-- To stop it later:  select cron.unschedule('maestro-progress-digest');

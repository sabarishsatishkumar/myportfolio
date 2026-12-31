# Maestro

A chess training website: rating roadmap, coached games against a built-in engine, replays with the better line, one-move mini-games, a board lens for real boards, and player accounts.

Copyright (c) 2026 Sabarish Satish Kumar. All rights reserved.

## What is in this folder

| Path | Purpose |
|---|---|
| `index.html` | The whole website |
| `config.js` | The two account-service settings |
| `supabase/schema.sql` | Database table, security rules, sign-up trigger |
| `supabase/functions/progress-digest/index.ts` | The progress email, sent every two days |
| `supabase/cron.sql` | The schedule for that email |

## Two ways it can run

1. **Without setup.** Leave `config.js` empty. The site works, with accounts encrypted in each visitor's own browser. No reset email, no progress email.
2. **With the account service (recommended for launch).** Fill in `config.js` after the steps below. Players get sign up, sign in from any device, email confirmation, password reset by email, and a progress email every two days.

## Launch on GitHub Pages

1. This folder lives in the `myportfolio` repository, which GitHub Pages already serves.
2. Nothing else to switch on: every push to `main` updates the site.
3. The site address is `https://sabarishsatishkumar.github.io/myportfolio/maestro/`.

## Turn on accounts, reset email and progress email

### A. Supabase (login, database, reset email)

1. Create a project at supabase.com.
2. SQL Editor: paste and run `supabase/schema.sql`.
3. Authentication, URL Configuration: set **Site URL** to your GitHub Pages address, and add the same address under **Redirect URLs**. The reset link and the confirmation link will not return to your site without this.
4. Project Settings, API: copy the **Project URL** and the **publishable (anon) key** into `config.js`, then commit.
5. For real use, set up custom SMTP under Authentication, Emails. Supabase's built-in sender is meant for testing and is rate limited.

### B. Resend (sends the progress email)

1. Create an account at resend.com and verify a domain you own. A verified domain is needed to email your players.
2. Create an API key.

### C. The progress email

1. Install the Supabase CLI, then from this folder:

   ```
   supabase link --project-ref YOUR_PROJECT_REF
   supabase secrets set RESEND_API_KEY=... DIGEST_FROM="Maestro <updates@yourdomain.com>" SITE_URL=https://sabarishsatishkumar.github.io/myportfolio/maestro/ CRON_SECRET=a-long-random-string
   supabase functions deploy progress-digest --no-verify-jwt
   ```

2. Open `supabase/cron.sql`, replace `YOUR_PROJECT_REF` and `YOUR_CRON_SECRET` (the same random string), and run it in the SQL Editor.

The job runs daily. The function emails only players whose last update is at least two days old and who have progress updates switched on. Players switch them off under Profile, Edit profile.

## Security notes

- `config.js` holds only the publishable key. Row level security in `schema.sql` limits every player to their own row.
- Never commit the `service_role` key, the Resend key or the cron secret. They live only in Supabase secrets.
- Passwords are handled by Supabase Auth. The site never stores them.

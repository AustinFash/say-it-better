# Host it yourself

The hosted version runs on Cloudflare (the site and a small backend), Supabase (sign-in and saved data) and the Claude API (grading). It is invite-only.

Never commit or paste two values anywhere except where these steps say: the **Claude API key** and the **Google client secret**. The Supabase address and publishable key are meant to be public.

## 1. Supabase

1. Create a project at [supabase.com](https://supabase.com/dashboard).
2. Open **SQL Editor**, paste in all of [`supabase/schema.sql`](../supabase/schema.sql) and run it once.
3. Invite yourself. Use the Google address you will sign in with, in lowercase:

   ```sql
   insert into private.invites values ('you@example.com');
   ```

4. Click **Connect** and copy the project URL and the publishable key into `SUPABASE_URL` and `SUPABASE_KEY` in [`wrangler.json`](../wrangler.json). The key starts with `sb_publishable_`.

## 2. Google sign-in

1. In Supabase, open **Authentication → Providers → Google** and copy the callback URL it shows.
2. In the [Google Auth Platform](https://console.cloud.google.com/auth/overview), create a project and fill in the app name and contact email.
3. Under **Audience**, choose External. While the app is in testing, add each person as a test user.
4. Under **Data Access**, add the `openid` scope.
5. Under **Clients**, create a **Web application** client. Add the callback URL as an authorized redirect URI.
6. Paste the client ID and client secret into the Google page in Supabase, turn it on and save.

## 3. Claude

In the [Claude Console](https://platform.claude.com), add credits, set a monthly spend limit, and create an API key for this app only.

## 4. Put it online

```bash
npx wrangler login
```

This asks for the Claude API key and stores it as a secret on Cloudflare. If it offers to create the Worker, say yes.

```bash
npx wrangler secret put ANTHROPIC_API_KEY
```

```bash
npm run hosted:deploy
```

It prints your address, such as `https://say-it-better.<you>.workers.dev`. Add that address in two places:

- Supabase, **Authentication → URL Configuration**: as the Site URL and in the Redirect URLs
- Google, **Clients**: as an authorized JavaScript origin

Then open it and sign in.

## Running it

Run these in Supabase's SQL Editor.

```sql
-- Invite someone, or take an invite back
insert into private.invites values ('friend@example.com');
delete from private.invites where email = 'friend@example.com';

-- Requests to Claude a day. One round uses two or three
update private.limits set per_person = 60, everyone = 300;

-- Who used what this week
select * from private.usage order by day desc;
```

To change the model, edit `CLAUDE_MODEL` in `wrangler.json` and deploy again.

## Trying it on your computer

Put `ANTHROPIC_API_KEY=...` in a file named `.dev.vars`, which git ignores. Add `http://localhost:8787` to the Redirect URLs in Supabase, then:

```bash
npm run hosted:dev
```

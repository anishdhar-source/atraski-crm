# Atraski CRM

Contacts, deals and follow-ups for every Atraski Group business. It's a plain web page hosted on GitHub Pages. Data and logins live in Supabase: the same project as At Buzz HQ, so everyone signs in with their At Buzz HQ email and password.

## How it's put together

| Part | Where |
| --- | --- |
| The page | `index.html`, `style.css`, `app.js` (this repository, served by GitHub Pages) |
| Supabase connection | `config.js`: project address and publishable key. The key is public by design; row-level security decides what each person sees |
| Supabase library | `vendor/supabase.js` (supabase-js 2.120.0, kept here so the page doesn't depend on another site) |
| Data | Supabase tables `crm_deals` (one row per contact), `crm_config` (businesses, extra owners), `crm_access` (extra people allowed in), `crm_ad_leads` (leads synced from the Meta ads; the Ad data page reads them through `crm_ad_view()`) |
| Apollo enrichment | Supabase Edge Function `crm-apollo`, using the secret `APOLLO_API_KEY` |

## Who can open it

Only the CEO (admin) and the people an admin adds under **Businesses & team → Who can use the CRM**. Client logins never get in. There are three levels: **Admin**, **Member** (sees every contact) and **Ad data only** (just the Ad data page; the database refuses them contacts, deals and settings). Every contact edit records who made it.

## Put it online with GitHub Pages

1. Create a repository on GitHub called `atraski-crm`. Public or private both work, but GitHub Pages on a private repository needs a paid GitHub plan.
2. Upload these files: either drag the whole folder into **Add file → Upload files**, or push with git.
3. In the repository, go to **Settings → Pages**, set **Source** to *Deploy from a branch*, choose `main` and `/ (root)`, then **Save**. After a minute the page is at `https://YOUR-ACCOUNT.github.io/atraski-crm/`.
4. In Supabase, go to **Authentication → URL Configuration → Redirect URLs**, and add that address so "Forgot password?" links come back to the CRM.

## Turn on Apollo enrichment

In Supabase, go to **Edge Functions → Secrets → Add new secret**. Name it `APOLLO_API_KEY` and paste your Apollo API key as the value (Apollo → Settings → Integrations → API). Each successful match uses one Apollo credit.

## Backups

**Backup & export** downloads a CSV for Excel or Google Sheets, or a full `.json` backup that admins can restore later. Backups from the Claude version of the CRM restore here too.

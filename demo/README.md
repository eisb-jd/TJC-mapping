# TJC live demo (temporary admin trial)

Two Cloudflare Workers share one D1 database (`tjc-demo`) and one KV namespace (`tjc-demo-media`, for uploaded photos and event artwork).

| Folder | Worker | What it is |
|---|---|---|
| `demo/public` | `tjc-demo` | Public website: atlas + website mockup. English only, no PDF download. Church data is read live from the database. |
| `demo/admin` | `tjc-demo-admin` | Admin area for invited church admins: add/edit/remove branches, photos, KodLokasi, service times, contacts, social links; approve calendar event requests. Protected by Cloudflare Access (email one-time code). |

The database seeds itself from `demo/site/data/seed.json` (a copy of the atlas data with the church's December 2026 corrections) the first time the public site is opened.

Secret on `tjc-demo-admin`: `KL_API_KEY` (KodLokasi API key). Never commit it.

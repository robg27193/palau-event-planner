# Palau Event Planner

Plan funerals, first-birth ceremonies, ocheraol and other Palauan gatherings: a cost calculator,
a contribution ledger grouped by family, and a history of what each family gave at past events.
Built with Next.js; accounts and data are stored in Supabase; hosted on Vercel.

## Setup

1. Create a **new** project at [supabase.com](https://supabase.com) (separate from the bill splitter).
2. **Create the tables:** in the Supabase dashboard, open **SQL Editor**, paste the whole of
   `supabase/migrations/20261212000000_create_event_planner.sql`, and run it.
3. **Turn off email confirmation:** **Authentication → Sign In / Providers → Email**, switch off
   **Confirm email**, and save.
4. **Add your keys:** copy `.env.example` to `.env.local` and fill in the project URL and
   publishable key from **Project Settings → API Keys**. Never use the secret key here.
5. Install and run:

   ```bash
   npm install
   npm run dev
   ```

   Then open http://localhost:3001.

## Deploy to Vercel

1. In Vercel, **Add New → Project** and import the `claude_MIS325` repository.
2. Under **Environment Variables**, add `NEXT_PUBLIC_SUPABASE_URL` and
   `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` with the same values as `.env.local`.
3. The import screen only lists folders from the repo's default branch, so the first
   deploy may fail. Then fix the project settings:
   - **Settings → Build and Deployment → Root Directory:** type `event-planner`.
   - **Settings → Environments → Production → Branch:** `event-planner`.
4. Push any commit to the `event-planner` branch; Vercel builds it as the production site.
5. In Supabase go to **Authentication → URL Configuration** and set the **Site URL** to
   your Vercel address.

## Pages

- `/`: your events, with how much has been received and what is still needed.
- `/events/new`: pick an event type; the budget starts with typical costs (sample prices).
- `/events/[id]`: the cost calculator. Edit items, guests, days and the buffer %.
- `/events/[id]/contributions`: record money or goods from people, grouped by family.
- `/events/[id]/summary`: totals, who to pay back, customary payments, and a printable record.
- `/vendors`: sample directory plus your own vendors; "Add to event" puts the price in the budget.
- `/history`: search a person or group to see what they gave at past events.

## How the math works (`lib/calc.ts`)

- Item cost = quantity × price × (guests, days, guests × days, or 1, depending on the unit)
- Total = sum of items + buffer %
- Still needed = total − money **received** (pledges and goods don't count until received / at all)

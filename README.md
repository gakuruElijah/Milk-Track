# MilkTrack

A responsive Progressive Web App (PWA) for running a daily milk retail shop in Kigali, Rwanda. MilkTrack helps a shop owner track daily farm milk purchases, fixed daily client deliveries, monthly client billing in **RWF**, supplier payouts, daily leftover milk, monthly profit, and payment reminders via **WhatsApp** and **SMS**.

---

## Features

- **Home Dashboard (`/`)**: Kigali-time greeting and shop info, active client demand, today's delivery progress, litres bought vs. delivered vs. leftover, unpaid balance for the last completed month, and total owed to suppliers.
- **Today's Deliveries (`/deliveries`)**: Auto-generates daily rows via `generate_daily_deliveries()`, supports `+/-` litres adjustments, optimistic `Delivered` / `Missed` / `Pending` status toggles, status filter chips, and area grouping on smaller screens.
- **Clients & Areas (`/clients`, `/clients/:id`, `/clients/new`, `/clients/:id/edit`)**: Search and filter by status or area, view latest-month payment status badges, inspect monthly delivery calendars and payment history, normalize Rwandan mobile numbers (`+2507XXXXXXXX`), add new areas inline, and confirm before stopping a client.
- **Suppliers & Purchases (`/suppliers`, `/suppliers/:id`, `/suppliers/purchase/new`)**: View balances owed from `v_supplier_balances`, add new farm suppliers, record daily milk purchases with live `litres × price` calculation, and record supplier cash/mobile-money payouts.
- **Payments & Reminders (`/payments`)**: Month-by-month billing from `v_client_monthly_bills` with `All / Pending / Partial / Paid` tabs, payment recording, reminder history (`reminders_log`), one-by-one WhatsApp reminder queue, and bulk/single SMS reminders.
- **Reports & CSV Export (`/reports`)**: Monthly net profit, sales, supplier cost, and leftover milk from `v_monthly_profit`, 7-day bought vs. delivered bar chart from `v_daily_milk_balance`, and monthly CSV export.
- **Settings & Auth (`/settings`, `/login`)**: Single-owner Supabase Auth login (no public sign-up), shop profile, reminder template (`{name}`, `{month}`, `{amount}`, `{litres}`), and price-per-litre configuration.
- **Installable PWA**: Configured with `vite-plugin-pwa`, web manifest, and app icons for home-screen installation on mobile and desktop.

---

## Tech Stack

- **Frontend**: React 18, TypeScript (strict mode), Vite, React Router, TanStack Query
- **Styling**: Tailwind CSS (`@tailwindcss/forms`, `@tailwindcss/container-queries`), Archivo / Lato / Source Code Pro fonts, Material Symbols Outlined icons
- **Backend & Auth**: Supabase (PostgreSQL, Row Level Security, Views, RPC functions, Auth, Deno Edge Functions)
- **SMS Provider**: Africa's Talking (via Supabase Edge Function `send-sms`)
- **PWA**: `vite-plugin-pwa`

---

## Project Structure

```text
├── design/                       # Source Stitch HTML mockups
├── public/                       # PWA icons and Netlify SPA _redirects
├── src/
│   ├── components/               # Responsive shell, modals, forms, badges, toast
│   ├── contexts/                 # Supabase Auth context
│   ├── hooks/                    # TanStack Query hooks for clients, deliveries, suppliers, payments, settings
│   ├── lib/                      # Supabase client, Kigali dates, RWF & phone formatters, error helpers
│   ├── pages/                    # Route pages
│   └── types/                    # Strict TypeScript database types
├── supabase/
│   ├── 01_schema.sql             # Tables, views, triggers, RPCs, RLS policies
│   ├── 02_sample_data.sql        # Optional sample dataset for testing
│   ├── migrations/               # Authenticated role GRANT migration
│   └── functions/send-sms/       # JWT-verified SMS Edge Function (Africa's Talking)
├── .env.example                  # Required frontend environment variables
└── vercel.json                   # Vercel SPA rewrite configuration
```

---

## Design & Data Rules

- **Timezone**: All "today" and monthly calculations use `Africa/Kigali`.
- **Database-Driven Totals**: Client bills (`v_client_monthly_bills`), supplier balances (`v_supplier_balances`), daily milk balances (`v_daily_milk_balance`), and monthly profit (`v_monthly_profit`) are computed in PostgreSQL views—not stored or duplicated in React.
- **Price Snapshots**: Each delivery row stores its own `price_per_litre` at creation time, so updating the price in Settings affects only future deliveries.
- **Responsive Breakpoints**: Desktop (`1024px+`) sidebar + tables, tablet (`640px–1023px`) collapsed icon rail, and phone (`<640px`) 5-tab bottom navigation + card views.

---

## Getting Started

### 1. Prerequisites

- Node.js 20+ and npm
- A Supabase project
- *(Optional, for SMS reminders)* An Africa's Talking account and the Supabase CLI

### 2. Clone & Install

```bash
git clone https://github.com/gakuruElijah/Milk-Track.git
cd Milk-Track
npm install
```

### 3. Configure Environment Variables

Copy `.env.example` to `.env.local` and fill in your Supabase project values (never commit `.env.local`):

```env
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-or-publishable-key
```

### 4. Set Up the Database (Supabase SQL Editor)

Run these files in order inside **Supabase Dashboard → SQL Editor**:

1. `supabase/01_schema.sql` — tables, views, triggers, RPC functions, and RLS policies
2. `supabase/migrations/001_grant_authenticated_privileges.sql` — `GRANT` privileges for the `authenticated` role on tables, sequences, and views
3. *(Optional, for testing)* `supabase/02_sample_data.sql` — sample shop settings, areas, 42 clients, 3 suppliers, deliveries, purchases, and payments

### 5. Create the Owner User

MilkTrack has no public sign-up screen; only the shop owner signs in.

1. Open **Supabase Dashboard → Authentication → Users → Add user → Create new user**.
2. Enter the owner's email and password and confirm the user.
3. *(Recommended)* Under **Authentication → Providers / Sign In**, disable public signups so new accounts cannot self-register.

### 6. Run Locally

```bash
npm run dev
```

Other scripts:

- `npm run lint` — TypeScript strict check (`tsc --noEmit`)
- `npm run build` — Production build (`tsc -b && vite build`)
- `npm run preview` — Preview the production build locally

---

## Deploy the SMS Edge Function (`send-sms`)

The Edge Function in `supabase/functions/send-sms/` verifies the caller's JWT, builds messages server-side via `build_reminder_message`, sends SMS through Africa's Talking (`provider.ts`), and logs deliveries in `reminders_log`.

1. Link your Supabase project:
   ```bash
   npx supabase login
   npx supabase link --project-ref your-project-ref
   ```
2. Set the Africa's Talking secrets:
   ```bash
   npx supabase secrets set AT_USERNAME=your_username AT_API_KEY=your_api_key AT_SENDER_ID=your_sender_id
   ```
   *(Omit `AT_SENDER_ID` if you do not have a registered sender ID yet.)*
3. Deploy the function:
   ```bash
   npx supabase functions deploy send-sms
   ```

---

## Deploy to Vercel or Netlify

Client-side routing rewrites are already configured via `vercel.json` and `public/_redirects`.

- **Vercel**:
  1. Import the repository from GitHub (`Application Preset: Vite`, `Build Command: npm run build`, `Output Directory: dist`).
  2. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` under **Environment Variables**.
  3. Deploy.
- **Netlify**:
  1. Connect the repository (`Build command: npm run build`, `Publish directory: dist`).
  2. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` under **Environment Variables**.
  3. Deploy.

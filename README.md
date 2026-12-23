# MilkTrack

Responsive web app for managing a daily milk retail shop in Kigali, Rwanda: farm purchases, daily client deliveries, monthly billing, supplier payouts, and WhatsApp/SMS payment reminders in RWF.

## 1. Prerequisites

- Node.js 20+ and npm
- A Supabase project
- (Optional, for SMS reminders) An Africa's Talking account and the Supabase CLI

## 2. Install dependencies

```powershell
npm install
```

## 3. Configure environment variables

Copy `.env.example` to `.env.local` and fill in your Supabase project values (never commit `.env.local`):

```env
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-or-publishable-key
```

## 4. Database setup (Supabase SQL Editor)

Run these files in order inside **Supabase Dashboard → SQL Editor**:

1. `supabase/01_schema.sql` — tables, views, triggers, RPC functions, and RLS policies
2. `supabase/migrations/001_grant_authenticated_privileges.sql` — table, sequence, and view `GRANT` privileges for the `authenticated` role
3. *(Optional, for testing)* `supabase/02_sample_data.sql` — sample shop settings, areas, 42 clients, 3 suppliers, deliveries, purchases, and payments

## 5. Create the owner user

MilkTrack has no public sign-up screen; only the shop owner signs in.

1. Open **Supabase Dashboard → Authentication → Users → Add user → Create new user**.
2. Enter the owner's email and password and confirm the user.
3. *(Recommended)* Under **Authentication → Providers / Sign In**, disable public signups so new accounts cannot self-register.

## 6. Run locally

```powershell
npm run dev
```

Other useful scripts:

- `npm run lint` — TypeScript strict check (`tsc --noEmit`)
- `npm run build` — production build (`tsc -b && vite build`)
- `npm run preview` — preview the production build locally

## 7. Deploy the SMS Edge Function (`send-sms`)

The SMS function lives in `supabase/functions/send-sms/` and sends messages through Africa's Talking (`provider.ts`).

1. Link your project with the Supabase CLI:
   ```powershell
   npx supabase login
   npx supabase link --project-ref your-project-ref
   ```
2. Set the Africa's Talking secrets in Supabase:
   ```powershell
   npx supabase secrets set AT_USERNAME=your_username AT_API_KEY=your_api_key AT_SENDER_ID=your_sender_id
   ```
   *(Omit or leave `AT_SENDER_ID` empty if you have not registered a sender ID yet.)*
3. Deploy the function:
   ```powershell
   npx supabase functions deploy send-sms
   ```

## 8. Deploy the site (Vercel or Netlify)

Both platforms work out of the box (`vercel.json` and `public/_redirects` handle client-side routing rewrites).

- **Vercel**:
  1. Import the repository in Vercel.
  2. Framework preset: **Vite**, build command: `npm run build`, output directory: `dist`.
  3. Add environment variables `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
  4. Deploy.
- **Netlify**:
  1. Connect the repository in Netlify.
  2. Build command: `npm run build`, publish directory: `dist`.
  3. Add environment variables `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
  4. Deploy.

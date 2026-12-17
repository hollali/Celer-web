# Celer

**Fast. Safe. Ghanaian.**

Celer is a ride-hailing web application built for Ghana, offering a full ride-booking experience with real-time maps, driver selection, and integrated payments.

## Tech Stack

- **Framework:** Next.js 15 (App Router)
- **Language:** TypeScript
- **UI:** React 19 + Tailwind CSS
- **Auth:** Clerk
- **Maps:** Leaflet + OpenStreetMap tiles (free, no API key), Photon for address search, OSRM for routing and ETAs
- **Database:** Neon (serverless PostgreSQL)
- **Payments:** Paystack
- **State:** Zustand
- **Icons:** Lucide React

## Features

- Onboarding carousel & authentication (email/password + Google OAuth)
- Interactive OpenStreetMap map with nearby drivers, address autocomplete, and route line
- Driver selection with per-driver fare estimate, rating, and ETA
- Ride tiers (Economy / Comfort / XL) with sorting by nearest, cheapest, or top rated
- Ride booking, lifecycle tracking (requested → accepted → in progress → completed / cancelled), history, and filtering
- Ride detail page with status timeline, cancel, pay, chat, driver rating, and downloadable receipt
- Saved places and recent destinations for one-tap booking
- Promo codes applied automatically at checkout
- In-ride chat with your driver, live polling, and unread indicators
- Paystack payment integration with server-side amount verification and a payment callback page
- User profile with real ride stats, avatar upload, payment methods/receipts, and notification preferences
- Trusted contacts, emergency calling, and ride sharing
- Offline banner, installable PWA manifest, safe-area support, and reduced-motion handling
- Toast feedback, accessible combobox search, loading skeletons, and error boundaries
- Responsive design with sidebar (desktop), bottom tab navigation (mobile), and full-screen map with auto-hiding search
- Dark mode with persistent theme toggle (Light / Dark / System) in Appearance settings

## Getting Started

### Prerequisites

- Node.js 18+
- A Neon PostgreSQL database
- API keys for Clerk, Google Maps, and Paystack

### Environment Variables

Create a `.env.local` file with the following:

```env
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=
CLERK_SECRET_KEY=
NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY=
PAYSTACK_SECRET_KEY=
DATABASE_URL=
```

No map API key is needed: the app uses OpenStreetMap tiles, Photon, and the
OSRM demo server.

### Installation

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Project Structure

```
app/
  (auth)/        Onboarding, sign-in, sign-up
  (root)/        Authenticated pages (home, rides, chat, profile, etc.)
  api/           Route handlers (driver, ride, user, paystack)
components/      Reusable UI components (map, driver card, button, etc.)
lib/             Utilities and API helpers
store/           Zustand state stores (location, driver, theme)
types/           TypeScript interfaces
db/migrations/   SQL migrations for lifecycle status, ratings, and chat
public/          Static assets
```

## Database

The app uses Neon serverless PostgreSQL. The core tables are:

- **users** — profiles synced with Clerk (phone, preferences, loyalty tier)
- **drivers** — driver/vehicle info, availability, live coordinates, rating
- **rides** — ride records with origin/destination, fare, payment and ride status
- **conversations / messages** — in-ride chat
- **ratings**, **saved_places**, **notifications**, **payment_methods**, **promotions**, **safety_contacts**, **safety_settings**, **paystack_transactions** — supporting features

This schema is already provisioned in the Neon project. `db/migrations/001_features.sql`
is an idempotent compatibility file that documents and safely re-applies the
columns the app depends on; running it against an existing database is a no-op.

> `rides.user_id` stores the user identifier as text. Existing rows use the
> numeric `users.id`, newer rows use the Clerk id, so API queries match either.

## Troubleshooting

- **Database requests time out** (`ETIMEDOUT`): Node may try IPv6 first on some
  networks. Prefer IPv4:
  ```bash
  NODE_OPTIONS=--dns-result-order=ipv4first npm run dev
  ```
- **Deployed site returns 500 for rides/drivers/messages**: `.env.local` is not
  deployed. Set `DATABASE_URL`, the Clerk keys, and the Paystack keys in your
  host's environment variables (Netlify → Site configuration → Environment
  variables), then redeploy. Check what the deployment sees at `/api/health`.
- **Map or address search is slow/empty**: the free Photon, OSRM, and
  OpenStreetMap tile services are public demo servers with rate limits. For
  production traffic, self-host them or swap in a hosted provider.
- **Ride lists are empty**: `/api/ride` requires `user_email`, and that email
  must exist in the `users` table.
- **Chat says unavailable**: the `conversations` and `messages` tables must
  exist (they are part of the provisioned schema).

# Nexesis — Frontend

Browser-based interface for Nexesis, built with Next.js 16, React 19, TypeScript, and Tailwind CSS.

## Tech stack

| Area                   | Technology                 |
| ---------------------- | -------------------------- |
| Framework              | Next.js 16.4, React 19     |
| Language               | TypeScript 5               |
| Styling                | Tailwind CSS 3             |
| State management       | Zustand 5                  |
| Server state / caching | TanStack Query 5           |
| Markdown rendering     | react-markdown, remark-gfm |

## Project structure

```text
frontend/
├── public/               # Static assets (logo, app preview)
├── src/
│   ├── app/
│   │   ├── (app)/        # Authenticated routes: chat, plugins, settings, team
│   │   └── (landing)/    # Public routes: landing page, login, signup
│   ├── components/       # UI components
│   ├── context/          # React context (AuthContext)
│   ├── hooks/            # Custom hooks
│   ├── lib/              # API client, config, utilities, theme
│   ├── store/            # Zustand stores (session, shell)
│   └── types/            # Shared TypeScript types
├── .env.local.example    # Environment variable template
├── next.config.mjs       # Next.js config with security headers
├── tailwind.config.ts
└── tsconfig.json
```

## Quick start (local dev)

> **Before you begin:** make sure the backend stack is running. See the backend `README.md` for `docker compose` instructions.

### Prerequisites

- Node.js 24 or later
- npm

### 1. Install dependencies

```bash
npm ci
```

### 2. Configure environment

```bash
cp .env.local.example .env.local
```

Open `.env.local` and set the three variables for your local setup:

```dotenv
# Backend API origin — no trailing slash, no /api suffix
NEXT_PUBLIC_API_URL=http://localhost:8000

# Documentation site origin
NEXT_PUBLIC_DOCS_URL=http://localhost:3001

# Public-facing frontend origin (used for Open Graph metadata)
NEXT_PUBLIC_SITE_URL=http://localhost:3000
```

> The API client in `src/lib/api.ts` appends `/api/...` to every request automatically, so set `NEXT_PUBLIC_API_URL` to the bare origin only.

### 3. Start the development server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

---

## Run with Docker

```bash
docker build \
  --build-arg NEXT_PUBLIC_API_URL=http://localhost:8000 \
  --build-arg NEXT_PUBLIC_DOCS_URL=http://localhost:3001 \
  -t nexesis-frontend .

docker run -d -p 3000:3000 --name nexesis-frontend nexesis-frontend
```

Open [http://localhost:3000](http://localhost:3000).

> `NEXT_PUBLIC_*` variables are baked in at build time. Pass the correct values as `--build-arg` for the target environment and rebuild when they change.

---

## Available scripts

| Script          | Description                  |
| --------------- | ---------------------------- |
| `npm run dev`   | Start the development server |
| `npm run build` | Production build             |
| `npm start`     | Start the production server  |
| `npm run lint`  | Run ESLint                   |

## Routes

| Route       | Description            |
| ----------- | ---------------------- |
| `/`         | Landing page           |
| `/login`    | Sign in                |
| `/signup`   | Register               |
| `/app`      | Chat workspace         |
| `/plugins`  | Integrations catalogue |
| `/settings` | User settings          |
| `/team`     | Team management        |

## Environment variables

| Variable                        | Required | Description                                                        |
| ------------------------------- | -------- | ------------------------------------------------------------------ |
| `NEXT_PUBLIC_API_URL`           | Yes      | Backend API origin (e.g. `http://localhost:8000`)                  |
| `NEXT_PUBLIC_DOCS_URL`          | No       | Documentation site origin                                          |
| `NEXT_PUBLIC_SITE_URL`          | No       | Frontend public origin for Open Graph metadata                     |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY`| No       | Cloudflare Turnstile site key (bot protection on auth forms)       |

`NEXT_PUBLIC_*` variables are embedded at build time. Rebuild the application when changing any of these values for a production deployment.

## Security headers

`next.config.mjs` applies the following headers to all routes:

- `X-Frame-Options: DENY`
- `X-Content-Type-Options: nosniff`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Permissions-Policy` — disables camera, microphone, geolocation, and payment
- `Content-Security-Policy` — restricts scripts, styles, images, and connections to the app origin and configured API origin

## Configure landing-page branding

The landing page reads its identity from a single deployment-time file: `src/lib/brand.ts`. Identity is not detected at runtime from tenant or domain.

To rebrand for a client demo or deployment:

1. Replace `public/branding/client-logo.webp` with the client's square logo asset. Keep the same filename, or update the `logo` and `favicon` paths in `brand.ts`.
2. Edit `src/lib/brand.ts` — set `name`, `descriptor`, `tagline`, and `description`. The tagline uses a newline character to split the two hero headline lines.
3. Rebuild and redeploy. The Next.js build embeds branding values, metadata, favicon, and the social-card image.

The default branding name is **Nexesis**. Update `name` in `src/lib/brand.ts` to the client's approved product name before presenting.

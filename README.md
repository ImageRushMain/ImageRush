<div align="center">
  <img src="./apps/marketing/public/favicon.ico" alt="ImageRush Logo" width="80" height="80">
  <h1 align="center">ImageRush</h1>
  <p align="center">
    <strong>Premium GPU-Accelerated Graphic Design & Motion Banner SaaS</strong>
  </p>
</div>

---

## 📖 Overview

**ImageRush** is a high-performance SaaS monorepo built for real-time WebGL graphic design, custom motion banner generation, and hardware-accelerated video exports. It bridges a complex frontend graphics engine (PixiJS) with a serverless Cloudflare Workers API backend to create a robust, multi-tenant graphic design studio platform.

## 🏗️ Architecture

ImageRush utilizes a modern Turborepo monorepo structure to share types, configurations, and UI components across multiple distinct applications.

### Applications (`/apps`)

*   🎨 **Editor (`apps/editor`)**: A Single-Page Application (SPA) built using React, Vite, and TypeScript. Uses **Zustand** for state management and **PixiJS (WebGL)** for real-time graphics rendering. Features custom GLSL shader support (Neon Glow, Glitch Disruption, Fluid Ink).
*   🌐 **Marketing (`apps/marketing`)**: Built on Next.js 14 (App Router). Features heavy 3D landing page hero backgrounds using **Three.js (React Three Fiber)** and **GSAP ScrollTrigger**. Includes a dynamic template marketplace.
*   ⚡ **API Gateway (`apps/cf-worker`)**: Serverless **Hono** router compiled for Cloudflare Workers. Manages secure endpoints (custom fonts, image uploads, Stripe billing, user profiles, credits) with JWT verification middleware.

### Shared Packages (`/packages`)

*   🗄️ **`db`**: Manages relational schemas using **Prisma ORM** alongside Supabase-specific SQL schema configurations, triggers, and RLS (Row-Level Security) policies.
*   🧩 **`ui`**: Shared component library holding core visual tokens and compiled GLSL shader profiles.
*   ⚙️ **`typescript-config` & `tailwind-config`**: Shared configuration rules to keep the entire monorepo strictly typed and styled consistently.

## ✨ Key Features

- **Real-Time Shaders**: Compile vertex and fragment shaders dynamically in the browser for wild visual effects.
- **Headless Export Subsystem**: Exports utilize a headless WebGL off-screen instance ensuring perfect visual parity. 
- **WebCodecs Hardware Encoding**: Compiles MP4 videos frame-by-frame in the browser leveraging the Chromium WebCodecs API, with a GIF compilation fallback.
- **Transactional Credit Economy**: Bulletproof credit deductions using PL/pgSQL row locks (`SELECT ... FOR UPDATE`) to prevent client-side spoofing.
- **Unified Layer Engine**: Seamless Z-index rendering across text, shapes, custom assets, and solid/image backgrounds.

## 🚀 Getting Started

### Prerequisites

Ensure you have the following installed locally:
*   [Node.js](https://nodejs.org/) (v18+)
*   [pnpm](https://pnpm.io/) (Package Manager)
*   A [Supabase](https://supabase.com/) project (for the database)

### Installation

1. **Clone the repository & install dependencies**
   ```bash
   git clone https://github.com/your-username/imagerush.git
   cd imagerush
   pnpm install
   ```

2. **Configure Environment Variables**
   You will need to set up `.env` files in multiple workspaces. Reference the `.env.example` files in:
   - `apps/editor/.env`
   - `apps/marketing/.env.local`
   - `apps/cf-worker/.dev.vars`
   - `packages/db/.env` (Requires `DATABASE_URL` and `DIRECT_URL` from your Supabase pooler)

3. **Synchronize the Database Schema**
   Navigate to the database package and push the Prisma schema to your Supabase instance:
   ```bash
   cd packages/db
   npx prisma db push
   cd ../../
   ```

4. **Start the Development Server**
   Start the Turborepo dev script from the root directory to spin up the Editor, Marketing site, and Cloudflare Worker simultaneously:
   ```bash
   npm run dev
   ```
   *(Or using pnpm: `pnpm run dev`)*

## 🛡️ License

This project is proprietary and confidential. See the `LICENSE.md` file for legal usage terms and conditions.

# CalibraShield

**CalibraShield** is a deterministic AI Policy Decision Engine built with Next.js (App Router), TypeScript, Tailwind CSS, and Zod.

## Core Architecture Principle

- **The LLM never makes the final business decision.**
- The LLM is strictly confined to structured extraction (facts, policy rules, customer claims, persuasion/injection flags).
- A deterministic TypeScript decision engine evaluates verified evidence and produces the final auditable output with `simulated_action.executed === false`.

## Project Structure

```text
src/
  app/
    api/evaluate/route.ts    # Request validation & evaluation endpoint
    layout.tsx               # App metadata and dark-slate root layout
    page.tsx                 # Minimal Phase 1 shell
    globals.css              # Tailwind CSS + dark-slate theme tokens
  components/
    workbench/               # Workbench UI components (upcoming)
    ui/                      # Shared UI primitives (upcoming)
  lib/
    schemas/                 # Strict Zod input, extraction, and output contracts
    ai/                      # LLM extraction layer (upcoming)
    engine/                  # Deterministic decision engine (upcoming)
    fixtures/                # Adversarial & baseline evaluation cases (upcoming)
    utils/ids.ts             # Authoritative evidence ID validation & filtering
tests/                       # Automated contract & engine verification tests
```

## Setup

1. Copy `.env.example` to `.env.local` and configure your API keys:
   ```bash
   cp .env.example .env.local
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Run development server:
   ```bash
   npm run dev
   ```
4. Verify types and production build:
   ```bash
   npx tsc --noEmit
   npm run build
   ```

## Deployment

Target deployment platform: **Render** (deploy only when explicitly requested).

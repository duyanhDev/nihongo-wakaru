# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Vietnamese-language app: the user types a Japanese sentence (romaji / kana / kanji) and gets a per-word breakdown (reading, meaning, part of speech, grammar note). UI strings, LLM prompt and error messages are in Vietnamese; keep that.

Two independent packages, no root `package.json`: `backend/` (NestJS + Prisma) and `web/` (Next.js). `web/` has its own git repo (`web/.git`); the root is not a git repo.

## Commands

Backend (`cd backend`, serves :3001):
- `npm run start:dev` — watch mode; `npm run build`; `npm test` (jest, `src/**/*.spec.ts`)
- Single test: `npx jest japanese-input` or `npx jest -t "<test name>"`
- `npx prisma migrate deploy` (needs DB), `npm run prisma:generate`
- Env: see below. Needs `DATABASE_URL`, `DIRECT_URL` (Supabase), `GEMINI_API_KEY`, `LLM_MODELS` (`id=Label,...`, first = default; replaces the old `LLM_MODEL`), `FRONTEND_ORIGIN`, `PORT`.

Web (`cd web`, serves :3000):
- `npm run dev`, `npm run build`, `npm run lint` (no test runner)
- `API_URL` (default `http://localhost:3001`; the browser calls same-origin `/api/*`, which `next.config.ts` rewrites to it so the session cookie is first-party; `NEXT_PUBLIC_API_URL` is the old name, still honoured); `NEXT_PUBLIC_USE_SAMPLE=1` renders built-in `SAMPLE` data with no backend/LLM.

Env: ONE file for both apps, `.env.production` at the repo root (template: `.env.production.example`). `backend/src/env.ts` and `web/next.config.ts` load it with `process.loadEnvFile`, in dev and prod alike; real env vars win and a missing file is ignored (deploys). The `prisma:*` scripts load it via `node --env-file-if-exists`. `NEXT_PUBLIC_*` are inlined at build time, so rebuild web after editing them. Don't add `.env`/`.env.local` files: Next would load them but the backend would not.

## Architecture

Request flow for `POST /vocab/parse {text}` (`backend/src/vocab/`):
1. `VocabController` validates (string, ≤300 chars) → `VocabService.parse`.
2. `normalizeJapanese` (`japanese-input.ts`) — validation and catalog key only: romaji→kana via wanakana, strips whitespace and punctuation, rejects non-Japanese with 400. Its output is NOT sent to the LLM. A sentence already in the catalog is returned without an LLM call.
3. `LlmService.analyze` — sends the user's original text to Gemini with `SYSTEM_PROMPT`; the LLM itself splits the sentence into phrases (grammar units such as なの or verb+て+ください stay together) and returns reading, meaning, part of speech and grammar note per phrase. Errors: 503 missing API key, 502 LLM failure, bad JSON or no words.
4. `VocabService.persist` — best-effort upsert into `words` (unique on `surface + dictionaryForm`). Skipped when `DATABASE_URL` is unset; DB failures are logged and swallowed, never failing the lookup.

Part-of-speech colour is a shared contract: `PosColor` (`teal|blue|purple|coral|amber|gray`) is defined in `backend/src/vocab/types.ts` and mirrored in `web/lib/vocab.ts` (along with `VocabItem`). Changing the response shape or colour set means editing both sides plus the LLM `SYSTEM_PROMPT`.

The catalog (`sentences`) is per user: unique on `userId + sentence`, `GET /vocab/sentences` needs a session and is paged (`?page=`, 20 per page); guests can still `POST /vocab/parse` but nothing is stored. `GET /admin/audit` is paged the same way (`?page=`, 50 per page).

Prisma schema also has `UserSavedWord` (SM-2 style spaced-repetition state; `userId` is a plain string until auth exists). Nothing in the API uses it yet.

Frontend: `web/app/page.tsx` (client component, calls `parseSentence` in `web/lib/vocab.ts`) renders `web/components/vocab-diagram.tsx`. UI primitives are shadcn-style in `web/components/ui/`.

## Gotchas

- `web/AGENTS.md`: this is a newer Next.js (16, React 19, Tailwind 4, `cacheComponents` enabled) with breaking changes. Read the relevant guide in `web/node_modules/next/dist/docs/` before writing Next code.
- Backend e2e/spec tests mock the LLM; they don't need a Gemini key or a DB.
- `.env.production` holds real secrets. Never print or commit it.

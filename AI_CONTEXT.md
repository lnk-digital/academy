# Academy Source — AI Context & Architecture Map

Modular, production-grade Core Academy SaaS Template on Cloudflare Serverless (`Workers + D1 + R2 + Hono + Drizzle`) and `React + Vite + Tailwind`.

## 1. Exact Folder Map

```text
academy-source/
├── config/                     # Central typed config shared by api & web
│   ├── platform.config.ts      # Name, logos, languages, LNK Player, payment text
│   ├── theme.config.ts         # Light/Dark CSS tokens, typography, font scales
│   ├── features.config.ts      # Boolean feature flags
│   └── taxonomy.config.ts      # Category -> Course -> Group bilingual labels
├── docs/
│   └── PLAYER_CONTRACT.md      # LNK Player (Flutter) API & deep-link contract
├── apps/api/
│   ├── wrangler.toml           # D1 (DB), R2 (MEDIA_BUCKET), Cron (0 6 * * *)
│   └── src/
│       ├── core/               # crypto, r2-signer, mail, errors, shared types
│       ├── db/schema/          # Drizzle D1 table schemas (domain-split)
│       └── modules/            # Isolated backend feature modules
└── apps/web/
    └── src/
        ├── components/ui/      # Reusable calm-editorial UI primitives
        └── modules/            # Isolated frontend feature modules
```

## 2. Strict UI/UX Rules (Non-Negotiable)

1. **Zero developer-facing text in the UI:** Every label, empty state, and error message is strictly for the Student, Teacher, Supervisor, or Admin. Never expose technical terms, table names, or stack details.
2. **Zero AI-fluff titles:** Never use buzzwords like "اللوحة المالية الذكية" or "Smart Analytics". Use clean, direct names: "المالية", "المجموعات", "الطلاب", "المحاضرات".
3. **Zero generic AI design patterns:** No neon gradients, no heavy glows, no boxy AI borders. Use a calm, editorial UX aesthetic:
   - Warm Stone / Off-White canvas (`#FAF9F7` light / `#141210` dark)
   - Muted warm terracotta accent (`#C25E2E`) — **no blue, no green**
   - Hairline borders, generous whitespace, image-first cards.

## 3. Module Isolation Rule

Every feature MUST live in its own folder under `apps/api/src/modules/<name>/` and/or `apps/web/src/modules/<name>/`.
Each module folder MUST include a tiny `_README.md` (5–10 lines) documenting:
- Responsibility & owned tables/routes
- Public exports / dependencies
- Key invariants

Future edits should read `<module>/_README.md` first rather than scanning the entire repository.

## 4. Windows Environment & Verification Rules

- **OS:** Windows PowerShell. ALWAYS run `npm.cmd` and `npx.cmd` (never bare `npm` or `npx`).
- **Verification:** Verify via CLI (`npm.cmd run typecheck`, `npm.cmd run build:web`) — do not rely on interactive browser tools.
- **Runtime:** `apps/api` targets Cloudflare Workers (Web Crypto API only; zero Node-only `crypto`, `fs`, or `Buffer` imports).

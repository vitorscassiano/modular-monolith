# AGENTS.md

POC Modular Monolith in TypeScript (DDD + Hexagonal + Event Bus). Read this before editing.

## Commands

| Task | Command |
|---|---|
| Run app (dev, watch) | `npm run dev` → Fastify on :3000 |
| Run all tests | `npm test` (vitest, no infra needed) |
| Run one test file | `npx vitest run src/tests/integration/order-flow.spec.ts` |
| Watch tests | `npm run test:watch` |
| Architectural lint | `npm run arch` (dependency-cruiser, **must stay at 0 violations**) |
| Generate Drizzle migration SQL | `npm run db:generate` |
| Apply migration | `npm run db:migrate` |
| Push schema to DB | `npm run db:push` |
| Open Drizzle Studio | `npm run db:studio` |
| Start infra (Postgres + RabbitMQ) | `npm run infra:up` (docker compose) |
| Demo flow (needs DB seeded) | `npm run demo` |
| Seed DB | `npx tsx scripts/seed.ts` |

No `lint` or `typecheck` script is defined — `npm run build` (`tsc`) is the typecheck gate. Run `npm run arch && npm test` before considering work done.

## Environment

- Node 20+. Copy `.env.example` → `.env`. Config is validated with Zod in `src/platform/config` and **fails fast** if `DATABASE_URL` is missing/invalid.
- **Postgres host port is 5433** (not 5432) — picked to avoid local conflicts. RabbitMQ on 5672, management UI on 15672 (app/app).
- `npm test` does **not** require Docker: integration tests use `FakeEventBus` and in-memory repositories. Only dev/demo/migrations need infra up.

## Architecture (load-bearing conventions)

Single Postgres, one schema per module (`customer.*`, `order.*`, etc.) via Drizzle `pgSchema`. **No foreign keys across module schemas** — coupling is by event/facade only.

```
src/
├── app/         bootstrap · server · composition-root (ONLY place the app is wired)
├── platform/    shared infra: config · logging · database · events · observability
├── shared/kernel/   DDD primitives (AggregateRoot, Entity, DomainEvent, Result, Either, correlation)
├── shared/testing/  test doubles (FakeEventBus)
└── modules/<name>/  customer · order · inventory · billing · notification
```

Each module is self-contained: `api/` (HTTP+Zod), `application/` (use cases, ports, subscriptions), `domain/` (entities, VOs, repo ports, events), `infrastructure/` (Drizzle schema + repositories + facade impls), `contracts/` (public API: Facade + events + DTOs), `register.ts` (DI), `index.ts` (exports **only** contracts — everything else is private).

**Inter-module communication, exactly three ways:**
1. HTTP
2. Synchronous Facade (e.g. `Order → CustomerFacade`)
3. Asynchronous Domain Events via Event Bus

Modules **never** import another module's `api/application/domain/infrastructure` — only `contracts/` (or `index.ts`). Enforced by `.dependency-cruiser.cjs`.

## Architectural rules (enforced by `npm run arch`)

- `no-cross-module-internals`: module A may only import module B's `contracts/`.
- `domain-is-pure`: `domain/` cannot depend on `infrastructure/`, `api/`, `platform/`, `fastify`, `drizzle-orm`, or `pino`.
- `application-no-http`: `application/` cannot depend on `fastify` or `api/`.
- `no-orm-outside-infrastructure`: `drizzle-orm`/`postgres` only in `modules/*/infrastructure/` and `platform/database/`.
- `platform-knows-no-module`: `platform/` cannot import any module.
- `kernel-is-standalone`: `shared/kernel/` cannot depend on modules, platform, fastify, drizzle-orm, or postgres.
- `no-circular`.

When adding code, check the layering before committing — a passing build does not imply the rules pass.

## DI and startup order (do not break)

`buildContainer` in `src/app/composition-root.ts` is the single composition point. Order matters:
`Config → Logger → Drizzle (postgres-js) → EventBus.connect() → register<Module> (each inside eventBus.withConsumerModule("<name>", …)) → eventBus.ready()`.

EventBus queue naming is deterministic via `withConsumerModule` (survives restarts: `modular_monolith.events.<module>.<eventName>`). The real impl is `RabbitMQEventBus`; the interface is `EventBus` (`src/platform/events/EventBus.ts`). Swapping to in-memory/Kafka must not touch modules — they only know `EventBus.subscribe`.

Shutdown order (in `bootstrap.ts`): HTTP close → `db.$client.end()` (postgres-js) → `eventBus.disconnect()`.

## Adding a new module

1. Create `src/modules/<name>/` with the standard subfolders.
2. Export only from `contracts/` via `index.ts`.
3. Define the module's Postgres schema in `infrastructure/schema.ts` using `pgSchema("<name>")` — this is the module's data ownership boundary. No FKs to other modules' schemas.
4. Write `register.ts` registering dependencies in the tsyringe container; repositórios injetam `Database` (symbol `DATABASE` from `platform/database`).
5. Call it inside `buildContainer` wrapped in `eventBus.withConsumerModule("<name>", …)`.
6. `npm run db:generate` regenerates migration SQL from all module schemas (aggregated by `drizzle.config.ts`).

## Conventions

- CommonJS (`"type": "commonjs"`, `module: "CommonJS"` in tsconfig) — despite using `tsx`.
- `experimentalDecorators` + `emitDecoratorMetadata` enabled (tsyringe needs these).
- All events in a use-case chain share the same `correlationId` via `runWithCorrelation` (`shared/kernel`). Preserve this when adding subscribers.
- Tests use `FakeEventBus` from `src/shared/testing/FakeEventBus`; identity/idempotency is tracked via `ProcessedEventRepository` per consuming module.
- Spec that drove this POC: `specs/modular.md`. README answers the spec's questions.
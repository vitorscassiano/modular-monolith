# POC — Modular Monolith (TypeScript)

Prova de conceito de um **Modular Monolith** preparado para evoluir para
microserviços: DDD, arquitetura hexagonal (Ports & Adapters), Event Bus interno,
Dependency Injection, Postgres único com **ownership de dados por módulo** e
**regras arquiteturais automatizadas**.

Especificação de origem: [`specs/modular.md`](specs/modular.md).

## Stack

Node + TypeScript · Fastify · Drizzle ORM · PostgreSQL · Zod · Pino · Vitest ·
tsyringe (DI) · dependency-cruiser (regras arquiteturais).

## Como rodar

Pré-requisitos: Node 20+, Docker.

```bash
npm install
docker compose up -d          # Postgres em localhost:5433
npm run db:migrate            # cria os schemas customer/order/inventory/billing/notification
npm run dev                   # sobe o Fastify em http://localhost:3000

# em outro terminal:
npx tsx scripts/seed.ts       # cria um produto com estoque
npm run demo                  # cria cliente + pedido e dispara a cadeia de eventos
```

> A porta do Postgres é **5433** (host) para não conflitar com um Postgres local
> na 5432. Ajuste `DATABASE_URL` no `.env` se necessário.

### Sem infraestrutura

```bash
npm test        # unit + integração provam a cadeia de eventos via FakeEventBus
npm run arch    # dependency-cruiser valida as regras arquiteturais (0 violações)
```

## Estrutura

```
src/
├── app/            # bootstrap, server, composition-root (montagem única)
├── platform/       # infra COMPARTILHADA: config, logging, database, events, observability
├── shared/kernel/  # AggregateRoot, Entity, ValueObject, DomainEvent, Result, Either, UUID, correlation
└── modules/        # customer, order, inventory, billing, notification
```

Cada módulo é autocontido:

```
modules/<nome>/
├── api/            # HTTP: controller + routes (Fastify) + validação Zod
├── application/    # casos de uso (commands/queries), ports, subscriptions
├── domain/         # entities, value-objects, repositories (ports), events
├── infrastructure/ # adapters: Drizzle schema + repositories, Facade impl, notifier
├── contracts/      # API PÚBLICA: Facade + eventos + DTOs
├── register.ts     # registra dependências no container (DI)
└── index.ts        # exporta SOMENTE contracts (o resto é privado)
```

## Como a POC responde às perguntas da spec

| Pergunta | Resposta na POC |
|---|---|
| Como adicionar um novo módulo? | Criar a pasta com o mesmo layout, expor `contracts/`, escrever `register.ts` e chamá-lo no `composition-root.ts`. |
| Como um módulo comunica com outro? | **3 formas**: HTTP, **Facade** (síncrona — ex.: `Order → CustomerFacade`) e **Domain Events** (assíncrona, via Event Bus). |
| Como evitar acoplamento entre times? | Cada módulo só enxerga `contracts/` dos outros; `dependency-cruiser` bloqueia imports de internos. |
| Como compartilhar infra sem compartilhar domínio? | `platform/` provê DB/log/eventos; `shared/kernel/` só tem blocos de DDD. Nenhum domínio é compartilhado. |
| Como organizar DI? | Cada `register.ts` registra suas dependências; o `composition-root` monta tudo em um único lugar. |
| Como impedir imports indevidos? | `.dependency-cruiser.cjs` (roda em `npm run arch`). |
| Como preparar a extração para microserviços? | Domínio puro + Event Bus atrás de interface (`InMemoryEventBus` → `KafkaEventBus` sem tocar módulos) + ownership de dados por schema. |

## Fluxo demonstrado (Criar Pedido)

```
POST /orders
  → OrderController → CreateOrder (valida cliente via CustomerFacade)
  → Order (aggregate) → OrderRepository (Drizzle)
  → publica OrderCreated no Event Bus
        ├─ Inventory  reage → ReserveStock → publica StockReserved
        ├─ Billing    reage → GenerateInvoice → publica InvoiceGenerated
        │                                         └─ Notification → SMS
        └─ Notification reage a OrderCreated → Push
```

`Order` **não conhece** Inventory, Billing nem Notification. Todos os eventos da
operação compartilham o mesmo `correlationId` (observabilidade fim-a-fim).

## Ownership de dados

Banco único, um **schema Postgres por módulo** (`customer.*`, `order.*`,
`inventory.*`, `billing.*`, `notification.*`), definido em
`src/modules/<nome>/infrastructure/schema.ts` via `pgSchema`. Não há foreign
keys entre schemas de módulos diferentes — o acoplamento é por evento/facade,
mantendo aberta a separação futura em bancos distintos.

## Regras arquiteturais (dependency-cruiser)

- Um módulo nunca importa `api/application/domain/infrastructure` de outro.
- O domínio não conhece infraestrutura, HTTP nem Drizzle.
- Drizzle só na `infrastructure/` (e em `platform/database`).
- `platform/` e `shared/kernel/` não conhecem módulos.
- Sem dependências circulares.

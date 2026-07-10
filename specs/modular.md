# POC — Modular Monolith Architecture (TypeScript)

## Objetivo

Construir uma Proof of Concept (POC) de um **Modular Monolith** em TypeScript preparado para futura evolução para microserviços, mantendo baixo acoplamento entre domínios e permitindo que múltiplos times desenvolvam funcionalidades de forma independente.

---

# Objetivos Técnicos

- Modularização por **Bounded Context**
- Domain Driven Design (DDD)
- Arquitetura Hexagonal (Ports & Adapters)
- Event Bus interno
- Dependency Injection
- Banco de dados único (Postgres)
- Ownership de dados por módulo
- API pública entre módulos
- Observabilidade desde o início
- Alta testabilidade
- Regras arquiteturais automatizadas

---

# Objetivos da POC

A POC deve responder às seguintes perguntas:

- Como adicionar um novo módulo?
- Como um módulo comunica com outro?
- Como evitar acoplamento entre times?
- Como compartilhar infraestrutura sem compartilhar domínio?
- Como organizar Dependency Injection?
- Como impedir imports indevidos?
- Como preparar a futura extração para microserviços?

---

# Stack Tecnológica

| Tecnologia | Objetivo |
|------------|----------|
| Node.js | Runtime |
| TypeScript | Linguagem |
| Fastify | HTTP Server |
| Prisma | ORM |
| PostgreSQL | Banco |
| Zod | Validação |
| Pino | Logging |
| Vitest | Testes |
| tsyringe (ou Inversify) | Dependency Injection |
| dependency-cruiser | Regras arquiteturais |

---

# Estrutura do Projeto

```text
src/

├── app/
│   ├── bootstrap.ts
│   ├── server.ts
│   └── composition-root.ts
│
├── platform/
│   ├── database/
│   ├── logging/
│   ├── config/
│   ├── auth/
│   ├── events/
│   ├── cache/
│   └── observability/
│
├── shared/
│   └── kernel/
│       ├── AggregateRoot.ts
│       ├── Entity.ts
│       ├── ValueObject.ts
│       ├── DomainEvent.ts
│       ├── Result.ts
│       ├── Either.ts
│       └── UUID.ts
│
└── modules/
    ├── customer/
    ├── order/
    ├── billing/
    ├── inventory/
    └── notification/
```

---

# Organização de um Módulo

Cada módulo deve ser completamente autocontido.

```text
modules/

customer/

├── api/
│   ├── controller.ts
│   └── routes.ts
│
├── application/
│   ├── commands/
│   ├── queries/
│   ├── dto/
│   ├── ports/
│   └── services/
│
├── domain/
│   ├── entities/
│   ├── value-objects/
│   ├── events/
│   ├── repositories/
│   └── services/
│
├── infrastructure/
│   ├── persistence/
│   ├── repositories/
│   └── integrations/
│
├── contracts/
│   ├── CustomerFacade.ts
│   ├── events.ts
│   └── dto.ts
│
├── tests/
│
├── register.ts
│
└── index.ts
```

---

# Camadas

```text
HTTP

↓

API

↓

Application

↓

Domain

↓

Ports

↓

Infrastructure
```

### Responsabilidades

## API

- HTTP
- Controllers
- DTOs
- Validation

---

## Application

Orquestra casos de uso.

Exemplos:

- CreateCustomer
- CancelOrder
- GenerateInvoice

Não contém regra de infraestrutura.

---

## Domain

Contém apenas regra de negócio.

Inclui:

- Entities
- Aggregates
- Value Objects
- Domain Services
- Domain Events

Não conhece banco.

Não conhece HTTP.

Não conhece Prisma.

---

## Infrastructure

Implementações técnicas.

Exemplos:

- Prisma Repository
- Redis Cache
- HTTP Client
- SMTP
- Kafka (futuro)

---

# API Pública dos Módulos

Cada módulo exporta apenas sua API pública.

```text
customer/

index.ts
```

```ts
export * from "./contracts";
```

Todo o restante deve ser considerado privado.

---

# Comunicação Entre Módulos

Existem apenas três formas permitidas.

## 1. HTTP

```text
HTTP

↓

Controller

↓

Use Case

↓

Domain
```

---

## 2. Facade

```text
Order

↓

CustomerFacade

↓

Customer Module
```

Nunca:

```text
Order

↓

CustomerRepository
```

---

## 3. Domain Events

```text
OrderCreated

↓

Inventory

↓

Billing

↓

Notification
```

---

# Event Bus

Interface

```ts
interface EventBus {

    publish(event: DomainEvent): Promise<void>;

    subscribe(...)

}
```

Implementação inicial

```text
InMemoryEventBus
```

Futura implementação

```text
KafkaEventBus
```

Sem alterar nenhum módulo.

---

# Banco de Dados

Banco único.

```text
Postgres

customer.*

order.*

billing.*

inventory.*
```

Cada módulo possui ownership sobre suas tabelas.

Nenhum módulo altera tabelas pertencentes a outro.

---

# Dependency Injection

Cada módulo registra suas dependências.

```text
customer/

register.ts
```

```ts
export function register(container) {

}
```

Bootstrap

```text
registerCustomer()

registerOrder()

registerBilling()

registerInventory()
```

---

# Composition Root

Toda aplicação é montada em um único local.

```text
Bootstrap

↓

Config

↓

Logger

↓

Database

↓

EventBus

↓

Modules

↓

HTTP Server
```

Nenhum módulo instancia dependências diretamente.

---

# Fluxo de Exemplo

Criar Pedido

```text
HTTP

↓

OrderController

↓

CreateOrderUseCase

↓

OrderAggregate

↓

OrderRepository

↓

OrderCreated Event

↓

EventBus

↓

Inventory

↓

Billing

↓

Notification
```

Nenhum módulo conhece a implementação do outro.

---

# Ownership de Dados

Cada módulo é dono de seus dados.

Exemplo

Customer

```text
customer

address

contacts
```

Order

```text
orders

order_items
```

Billing

```text
invoice

payments
```

Inventory

```text
products

stock
```

---

# Módulos da POC

## Customer

### Casos de uso

- CreateCustomer
- UpdateCustomer
- DeactivateCustomer
- FindCustomer

### Eventos

- CustomerCreated
- CustomerUpdated

### API Pública

```text
CustomerFacade
```

---

## Order

### Casos de uso

- CreateOrder
- CancelOrder
- FinishOrder

### Eventos

- OrderCreated
- OrderCancelled

---

## Inventory

### Casos de uso

- ReserveStock
- ReleaseStock
- UpdateStock

### Eventos

- StockReserved
- StockReleased

---

## Billing

### Casos de uso

- GenerateInvoice
- PayInvoice
- RefundInvoice

### Eventos

- InvoiceGenerated
- InvoicePaid

---

## Notification

Não possui API pública.

Escuta eventos.

```text
CustomerCreated

↓

Email
```

```text
OrderCreated

↓

Push
```

```text
InvoicePaid

↓

SMS
```

---

# Regras Arquiteturais

## Permitido

```text
Order

↓

CustomerFacade
```

---

```text
Order

↓

Domain Events
```

---

```text
Order

↓

EventBus
```

---

## Proibido

```text
Order

↓

CustomerRepository
```

---

```text
Order

↓

Customer Prisma
```

---

```text
Order

↓

Customer Entity
```

---

```text
Order

↓

Customer Database
```

---

# Testes

Cada módulo possui

```text
tests/

├── unit/
├── integration/
└── contract/
```

Os testes unitários utilizam

- FakeRepository
- FakeEventBus
- FakeClock

Sem banco de dados.

---

# Observabilidade

Toda requisição recebe

- CorrelationId
- RequestId

Todo evento possui

- EventId
- CorrelationId
- Timestamp
- Module
- AggregateId

Todos os logs são estruturados.

Exemplo

```json
{
  "module": "Order",
  "event": "OrderCreated",
  "orderId": "...",
  "correlationId": "...",
  "timestamp": "..."
}
```

---

# Regras de Dependência

```text
API

↓

Application

↓

Domain

↓

Ports

↓

Infrastructure
```

Nunca o contrário.

---

# Regras para Times

- Cada time é responsável por um ou mais módulos.
- Um módulo nunca acessa classes internas de outro.
- Apenas `contracts/` pode ser importado.
- Eventos são a principal forma de integração.
- Shared deve conter apenas Kernel.
- Nenhum módulo compartilha entidades.

---

# Evolução para Microserviços

Arquitetura atual

```text
Customer Module

Billing Module

Inventory Module

↓

Mesmo Processo

↓

Mesmo Banco
```

Evolução futura

```text
Customer Service

Billing Service

Inventory Service

↓

Kafka

↓

Banco separado
```

A camada de domínio deve permanecer praticamente inalterada.

---

# Critérios de Sucesso da POC

- Módulos independentes.
- Comunicação desacoplada.
- Sem imports ilegais.
- Testes independentes.
- Event Bus funcional.
- Composition Root centralizado.
- Ownership de dados respeitado.
- Fácil adição de novos módulos.
- Possibilidade de migração para microserviços sem reescrever o domínio.

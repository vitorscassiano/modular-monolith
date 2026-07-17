# Idempotent stock reservation by eventId

## What to build

With at-least-once delivery (RabbitMQ acks after processing), a message can be redelivered if the consumer crashes between processing and acking — or if the broker restarts and re-delivers messages from a durable queue. Today, `GenerateInvoice` is already idempotent (it checks `findByOrderId` before generating), but `ReserveStock` is **not** — a redelivered `OrderCreated` event would double-reserve stock, corrupting inventory levels.

Make `ReserveStock` idempotent by tracking processed events:

- Add a `ProcessedEvent` model to the `inventory` Prisma schema:
  ```
  model ProcessedEvent {
    id        String   @id @default(uuid())
    eventId   String   @unique
    eventName String
    processedAt DateTime @default(now())
    @@map("processed_events")
    @@schema("inventory")
  }
  ```
- Add a `ProcessedEventRepository` port in the inventory domain and a Prisma implementation in infrastructure.
- Before processing an `OrderCreated` event, `ReserveStock` checks whether `eventId` already exists in the `processed_events` table. If it does, the handler returns early (Skip — already processed) and acks the message.
- After successfully reserving stock, `ReserveStock` persists the `eventId` to `processed_events`.
- Both the stock reservation and the `processed_events` write happen in the same database transaction (or at minimum, the `eventId` is persisted after a successful reservation — consider the ordering carefully: persist eventId first to guard against partial failure).

This is a **tracer bullet** for the idempotency pattern — other reactive modules (Notification) can adopt the same approach after this proves the shape.

## Acceptance criteria

- [ ] `ProcessedEvent` model exists in the `inventory` schema in `prisma/schema.prisma`
- [ ] Migration is created (`npm run prisma:migrate`)
- [ ] `ProcessedEventRepository` port exists in inventory domain, Prisma implementation in infrastructure
- [ ] `ReserveStock` checks `eventId` before processing; if already processed, returns early without reserving stock
- [ ] `ReserveStock` persists `eventId` after a successful reservation
- [ ] Publishing the same `OrderCreated` event twice (same `eventId`) results in stock reserved **exactly once**
- [ ] A different `OrderCreated` event (different `eventId`, different orderId) still reserves stock normally (no false negatives)
- [ ] Unit test uses `FakeEventBus` + fake repositories to verify idempotency
- [ ] Integration test (if feasible) verifies idempotency across a broker redelivery
- [ ] Dependency-cruiser: the new `processed_events` table is in the `inventory` schema only (no cross-schema FK)
- [ ] `npm run arch` reports 0 violations

## Blocked by

None — can start immediately. (The idempotency problem exists even with in-process delivery, and this slice can be developed and tested with `FakeEventBus` without a running broker.)
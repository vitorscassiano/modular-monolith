# Idempotent notification dispatch by eventId

## What to build

The `Notification` module is purely reactive — it listens to `CustomerCreated`, `OrderCreated`, and `InvoiceGenerated` and dispatches notifications (email, push, SMS). With at-least-once delivery over RabbitMQ, any of these events can be redelivered (consumer crash, broker restart, network blip). Today there is no idempotency guard — a redelivered `CustomerCreated` would send a duplicate welcome email; a redelivered `OrderCreated` would send a duplicate push notification; a redelivered `InvoiceGenerated` would send a duplicate SMS.

Make `NotificationService` idempotent by tracking processed events:

- Add a `ProcessedEvent` model to the `notification` Prisma schema:
  ```
  model ProcessedEvent {
    id        String   @id @default(uuid())
    eventId   String   @unique
    eventName String
    processedAt DateTime @default(now())
    @@map("processed_events")
    @@schema("notification")
  }
  ```
- Add a `ProcessedEventRepository` port in the notification domain and a Prisma implementation in infrastructure.
- Before dispatching a notification, `NotificationService` checks whether `eventId` already exists in `processed_events`. If it does, the handler returns early (Skip — already processed) and acks the message.
- After successfully dispatching (and logging) the notification, persist the `eventId` to `processed_events`.
- The `NotificationLog` write and the `processed_events` write should happen in the same database transaction (or the `eventId` should be persisted first to guard against partial failure).

This mirrors the pattern established by the `ReserveStock` idempotency slice — applied to the notification module to prove the pattern generalizes.

## Acceptance criteria

- [ ] `ProcessedEvent` model exists in the `notification` schema in `prisma/schema.prisma`
- [ ] Migration is created (`npm run prisma:migrate`)
- [ ] `ProcessedEventRepository` port exists in notification domain, Prisma implementation in infrastructure
- [ ] `NotificationService` checks `eventId` before dispatching; if already processed, returns early
- [ ] `NotificationService` persists `eventId` after successful dispatch + log
- [ ] Publishing the same `CustomerCreated` event twice (same `eventId`) results in exactly **one** welcome email log
- [ ] Publishing the same `OrderCreated` event twice (same `eventId`) results in exactly **one** push log
- [ ] Publishing the same `InvoiceGenerated` event twice (same `eventId`) results in exactly **one** SMS log
- [ ] Different events (different `eventId`s) dispatch normally (no false negatives)
- [ ] Unit test uses `FakeEventBus` + fake repositories to verify idempotency
- [ ] Dependency-cruiser: the new `processed_events` table is in the `notification` schema only
- [ ] `npm run arch` reports 0 violations

## Blocked by

None — can start immediately. (Can be developed and tested with `FakeEventBus` without a running broker. However, if the team wants to share a common `ProcessedEventRepository` abstraction across modules, coordinate with `specs/004-idempotent-reserve-stock.md` to extract one.)
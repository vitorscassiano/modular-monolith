# Dead-letter exchange for failed event handlers

## What to build

Today, when an event handler throws inside `RabbitMQEventBus.process()`, the message is acked and discarded — the error is logged but the message is unrecoverable. There is no way to inspect, retry, or reprocess failed events.

Add a **dead-letter exchange (DLX)** pattern to the RabbitMQ event bus:

- Declare a dead-letter exchange: `modular_monolith.events.dlx` (topic, durable).
- Each durable event queue (created by `subscribe()`) is declared with dead-letter routing: `x-dead-letter-exchange: modular_monolith.events.dlx`.
- When a handler fails, the message is **nacked with `requeue: false`** (not acked), causing RabbitMQ to route it to the DLX.
- Declare a dead-letter queue: `modular_monolith.events.dlq` bound to the DLX with routing key `#` (catches all dead-lettered messages).
- Log a structured error when a message is dead-lettered, including `eventId`, `eventName`, `correlationId`, and the error.

This gives operators visibility into failures and the ability to reprocess via the Management UI or a future replay command. The DLQ is durable so messages survive restarts.

## Acceptance criteria

- [ ] A dead-letter exchange `modular_monolith.events.dlx` is asserted on `connect()`
- [ ] A dead-letter queue `modular_monolith.events.dlq` is asserted and bound to the DLX with routing key `#`
- [ ] All event queues are declared with `x-dead-letter-exchange = modular_monolith.events.dlx`
- [ ] When a handler throws, the message is `nack(msg, false, false)` — NOT acked
- [ ] The dead-lettered message is visible in `modular_monolith.events.dlq` (verify via `amqplib` `get()` or Management UI)
- [ ] Poison messages (invalid JSON) are also dead-lettered, not silently acked
- [ ] Structured log on dead-letter includes `eventId`, `eventName`, `correlationId`, and error
- [ ] A handler that succeeds still acks normally (no regression)
- [ ] Existing unit/integration tests pass
- [ ] `npm run arch` reports 0 violations

## Blocked by

- `specs/001-durable-event-queues.md` — Dead-letter queues are meaningless if event queues auto-delete on disconnect; durable queues must exist first.
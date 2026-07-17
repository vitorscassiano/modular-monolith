# Auto-reconnect on broker connection loss

## What to build

`amqplib` has no built-in auto-reconnect. If the RabbitMQ broker restarts, a network partition occurs, or the connection is dropped for any reason, the application stays disconnected until manually restarted — all event publishing and consuming stops silently.

Replace the raw `amqp.connect()` in `RabbitMQEventBus` with an auto-reconnecting connection strategy:

- Use `amqp-connection-manager` (or implement a backoff reconnect loop) to wrap the AMQP connection.
- On reconnect, re-assert the exchange, re-create the channel, re-declare all durable queues + bindings, and re-register consumers.
- Log structured disconnect and reconnect events with timestamps so operators can observe the gap.
- During disconnection, `publish()` should buffer or fail gracefully (log a warning that the broker is unavailable — do NOT crash the HTTP server).

The `subscribe()` calls made during module registration are tracked (as they are now via `pendingSetup`), so that on reconnect the same queues/bindings/consumers are re-established automatically.

Design constraint: the `EventBus` interface stays unchanged. The reconnect logic is internal to `RabbitMQEventBus` and is transparent to all modules.

## Acceptance criteria

- [ ] When the AMQP connection drops, a structured warning is logged (`"rabbitmq connection lost"`)
- [ ] A reconnect attempt is made with exponential backoff (e.g., 1s, 2s, 5s, 10s, max 30s)
- [ ] On successful reconnect: exchange is re-asserted, channel is re-created, all previously subscribed queues + bindings are re-declared, and consumers are re-registered
- [ ] After reconnect, publishing and consuming resume without manual intervention
- [ ] While disconnected, `publish()` logs a warning but does NOT throw or crash the process
- [ ] While disconnected, the HTTP server continues responding (orders can still be created; events are buffered or logged)
- [ ] Log includes reconnect attempt number and backoff delay for observability
- [ ] Existing unit/integration tests pass
- [ ] `npm run arch` reports 0 violations

## Blocked by

- `specs/001-durable-event-queues.md` — On reconnect, durable queues are re-attached and messages in them are recovered; with auto-delete queues, reconnection would create fresh empty queues and silently drop pending messages.
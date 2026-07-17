# Durable, module-named event queues

## What to build

Today every `subscribe()` call on `RabbitMQEventBus` creates a queue with `exclusive: true, autoDelete: true` and a random UUID suffix. When the application process restarts (or the AMQP connection drops and is re-established), those queues vanish — any messages still waiting in them are permanently lost.

Replace the random-UUID exclusive queues with **durable, module-named queues** that survive consumer restarts:

- Queue naming convention: `modular_monolith.events.<consumer-module>.<eventName>`
  - Example: `modular_monolith.events.inventory.order.OrderCreated`
  - Example: `modular_monolith.events.billing.order.OrderCreated`
  - Example: `modular_monolith.events.notification.customer.CustomerCreated`
- `durable: true`, `autoDelete: false`, `exclusive: false`
- The exchange remains `modular_monolith.events` (topic, durable) — no change there.

This is a **prefactoring** slice: it makes the DLX slice and the auto-reconnect slice possible (a dead-letter queue is meaningless if queues self-delete; re-bind after reconnect only recovers durable queues).

The `subscribe()` signature on the `EventBus` interface must NOT change — the module name is already implicit in which `register<Module>` function calls `subscribe`. The concrete `RabbitMQEventBus` needs to accept a consumer-module label to deterministically name the queue. One approach: pass the module name to `subscribe` as a new optional parameter on the **concrete** class (not the interface), or derive it from the event's `module` field on the `eventName` (since event names follow the `<module>.<EventName>` convention, the consumer module can be passed at registration time).

## Acceptance criteria

- [ ] `RabbitMQEventBus.subscribe()` creates durable, non-exclusive, non-auto-delete queues with deterministic names based on the consumer module and event name
- [ ] Queues survive a consumer process restart — publish an event while no consumer is running, start the consumer, verify the event is consumed
- [ ] Multiple subscribers to the same event (e.g., Inventory and Billing both listen to `order.OrderCreated`) each get their own independent queue (fan-out preserved)
- [ ] Queue names are deterministic: restarting the app re-attaches to the same queues, not duplicates
- [ ] Log message on queue declaration includes the queue name and `durable: true` for observability
- [ ] Existing unit/integration tests pass (they use `FakeEventBus`, not `RabbitMQEventBus`)
- [ ] `npm run arch` reports 0 violations

## Blocked by

None — can start immediately.
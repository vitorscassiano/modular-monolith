import amqp, { type Channel, type ChannelModel, type ConsumeMessage } from "amqplib";
import type { DomainEvent } from "../../shared/kernel";
import { runWithCorrelation } from "../../shared/kernel";
import type { Logger } from "../logging";
import type { EventBus, EventHandler } from "./EventBus";

/**
 * Formato de um evento serializado no broker (sem métodos — só dados).
 * Como os handlers só leem propriedades (DomainEvent não tem métodos),
 * um objeto "plano" com a mesma forma satisfaz o tipo estrutural do TS.
 */
interface EventEnvelope {
  eventId: string;
  eventName: string;
  module: string;
  aggregateId: string;
  correlationId: string;
  occurredAt: string;
  payload: unknown;
}

/**
 * Event Bus apoiado no RabbitMQ.
 *
 * Substitui o InMemoryEventBus sem alterar a interface EventBus — nenhum
 * módulo precisa mudar. Características:
 *
 *   - Exchange topic (`modular_monolith.events`) → roteamento por eventName.
 *   - Cada `subscribe` declara uma fila DURÁVEL e nomeada de forma
 *     determinística (`modular_monolith.events.<consumer-module>.<eventName>`),
 *     sobrevivendo a restarts do consumidor — mensagens pendentes não se perdem.
 *     Fan-out real: cada módulo consumidor tem sua própria fila (isolamento de
 *     falhas). A reconexão reanexa às mesmas filas, sem criar duplicatas.
 *   - Serializa o DomainEvent para JSON e reidrata como objeto plano.
 *   - Restaura o correlationId via AsyncLocalStorage ao consumir, mantendo a
 *     observabilidade fim-a-fim mesmo na fronteira do broker.
 *   - Dead-letter: um handler que falha (ou payload injestável) resulta em
 *     `nack(requeue=false)` → a mensagem é roteada pelo DLX
 *     (`modular_monolith.events.dlx`) para a DLQ (`modular_monolith.events.dlq`),
 *     onde operadores podem inspecionar/reprocessar. Sucesso continua ackando.
 *   - Prefetch=1 para distribuição justa.
 *
 * Auto-reconnect: o `amqplib` não reconecta sozinho. Aqui um loop com backoff
 * exponencial (1s, 2s, 5s, 10s, 20s, max 30s) recria conexão + canal + exchange
 * + DLX/DLQ + prefetch e reassume TODAS as assinaturas registradas via
 * `subscribe()`. A queda é logada estruturadamente (`"rabbitmq connection lost"`)
 * com timestamp; cada tentativa de reconexão loga número e backoff. Durante
 * a desconexão, `publish()` apenas loga um warning — nunca lança — mantendo o
 * HTTP server de pé. O detalhe do transporte fica todo aqui dentro.
 *
 * Ciclo de vida (composition-root / bootstrap):
 *   const bus = new RabbitMQEventBus(url, logger);
 *   await bus.connect();    // channel + exchange prontos
 *   bus.withConsumerModule("xxx", () => registerXxx(container)); // subscribe()
 *   await bus.ready();       // aguarda todos bindings resolvidos
 *   ...
 *   await bus.disconnect();  // graceful shutdown
 */
export class RabbitMQEventBus implements EventBus {
  private readonly exchange = "modular_monolith.events";
  /** Exchange de mortos: recebe mensagens nacked (requeue=false) das filas
   *  de eventos, permitindo inspeção/replay por operadores. */
  private readonly deadLetterExchange = "modular_monolith.events.dlx";
  /** Fila única de mortos, ligada ao DLX com routing key `#` (catch-all). */
  private readonly deadLetterQueue = "modular_monolith.events.dlq";
  private connection: ChannelModel | null = null;
  private channel: Channel | null = null;
  private pendingSetup: Promise<unknown>[] = [];
  /**
   * Roteiro de assinaturas feitas durante o bootstrap (subscribe()). Cada
   * reconexão repassa este roteiro — re-declara fila durável + binding +
   * re-registra consumer — para que o fan-out e a recuperação de mensagens
   * pendentes sejam transparentes aos módulos. Captura-se também o
   * `consumerModule` para preservar o nome determinístico da fila fora do
   * escopo do `withConsumerModule`.
   */
  private readonly subscriptions: Array<{
    eventName: string;
    queue: string;
    handler: EventHandler;
  }> = [];
  /**
   * Backoff exponencial por reconexão (ms): 1s → 2s → 5s → 10s → 20s → 30s
   * (cap). Garante progressão rápida no início e estabiliza sem saturar o
   * broker nem o log.
   */
  private static readonly BACKOFF_STEPS_MS: ReadonlyArray<number> = [1_000, 2_000, 5_000, 10_000, 20_000, 30_000];
  /** Flag de shutdown intencional: inibe o loop de reconexão em `disconnect()`. */
  private stopping = false;
  /** Loop de reconexão em andamento; usado para `disconnect()` aguardá-lo. */
  private reconnecting: Promise<void> | null = null;

  /**
   * Módulo consumidor ativo durante o bootstrap. Definido pelo composition
   * root via `withConsumerModule` ANTES de cada `register<Module>`, para que
   * as filas declaradas em `subscribe()` recebam nomes determinísticos
   * (`modular_monolith.events.<consumer-module>.<eventName>`). `null` fora
   * desse escopo — `subscribe` falha rápido (fail-fast) sem binding, dando
   * visibilidade imediata a erros de ordenação no bootstrap.
   */
  private consumerModule: string | null = null;

  constructor(
    private readonly url: string,
    private readonly logger: Logger,
  ) {}

  /**
   * Executa `fn` com `module` vinculado como módulo consumidor ativo, para que
   * toda `subscribe()` invocada (direta ou indiretamente) nomeie sua fila como
   * `modular_monolith.events.<module>.<eventName>`.
   *
   * É uma API de bootstrap: o composition root deve envolver cada chamada a
   * `register<Module>` com este método. O escopo é restaurado via `finally`,
   * mesmo se `fn` lançar — não há estado global persistente entre módulos.
   */
  withConsumerModule(module: string, fn: () => void): void {
    this.consumerModule = module;
    try {
      fn();
    } finally {
      this.consumerModule = null;
    }
  }

  /** Estabelece conexão + canal + exchange. Deve ser chamado ANTES dos
   *  registerXxx (que chamam subscribe). */
  async connect(): Promise<void> {
    this.stopping = false;
    await this.openConnection();
  }

  /**
   * Abre a conexão/canal e declara as entidades estáticas (exchange, DLX,
   * DLQ, prefetch). Anexa o handler de `close` que dispara o loop de
   * reconexão com backoff. Reaproveitado tanto na primeira conexão quanto
   * a cada reconexão, mantendo o setup idêntico.
   */
  private async openConnection(): Promise<void> {
    this.connection = await amqp.connect(this.url);
    this.channel = await this.connection.createChannel();

    await this.channel.assertExchange(this.exchange, "topic", { durable: true });

    // Dead-letter exchange + fila de mortos: toda fila de evento é declarada
    // com x-dead-letter-exchange apontando para cá. Mensagens nacked
    // (requeue=false) — handler que falhou ou poison message — são roteadas
    // para a DLQ, onde operadores podem inspecionar/reprocessar. Ambos são
    // duráveis e sobrevivem a restarts do broker.
    await this.channel.assertExchange(this.deadLetterExchange, "topic", { durable: true });
    await this.channel.assertQueue(this.deadLetterQueue, { durable: true });
    await this.channel.bindQueue(this.deadLetterQueue, this.deadLetterExchange, "#");

    await this.channel.prefetch(1);

    this.connection.on("error", (err: unknown) => {
      this.logger.error({ err }, "rabbitmq connection error");
    });
    // Queda assíncrona (broker restart, network partition): dispara o
    // reconector. `stopping=true` (em disconnect) é o único caminho que
    // suprime o loop — quando desligamos de propósito, nada a reconectar.
    this.connection.on("close", () => {
      this.channel = null;
      this.logger.warn(
        { timestamp: new Date().toISOString() },
        "rabbitmq connection lost",
      );
      if (!this.stopping) {
        void this.startReconnectLoop();
      }
    });

    this.logger.info(
      { exchange: this.exchange, dlx: this.deadLetterExchange, dlq: this.deadLetterQueue },
      "rabbitmq event bus connected",
    );
  }

  /**
   * Reaplica TODAS as assinaturas registradas em `subscribe()`: declara fila
   * durável + binding + consumer para cada uma. Usado a cada reconexão, para
   * reanexar consumidores às filas duráveis existentes e recuperar mensagens
   * pendentes. Idempotente no broker (assertQueue/bindQueue).
   */
  private async reapplySubscriptions(): Promise<void> {
    for (const sub of this.subscriptions) {
      await this.setupSubscription(sub);
    }
  }

  /**
   * Loop de reconexão com backoff exponencial (1s, 2s, 5s, 10s, 20s, cap 30s).
   * A cada falha, incrementa o contador e espera; a cada sucesso, loga e
   * encerra. Cancelado por `stopping` no início de cada iteração — não há
   * sleeps interrompíveis sem dependência externa, mas a checagem é barata.
   */
  private startReconnectLoop(): Promise<void> {
    if (this.reconnecting !== null) {
      return this.reconnecting;
    }
    this.reconnecting = (async () => {
      let attempt = 0;
      while (!this.stopping) {
        const delayMs = RabbitMQEventBus.BACKOFF_STEPS_MS[
          Math.min(attempt, RabbitMQEventBus.BACKOFF_STEPS_MS.length - 1)
        ];
        attempt += 1;
        this.logger.warn(
          { attempt, backoffMs: delayMs, nextTryAt: new Date(Date.now() + delayMs).toISOString() },
          "rabbitmq reconnect attempt",
        );
        await sleep(delayMs);
        if (this.stopping) return;
        try {
          await this.openConnection();
          await this.reapplySubscriptions();
          this.logger.info(
            { attempt, subscriptions: this.subscriptions.length },
            "rabbitmq reconnected",
          );
          return;
        } catch (err) {
          this.logger.error({ err, attempt }, "rabbitmq reconnect failed");
        }
      }
    })().finally(() => {
      this.reconnecting = null;
    });
    return this.reconnecting;
  }

  /**
   * Aguarda a conclusão de todas as filas/bindings declarados via subscribe.
   * Garante que nenhum evento seja perdido por fila ainda não estar pr bound.
   */
  async ready(): Promise<void> {
    if (this.pendingSetup.length > 0) {
      await Promise.all(this.pendingSetup);
      this.pendingSetup = [];
    }
  }

  /** Encerra canal e conexão. Idempotente. */
  async disconnect(): Promise<void> {
    this.stopping = true;
    // Aguarda um possible loop de reconexão em andamento encerrar; evita
    // que uma reconexão inicie a conexão logo após o shutdown intencional.
    if (this.reconnecting !== null) {
      try {
        await this.reconnecting;
      } catch {
        /* reconnect nunca lança para fora */
      }
    }
    try {
      await this.channel?.close();
    } catch {
      /* já fechado */
    }
    try {
      await this.connection?.close();
    } catch {
      /* já fechado */
    }
    this.channel = null;
    this.connection = null;
    this.pendingSetup = [];
  }

  async publish(event: DomainEvent): Promise<void> {
    this.logger.info(
      {
        eventId: event.eventId,
        event: event.eventName,
        module: event.module,
        aggregateId: event.aggregateId,
        correlationId: event.correlationId,
        timestamp: event.occurredAt,
      },
      "domain event published",
    );

    const envelope: EventEnvelope = {
      eventId: event.eventId,
      eventName: event.eventName,
      module: event.module,
      aggregateId: event.aggregateId,
      correlationId: event.correlationId,
      occurredAt: event.occurredAt,
      payload: event.payload,
    };

    const buffer = Buffer.from(JSON.stringify(envelope));

    // Durante a desconexão, publicar NÃO deve derrubar o processo — o
    // HTTP server segue respondendo. Logamos como warning para que a perda
    // fique observável; o evento fica perdido (sem buffering) mas o request
    // HTTP não falha. Quando a conexão volta, novos publishes normalizam.
    if (this.channel === null) {
      this.logger.warn(
        {
          eventId: envelope.eventId,
          event: envelope.eventName,
          module: envelope.module,
          correlationId: envelope.correlationId,
        },
        "rabbitmq unavailable — event not published",
      );
      return;
    }

    this.channel.publish(this.exchange, envelope.eventName, buffer, {
      persistent: true,
      contentType: "application/json",
      messageId: envelope.eventId,
      correlationId: envelope.correlationId,
    });
  }

  async publishAll(events: DomainEvent[]): Promise<void> {
    for (const event of events) {
      await this.publish(event);
    }
  }

  subscribe<T extends DomainEvent>(eventName: string, handler: EventHandler<T>): void {
    // Captura sincronamente o módulo consumidor ativo (definido pelo
    // composition root via withConsumerModule). Falha rápido sem binding:
    // prefere um erro explícito no bootstrap a uma fila com nome ambíguo.
    const consumerModule = this.consumerModule;
    if (!consumerModule) {
      throw new Error(
        `RabbitMQEventBus.subscribe("${eventName}") chamado sem um módulo consumidor ` +
          "vinculado — envolva o register<Module> do composition root em bus.withConsumerModule(<module>, ...).",
      );
    }

    // Nome determinístico: sobrevive a restarts e reanexa à mesma fila
    // (assertQueue é idempotôtico), preservando o fan-out por consumidor.
    const queue = `${this.exchange}.${consumerModule}.${eventName}`;
    const sub = { eventName, queue, handler: handler as EventHandler };
    // Roteiro durável: uma queda de conexão repassa este array no reconnect,
    // reanexando consumidores às mesmas filas duráveis — transparência total.
    this.subscriptions.push(sub);

    const setup = this.setupSubscription(sub, consumerModule);
    this.pendingSetup.push(setup);
  }

  /**
   * Declara fila durável (com DLX) + binding + consumer para UMA assinatura.
   * Compartilhado entre o bootstrap (subscribe) e a reconexão (reconnect loop)
   * — único caminho de setup garante que o estado pós-reconnect seja idêntico
   * ao estado pós-bootstrap. Idempotente no broker.
   */
  private async setupSubscription(
    sub: { eventName: string; queue: string; handler: EventHandler },
    consumerModule = sub.queue.split(".")[2] ?? "unknown",
  ): Promise<void> {
    if (this.channel === null) return;
    await this.channel.assertQueue(sub.queue, {
      durable: true,
      autoDelete: false,
      exclusive: false,
      // Mensagens nacked (requeue=false) — handler falhou ou JSON inválido —
      // são roteadas para o DLX, caindo na DLQ para inspeção/reprocess.
      deadLetterExchange: this.deadLetterExchange,
    });
    await this.channel.bindQueue(sub.queue, this.exchange, sub.eventName);

    await this.channel.consume(sub.queue, (msg) => {
      if (msg === null) return;
      void this.process(msg, sub.eventName, sub.handler);
    });

    this.logger.debug(
      { event: sub.eventName, queue: sub.queue, durable: true, consumer: consumerModule, dlx: this.deadLetterExchange },
      "event handler subscribed",
    );
  }

  /**
   * Processa uma mensagem da fila: desserializa, restaura o contexto de
   * correlação, executa o handler e acka em caso de sucesso. Falhas
   * (handler que lança OU payload injestável) fazem nack(msg, false, false):
   * a mensagem é roteada pelo DLX para a DLQ, onde operadores podem
   * inspecionar/reprocessar — em vez de descartada silenciosamente.
   */
  private async process(
    msg: ConsumeMessage,
    eventName: string,
    handler: EventHandler,
  ): Promise<void> {
    let enveloped: EventEnvelope;
    try {
      enveloped = JSON.parse(msg.content.toString()) as EventEnvelope;
    } catch (err) {
      // Poison message: payload não é JSON válido. Não temos o envelope, mas
      // as propriedades AMQP (messageId/correlationId) foram populadas no
      // publish e sobrevivem no cabeçalho da mensagem — usamos o que houver.
      this.deadLetter(msg, eventName, msg.properties?.messageId, msg.properties?.correlationId, err, "poison message (invalid JSON)");
      return;
    }

    const event = rehydrate(enveloped);

    try {
      await runWithCorrelation(
        { correlationId: enveloped.correlationId, requestId: enveloped.eventId },
        () => handler(event),
      );
      this.channel!.ack(msg);
    } catch (err) {
      this.deadLetter(msg, eventName, enveloped.eventId, enveloped.correlationId, err, "event handler failed");
    }
  }

  /**
   * Loga estruturadamente (eventId, eventName, correlationId, err, reason) e
   * nacka com requeue=false — o DLX roteia a mensagem para a DLQ. Centralizar
   * aqui garante shape consistente do log e que nenhum caminho de falha
   * passe a fazer ack por engano.
   */
  private deadLetter(
    msg: ConsumeMessage,
    eventName: string,
    identifier: string | undefined,
    correlationId: string | undefined,
    err: unknown,
    reason: string,
  ): void {
    this.logger.error(
      {
        eventId: identifier,
        event: eventName,
        eventName,
        correlationId,
        reason,
        err,
        dlx: this.deadLetterExchange,
        dlq: this.deadLetterQueue,
      },
      "event dead-lettered",
    );
    this.channel!.nack(msg, false, false);
  }
}

/** Reconstrói um DomainEvent a partir do envelope JSON. */
function rehydrate(envelope: EventEnvelope): DomainEvent {
  return {
    eventId: envelope.eventId,
    eventName: envelope.eventName,
    module: envelope.module,
    aggregateId: envelope.aggregateId,
    correlationId: envelope.correlationId,
    occurredAt: envelope.occurredAt,
    payload: envelope.payload,
  } as DomainEvent;
}

/** Promise-based delay para o backoff de reconexão. */
function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
import { Either, left, right } from "../../../../shared/kernel";
import type { EventBus } from "../../../../platform/events";
import type { Logger } from "../../../../platform/logging";
import { StockReserved } from "../../contracts/events";
import type { ProcessedEventRepository } from "../../domain/repositories/ProcessedEventRepository";
import type { ProductRepository } from "../../domain/repositories/ProductRepository";

export interface ReserveStockInput {
  /** eventId do evento que disparou esta reserva (OrderCreated). Usado
   *  como chave de idempotência: redeliveries do broker bate aqui em
   *  has(eventId)=true e a reserva é descartada, preservando o estoque. */
  eventId: string;
  eventName: string;
  orderId: string;
  items: { productId: string; quantity: number }[];
}

export class StockUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "StockUnavailableError";
  }
}

/** Resultado possível da reserva: efetivada OU skippada por idempotência. */
export type ReserveStockOutcome = "RESERVED" | "ALREADY_PROCESSED";

/**
 * Reserva estoque para os itens de um pedido. Disparado (indiretamente, via
 * event handler) quando OrderCreated é publicado. Ao concluir, emite
 * StockReserved — que por sua vez alimenta Billing/Notification.
 *
 * Idempotente por eventId: com delivery at-least-once, o broker pode
 * redeliver um OrderCreated (consumidor caiu entre processar e ackar, ou o
 * broker restarta e reentrega da fila durável). Sem rastreio, a redelivery
 * dobraria a reserva. Aqui:
 *
 *   1. Checa `processed_events` por eventId; se existe, retorna
 *      ALREADY_PROCESSED sem tocar no estoque (handler acka a msg).
 *   2. Reserva estoque item a item. Em falha (stock insuficiente) NÃO
 *      persiste o eventId — uma redelivery pode reconsiderar depois de um
 *      reposição via outro fluxo, e ainda há chance de sucesso. Persistir
 *      falha como "processada" trancaria o evento para sempre.
 *   3. Após reservar com sucesso, persiste eventId em processed_events.
 *
 * Nota sobre transação: este tracer bullet usa persistência do eventId após
 * a reserva (não na mesma transação do update de estoque). Há uma janela
 * estreita entre o update e o insert: se o processo cair aí, uma redelivery
 * re-reserva. Aceitável para a POC; o próximo slice pode promover a
 * Unit-of-Work transacional. Para eventos cuja falha reverte (elástica),
 * re-executar é seguro.
 */
export class ReserveStock {
  constructor(
    private readonly repository: ProductRepository,
    private readonly processedEvents: ProcessedEventRepository,
    private readonly eventBus: EventBus,
    private readonly logger: Logger,
  ) {}

  async execute(input: ReserveStockInput): Promise<Either<StockUnavailableError, ReserveStockOutcome>> {
    if (await this.processedEvents.has(input.eventId)) {
      this.logger.info(
        { eventId: input.eventId, eventName: input.eventName, orderId: input.orderId },
        "event already processed, skipping stock reservation",
      );
      return right("ALREADY_PROCESSED");
    }

    const reservations: { productId: string; quantity: number }[] = [];

    for (const item of input.items) {
      const product = await this.repository.findById(item.productId);
      if (!product) {
        this.logger.warn(
          { productId: item.productId, orderId: input.orderId },
          "product not found, skipping reservation",
        );
        continue;
      }
      const reserved = product.reserve(item.quantity);
      if (reserved.isFailure) return left(new StockUnavailableError(reserved.error!));

      await this.repository.save(product);
      reservations.push({ productId: item.productId, quantity: item.quantity });
    }

    await this.eventBus.publish(new StockReserved(input.orderId, { orderId: input.orderId, reservations }));

    // Persiste eventId APÓS reserva+publish com sucesso. Uma nova redelivery
    // do mesmo OrderCreated cai no has(eventId) lá em cima e vira no-op.
    await this.processedEvents.markProcessed(input.eventId, input.eventName);

    return right("RESERVED");
  }
}
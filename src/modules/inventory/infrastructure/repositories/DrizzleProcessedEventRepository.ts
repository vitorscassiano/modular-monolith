import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import type { Database } from "../../../../platform/database";
import type { ProcessedEventRepository } from "../../domain/repositories/ProcessedEventRepository";
import { processedEvents } from "../schema";

/**
 * Persiste eventos processados no schema `inventory.processed_events`. A
 * coluna `eventId` é UNIQUE: uma redelivery bate em has()=true antes de
 * qualquer mutação de estoque, garantindo reserva exatamente-uma-vez.
 */
export class DrizzleProcessedEventRepository implements ProcessedEventRepository {
  constructor(private readonly db: Database) {}

  async has(eventId: string): Promise<boolean> {
    const [row] = await this.db
      .select({ eventId: processedEvents.eventId })
      .from(processedEvents)
      .where(eq(processedEvents.eventId, eventId));
    return row !== undefined;
  }

  async markProcessed(eventId: string, eventName: string): Promise<void> {
    await this.db
      .insert(processedEvents)
      .values({ id: randomUUID(), eventId, eventName })
      .onConflictDoNothing({ target: processedEvents.eventId });
  }
}
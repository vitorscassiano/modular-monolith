import type { DependencyContainer } from "tsyringe";
import { PRISMA, type PrismaClient } from "../../platform/database";
import { EVENT_BUS, type EventBus } from "../../platform/events";
import { GenerateInvoice } from "./application/commands/GenerateInvoice";
import { registerBillingSubscriptions } from "./application/subscriptions";
import { INVOICE_REPOSITORY, type InvoiceRepository } from "./domain/repositories/InvoiceRepository";
import { PrismaInvoiceRepository } from "./infrastructure/repositories/PrismaInvoiceRepository";
import { GENERATE_INVOICE } from "./tokens";

export function registerBilling(container: DependencyContainer): void {
  container.register<InvoiceRepository>(INVOICE_REPOSITORY, {
    useFactory: (c) => new PrismaInvoiceRepository(c.resolve<PrismaClient>(PRISMA)),
  });

  container.register(GENERATE_INVOICE, {
    useFactory: (c) =>
      new GenerateInvoice(
        c.resolve<InvoiceRepository>(INVOICE_REPOSITORY),
        c.resolve<EventBus>(EVENT_BUS),
      ),
  });

  registerBillingSubscriptions(
    container.resolve<EventBus>(EVENT_BUS),
    container.resolve<GenerateInvoice>(GENERATE_INVOICE),
  );
}

CREATE SCHEMA "billing";
--> statement-breakpoint
CREATE SCHEMA "customer";
--> statement-breakpoint
CREATE SCHEMA "inventory";
--> statement-breakpoint
CREATE SCHEMA "notification";
--> statement-breakpoint
CREATE SCHEMA "order";
--> statement-breakpoint
CREATE TABLE "billing"."invoices" (
	"id" text PRIMARY KEY NOT NULL,
	"orderId" text NOT NULL,
	"customerId" text NOT NULL,
	"amountCents" integer NOT NULL,
	"status" text DEFAULT 'OPEN' NOT NULL,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "customer"."customers" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL,
	"updatedAt" timestamp (3) NOT NULL,
	CONSTRAINT "customers_email_key" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "inventory"."processed_events" (
	"id" text PRIMARY KEY NOT NULL,
	"eventId" text NOT NULL,
	"eventName" text NOT NULL,
	"processedAt" timestamp (3) DEFAULT now() NOT NULL,
	CONSTRAINT "processed_events_eventId_key" UNIQUE("eventId")
);
--> statement-breakpoint
CREATE TABLE "inventory"."products" (
	"id" text PRIMARY KEY NOT NULL,
	"sku" text NOT NULL,
	"name" text NOT NULL,
	"available" integer DEFAULT 0 NOT NULL,
	"reserved" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "products_sku_key" UNIQUE("sku")
);
--> statement-breakpoint
CREATE TABLE "notification"."notification_log" (
	"id" text PRIMARY KEY NOT NULL,
	"channel" text NOT NULL,
	"target" text NOT NULL,
	"message" text NOT NULL,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "notification"."processed_events" (
	"id" text PRIMARY KEY NOT NULL,
	"eventId" text NOT NULL,
	"eventName" text NOT NULL,
	"processedAt" timestamp (3) DEFAULT now() NOT NULL,
	CONSTRAINT "notification_processed_events_eventId_key" UNIQUE("eventId")
);
--> statement-breakpoint
CREATE TABLE "order"."order_items" (
	"id" text PRIMARY KEY NOT NULL,
	"orderId" text NOT NULL,
	"productId" text NOT NULL,
	"quantity" integer NOT NULL,
	"priceCents" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "order"."orders" (
	"id" text PRIMARY KEY NOT NULL,
	"customerId" text NOT NULL,
	"status" text DEFAULT 'PENDING' NOT NULL,
	"totalCents" integer NOT NULL,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL,
	"updatedAt" timestamp (3) NOT NULL
);
--> statement-breakpoint
ALTER TABLE "order"."order_items" ADD CONSTRAINT "order_items_orderId_orders_id_fk" FOREIGN KEY ("orderId") REFERENCES "order"."orders"("id") ON DELETE cascade ON UPDATE no action;
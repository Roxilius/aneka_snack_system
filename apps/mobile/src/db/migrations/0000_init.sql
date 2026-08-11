CREATE TABLE `products` (
	`id` text PRIMARY KEY NOT NULL,
	`sku` text NOT NULL,
	`name` text NOT NULL,
	`category_id` text NOT NULL,
	`category_name` text,
	`base_price` integer NOT NULL,
	`unit` text NOT NULL,
	`low_stock_threshold` integer DEFAULT 0 NOT NULL,
	`is_active` integer DEFAULT true NOT NULL,
	`synced` integer DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE TABLE `outbox` (
	`client_id` text PRIMARY KEY NOT NULL,
	`entity` text NOT NULL,
	`endpoint` text NOT NULL,
	`method` text NOT NULL,
	`idempotency_key` text NOT NULL,
	`payload` text NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	`attempts` integer DEFAULT 0 NOT NULL,
	`last_error` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `sync_meta` (
	`key` text PRIMARY KEY NOT NULL,
	`value` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `outlets` (
	`id` text PRIMARY KEY NOT NULL,
	`code` text,
	`name` text NOT NULL,
	`address` text NOT NULL,
	`city` text NOT NULL,
	`province_id` text NOT NULL,
	`province_name` text,
	`contact_person` text,
	`contact_phone` text,
	`latitude` real,
	`longitude` real,
	`status` text NOT NULL,
	`synced` integer DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE TABLE `outlet_product_prices` (
	`outlet_id` text NOT NULL,
	`product_id` text NOT NULL,
	`price` integer NOT NULL,
	`effective_from` text,
	PRIMARY KEY(`outlet_id`, `product_id`)
);
--> statement-breakpoint
CREATE TABLE `invoices` (
	`id` text PRIMARY KEY NOT NULL,
	`doc_no` text NOT NULL,
	`trip_id` text,
	`outlet_id` text,
	`outlet_name` text,
	`total_amount` integer NOT NULL,
	`paid_amount` integer DEFAULT 0 NOT NULL,
	`outstanding_amount` integer DEFAULT 0 NOT NULL,
	`status` text NOT NULL,
	`issued_at` text,
	`created_tz` text,
	`due_date` text,
	`items` text,
	`synced` integer DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE TABLE `receivables` (
	`outlet_id` text PRIMARY KEY NOT NULL,
	`outlet_name` text,
	`outstanding_invoice_count` integer DEFAULT 0 NOT NULL,
	`outstanding_amount` integer DEFAULT 0 NOT NULL,
	`credit_balance` integer DEFAULT 0 NOT NULL,
	`net_receivable` integer DEFAULT 0 NOT NULL,
	`oldest_due_date` text,
	`status` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `customer_credit_balances` (
	`outlet_id` text PRIMARY KEY NOT NULL,
	`balance` integer DEFAULT 0 NOT NULL,
	`last_updated_at` text
);
--> statement-breakpoint
CREATE TABLE `trips` (
	`id` text PRIMARY KEY NOT NULL,
	`route_id` text NOT NULL,
	`outlets_in_route` text NOT NULL,
	`status` text,
	`is_active` integer DEFAULT false NOT NULL,
	`synced` integer DEFAULT true NOT NULL
);

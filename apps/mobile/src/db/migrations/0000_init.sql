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
	`photo_trip_id` text,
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
	`price_code_id` text,
	`contact_person` text,
	`contact_phone` text,
	`latitude` real,
	`longitude` real,
	`status` text NOT NULL,
	`synced` integer DEFAULT true NOT NULL,
	`local_created_at` text
);
--> statement-breakpoint
CREATE TABLE `provinces` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `price_codes` (
	`id` text PRIMARY KEY NOT NULL,
	`code` text NOT NULL,
	`name` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `price_code_items` (
	`price_code_id` text NOT NULL,
	`product_id` text NOT NULL,
	`price` integer NOT NULL,
	PRIMARY KEY(`price_code_id`, `product_id`)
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
	`oldest_due_date` text,
	`status` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `trips` (
	`id` text PRIMARY KEY NOT NULL,
	`route_id` text NOT NULL,
	`route_name` text,
	`outlets_in_route` text NOT NULL,
	`sales_user_id` text,
	`sales_user_name` text,
	`van_location_id` text,
	`status` text,
	`planned_start_date` text,
	`planned_end_date` text,
	`actual_start_at` text,
	`actual_end_at` text,
	`notes` text,
	`created_tz` text,
	`is_active` integer DEFAULT false NOT NULL,
	`synced` integer DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE TABLE `trip_expenses` (
	`id` text PRIMARY KEY NOT NULL,
	`doc_no` text,
	`trip_id` text NOT NULL,
	`category` text NOT NULL,
	`amount` integer NOT NULL,
	`spent_at` text NOT NULL,
	`notes` text,
	`created_tz` text NOT NULL,
	`client_id` text,
	`synced` integer DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE TABLE `topup_requests` (
	`id` text PRIMARY KEY NOT NULL,
	`trip_id` text NOT NULL,
	`requested_by_user_id` text,
	`requested_by_user_name` text,
	`destination` text,
	`notes` text,
	`status` text NOT NULL,
	`reject_reason` text,
	`cargo_shipment_id` text,
	`requested_at` text NOT NULL,
	`items` text NOT NULL,
	`created_tz` text NOT NULL,
	`client_id` text,
	`synced` integer DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE TABLE `cargo_shipments` (
	`id` text PRIMARY KEY NOT NULL,
	`doc_no` text NOT NULL,
	`trip_id` text NOT NULL,
	`topup_request_id` text,
	`expedition` text,
	`tracking_no` text,
	`destination_city` text,
	`destination_loket` text,
	`shipped_at` text,
	`estimated_arrival_at` text,
	`total_weight_kg` real,
	`status` text NOT NULL,
	`notes` text,
	`items` text NOT NULL,
	`picked_at` text,
	`pickup_notes` text,
	`received_items` text,
	`created_tz` text NOT NULL,
	`synced` integer DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE TABLE `dashboard_cache` (
	`key` text PRIMARY KEY NOT NULL,
	`payload` text NOT NULL,
	`fetched_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `stock_balances` (
	`product_id` text NOT NULL,
	`location_id` text NOT NULL,
	`condition` text NOT NULL,
	`product_name` text,
	`location_name` text,
	`location_type` text,
	`qty` integer NOT NULL,
	`last_movement_at` text,
	PRIMARY KEY(`product_id`, `location_id`, `condition`)
);
--> statement-breakpoint
CREATE TABLE `activities` (
	`id` text PRIMARY KEY NOT NULL,
	`trip_id` text NOT NULL,
	`kind` text NOT NULL,
	`service_type` text NOT NULL,
	`outlet_id` text,
	`outlet_name` text,
	`sales_user_id` text NOT NULL,
	`sales_user_name` text,
	`status` text NOT NULL,
	`check_in_at` text NOT NULL,
	`check_in_lat` real,
	`check_in_lng` real,
	`completed_at` text,
	`canceled_at` text,
	`cancel_reason` text,
	`notes` text,
	`photos` text,
	`created_tz` text NOT NULL,
	`synced` integer DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE TABLE `stock_titips` (
	`id` text PRIMARY KEY NOT NULL,
	`trip_id` text NOT NULL,
	`source_location_id` text,
	`titip_location_id` text,
	`titip_place_name` text,
	`titiped_at` text NOT NULL,
	`notes` text,
	`status` text NOT NULL,
	`items` text NOT NULL,
	`created_tz` text NOT NULL,
	`client_id` text,
	`synced` integer DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE TABLE `quotations` (
	`id` text PRIMARY KEY NOT NULL,
	`doc_no` text NOT NULL,
	`activity_id` text,
	`outlet_id` text,
	`trip_id` text,
	`invoice_id` text,
	`status` text NOT NULL,
	`is_returned` integer DEFAULT false NOT NULL,
	`subtotal` integer DEFAULT 0 NOT NULL,
	`notes` text,
	`created_at` text,
	`items` text,
	`photo_urls` text,
	`created_tz` text NOT NULL,
	`synced` integer DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE TABLE `visit_drafts` (
	`activity_id` text NOT NULL,
	`step` text NOT NULL,
	`payload` text NOT NULL,
	`updated_at` text NOT NULL,
	PRIMARY KEY(`activity_id`, `step`)
);
--> statement-breakpoint
CREATE TABLE `visit_balances` (
	`activity_id` text NOT NULL,
	`quotation_id` text,
	`notes` text,
	`created_at` text,
	`created_tz` text NOT NULL,
	`return_items` text NOT NULL,
	`photo_urls` text,
	PRIMARY KEY(`activity_id`, `quotation_id`)
);
--> statement-breakpoint
CREATE TABLE `receipts` (
	`id` text PRIMARY KEY NOT NULL,
	`doc_no` text NOT NULL,
	`activity_id` text,
	`outlet_id` text,
	`trip_id` text,
	`total_amount` integer DEFAULT 0 NOT NULL,
	`cash_amount` integer DEFAULT 0 NOT NULL,
	`transfer_amount` integer DEFAULT 0 NOT NULL,
	`transfer_ref` text,
	`notes` text,
	`received_at` text,
	`created_tz` text NOT NULL,
	`status` text DEFAULT 'ACTIVE' NOT NULL,
	`allocations` text,
	`evidence_urls` text,
	`synced` integer DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE TABLE `swaps` (
	`id` text PRIMARY KEY NOT NULL,
	`quotation_id` text NOT NULL,
	`quotation_doc_no` text,
	`activity_id` text,
	`outlet_id` text,
	`trip_id` text,
	`notes` text,
	`created_at` text,
	`created_tz` text NOT NULL,
	`items` text,
	`photo_urls` text,
	`synced` integer DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE TABLE `foc_transactions` (
	`id` text PRIMARY KEY NOT NULL,
	`doc_no` text NOT NULL,
	`activity_id` text,
	`outlet_id` text,
	`trip_id` text,
	`is_walk_in` integer DEFAULT false NOT NULL,
	`reason` text NOT NULL,
	`total_value` integer DEFAULT 0 NOT NULL,
	`notes` text,
	`given_at` text,
	`created_tz` text NOT NULL,
	`items` text,
	`photo_urls` text,
	`synced` integer DEFAULT true NOT NULL
);

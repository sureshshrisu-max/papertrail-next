CREATE TABLE `history` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`order_reference` text NOT NULL,
	`type` text NOT NULL,
	`from_stage` text NOT NULL,
	`to_stage` text NOT NULL,
	`note` text,
	`actor` text NOT NULL,
	`at` text NOT NULL,
	FOREIGN KEY (`order_reference`) REFERENCES `orders`(`reference`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `history_order` ON `history` (`order_reference`);--> statement-breakpoint
CREATE TABLE `orders` (
	`reference` text PRIMARY KEY NOT NULL,
	`customer_name` text NOT NULL,
	`email` text NOT NULL,
	`service` text NOT NULL,
	`received_on` text NOT NULL,
	`stage` text NOT NULL,
	`stage_since` text NOT NULL,
	`needed_by` text,
	`held_from` text,
	`hold_reason` text,
	CONSTRAINT "known_stage" CHECK("orders"."stage" in ('RECEIVED', 'DOCS_CHECKED', 'SUBMITTED', 'ISSUED', 'DELIVERED', 'ON_HOLD')),
	CONSTRAINT "held_from_only_on_hold" CHECK(("orders"."stage" = 'ON_HOLD') = ("orders"."held_from" is not null))
);

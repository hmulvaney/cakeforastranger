ALTER TABLE orders ADD COLUMN origin TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE orders ADD COLUMN sender_place TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE orders ADD COLUMN note TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE orders ADD COLUMN sent_at INTEGER;
--> statement-breakpoint
ALTER TABLE orders ADD COLUMN held_by TEXT;
--> statement-breakpoint
ALTER TABLE orders ADD COLUMN hold_until INTEGER;
--> statement-breakpoint
ALTER TABLE orders ADD COLUMN kind TEXT NOT NULL DEFAULT 'win';
--> statement-breakpoint
CREATE INDEX reservations ON orders(held_by,hold_until);
--> statement-breakpoint
CREATE INDEX gifts ON orders(kind,hidden,owner,created);
--> statement-breakpoint
CREATE INDEX deliveries ON orders(baker,sent_at);
--> statement-breakpoint
CREATE TABLE limits (actor TEXT NOT NULL, bucket INTEGER NOT NULL, hits INTEGER NOT NULL DEFAULT 1, PRIMARY KEY (actor,bucket));
--> statement-breakpoint
CREATE INDEX old_limits ON limits(bucket);
--> statement-breakpoint
ALTER TABLE orders ADD COLUMN delivery TEXT;
--> statement-breakpoint
CREATE UNIQUE INDEX envelope ON orders(delivery);

CREATE TABLE orders (id TEXT PRIMARY KEY NOT NULL, owner TEXT NOT NULL, win TEXT NOT NULL, created INTEGER NOT NULL, baker TEXT, cake TEXT, thanked INTEGER DEFAULT 0 NOT NULL, hidden INTEGER DEFAULT 0 NOT NULL);
--> statement-breakpoint
CREATE INDEX inbox ON orders(owner,created);
--> statement-breakpoint
CREATE INDEX sent ON orders(baker,created);
--> statement-breakpoint
CREATE INDEX queue ON orders(hidden,baker,created);

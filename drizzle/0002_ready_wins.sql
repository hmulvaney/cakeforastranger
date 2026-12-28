CREATE INDEX ready_wins ON orders(coalesce(hold_until,0),created) WHERE hidden=0 AND baker IS NULL;

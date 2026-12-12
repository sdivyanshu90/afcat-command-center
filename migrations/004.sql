CREATE TABLE IF NOT EXISTS card_reviews (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  card_key TEXT NOT NULL,
  stage INTEGER NOT NULL CHECK(stage BETWEEN 0 AND 5),
  due_day TEXT NOT NULL,
  reviewed_day TEXT NOT NULL,
  PRIMARY KEY (user_id,card_key)
);

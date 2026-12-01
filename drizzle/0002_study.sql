CREATE TABLE IF NOT EXISTS mistake_notes (
  user_id TEXT NOT NULL REFERENCES users(id),
  question_id TEXT NOT NULL REFERENCES questions(id),
  reason TEXT NOT NULL,
  note TEXT NOT NULL,
  PRIMARY KEY (user_id, question_id)
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS revised_question_versions ON questions(version) WHERE version>1;
--> statement-breakpoint
-- The editorial log also covers revisions created before separate live/draft display.
CREATE VIEW IF NOT EXISTS retained_publications AS
WITH last_decision AS (
  SELECT q.id, (SELECT l.id FROM editorial_log l WHERE l.entity=q.id AND
    (l.action IN ('published','unpublished') OR (l.action='create' AND l.notes='published'))
    ORDER BY l.id DESC LIMIT 1) AS decision
  FROM questions q WHERE q.version>1 AND q.state NOT IN ('published','unpublished')
)
SELECT d.id, 1+(SELECT COUNT(*) FROM editorial_log e
  WHERE e.entity=d.id AND e.action='edit' AND e.id<d.decision) AS version
FROM last_decision d JOIN editorial_log l ON l.id=d.decision WHERE l.action<>'unpublished';
--> statement-breakpoint
CREATE VIEW IF NOT EXISTS published_questions AS
SELECT id,version,state,subject,topic,subtopic,difficulty,classification,body FROM questions WHERE state='published'
UNION ALL
SELECT r.id,r.version,'published',v.body->>'subject',v.body->>'topic',v.body->>'subtopic',
  v.body->>'difficulty',v.body->>'classification',v.body
FROM retained_publications r JOIN question_versions v ON v.question_id=r.id AND v.version=r.version;

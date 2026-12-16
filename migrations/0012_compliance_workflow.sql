-- Compliance catalog metadata, background check handling, and record review audit.

ALTER TABLE compliance_requirements ADD COLUMN instructions_url TEXT;
ALTER TABLE compliance_requirements ADD COLUMN requires_artifact INTEGER NOT NULL DEFAULT 1
    CHECK (requires_artifact IN (0, 1));
ALTER TABLE compliance_requirements ADD COLUMN requirement_type TEXT NOT NULL DEFAULT 'standard'
    CHECK (requirement_type IN ('standard', 'background_check'));
ALTER TABLE compliance_requirements ADD COLUMN updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP;

UPDATE compliance_requirements
SET requirement_type = 'background_check', requires_artifact = 0
WHERE LOWER(name) LIKE '%background%check%';

CREATE TABLE compliance_record_review_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    person_compliance_id INTEGER NOT NULL,
    reviewer_user_id INTEGER NOT NULL,
    decision TEXT NOT NULL CHECK (decision IN ('approved', 'rejected')),
    comments TEXT,
    decided_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (person_compliance_id) REFERENCES person_compliance(id),
    FOREIGN KEY (reviewer_user_id) REFERENCES users(id)
);
CREATE INDEX idx_compliance_record_review_history_record
    ON compliance_record_review_history(person_compliance_id);
CREATE INDEX idx_compliance_record_review_history_reviewer
    ON compliance_record_review_history(reviewer_user_id);

CREATE TRIGGER prevent_compliance_record_review_history_update
BEFORE UPDATE ON compliance_record_review_history
BEGIN
    SELECT RAISE(ABORT, 'Compliance record review history is append-only');
END;
CREATE TRIGGER prevent_compliance_record_review_history_delete
BEFORE DELETE ON compliance_record_review_history
BEGIN
    SELECT RAISE(ABORT, 'Compliance record review history is append-only');
END;

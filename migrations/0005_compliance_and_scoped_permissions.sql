-- 0005_compliance_and_scoped_permissions.sql
-- Season-specific compliance requirements, document versioning, approval audit,
-- and role-based permissions with explicit self/area/league scopes.
-- The existing person_compliance table was confirmed empty before this migration.

PRAGMA foreign_keys = OFF;
BEGIN TRANSACTION;

CREATE TABLE season_compliance_requirements (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    season_id INTEGER NOT NULL,
    requirement_id INTEGER NOT NULL,
    name TEXT NOT NULL,
    description TEXT,
    validity_months INTEGER,
    is_required INTEGER NOT NULL DEFAULT 1 CHECK (is_required IN (0, 1)),
    applies_to_all_roles INTEGER NOT NULL DEFAULT 1 CHECK (applies_to_all_roles IN (0, 1)),
    is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (season_id) REFERENCES seasons(id),
    FOREIGN KEY (requirement_id) REFERENCES compliance_requirements(id),
    UNIQUE (season_id, requirement_id)
);
CREATE INDEX idx_season_compliance_requirements_season
    ON season_compliance_requirements(season_id);
CREATE INDEX idx_season_compliance_requirements_requirement
    ON season_compliance_requirements(requirement_id);

CREATE TABLE season_compliance_requirement_roles (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    season_compliance_requirement_id INTEGER NOT NULL,
    volunteer_role TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (season_compliance_requirement_id)
        REFERENCES season_compliance_requirements(id) ON DELETE CASCADE,
    UNIQUE (season_compliance_requirement_id, volunteer_role)
);
CREATE INDEX idx_season_compliance_requirement_roles_requirement
    ON season_compliance_requirement_roles(season_compliance_requirement_id);

DROP TABLE person_compliance;

CREATE TABLE person_compliance (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    person_id INTEGER NOT NULL,
    season_compliance_requirement_id INTEGER NOT NULL,
    status TEXT NOT NULL DEFAULT 'missing'
        CHECK (status IN ('missing', 'pending', 'approved', 'rejected', 'expired')),
    expiration_date TEXT,
    notes TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (person_id) REFERENCES people(id),
    FOREIGN KEY (season_compliance_requirement_id)
        REFERENCES season_compliance_requirements(id),
    UNIQUE (person_id, season_compliance_requirement_id)
);
CREATE INDEX idx_person_compliance_person ON person_compliance(person_id);
CREATE INDEX idx_person_compliance_requirement
    ON person_compliance(season_compliance_requirement_id);

CREATE TABLE compliance_documents (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    person_compliance_id INTEGER NOT NULL,
    uploaded_by_user_id INTEGER NOT NULL,
    storage_key TEXT NOT NULL UNIQUE,
    original_filename TEXT NOT NULL,
    content_type TEXT,
    size_bytes INTEGER,
    status TEXT NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'approved', 'rejected', 'superseded')),
    uploaded_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    submitted_at TEXT,
    supersedes_document_id INTEGER,
    is_current INTEGER NOT NULL DEFAULT 1 CHECK (is_current IN (0, 1)),
    FOREIGN KEY (person_compliance_id) REFERENCES person_compliance(id),
    FOREIGN KEY (uploaded_by_user_id) REFERENCES users(id),
    FOREIGN KEY (supersedes_document_id) REFERENCES compliance_documents(id)
);
CREATE INDEX idx_compliance_documents_record
    ON compliance_documents(person_compliance_id);
CREATE INDEX idx_compliance_documents_status ON compliance_documents(status);
CREATE INDEX idx_compliance_documents_uploader
    ON compliance_documents(uploaded_by_user_id);

CREATE TABLE compliance_approval_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    document_id INTEGER NOT NULL,
    reviewer_user_id INTEGER NOT NULL,
    decision TEXT NOT NULL CHECK (decision IN ('approved', 'rejected')),
    comments TEXT,
    decided_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (document_id) REFERENCES compliance_documents(id),
    FOREIGN KEY (reviewer_user_id) REFERENCES users(id)
);
CREATE INDEX idx_compliance_approval_history_document
    ON compliance_approval_history(document_id);
CREATE INDEX idx_compliance_approval_history_reviewer
    ON compliance_approval_history(reviewer_user_id);

CREATE TRIGGER prevent_compliance_approval_history_update
BEFORE UPDATE ON compliance_approval_history
BEGIN
    SELECT RAISE(ABORT, 'Compliance approval history is append-only');
END;
CREATE TRIGGER prevent_compliance_approval_history_delete
BEFORE DELETE ON compliance_approval_history
BEGIN
    SELECT RAISE(ABORT, 'Compliance approval history is append-only');
END;

CREATE TABLE permission_definitions (
    permission_key TEXT PRIMARY KEY,
    description TEXT NOT NULL
);
INSERT INTO permission_definitions (permission_key, description) VALUES
    ('compliance.view', 'View compliance records and documents'),
    ('compliance.upload', 'Upload and submit compliance documents'),
    ('compliance.approve', 'Approve or reject submitted compliance documents'),
    ('compliance.manage_requirements', 'Manage compliance requirement definitions and season assignments');

CREATE TABLE role_permissions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    role TEXT NOT NULL,
    permission_key TEXT NOT NULL,
    scope TEXT NOT NULL CHECK (scope IN ('self', 'area', 'league')),
    assigned_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (permission_key) REFERENCES permission_definitions(permission_key),
    UNIQUE (role, permission_key, scope)
);
CREATE INDEX idx_role_permissions_role ON role_permissions(role);
CREATE INDEX idx_role_permissions_permission ON role_permissions(permission_key);

INSERT INTO role_permissions (role, permission_key, scope) VALUES
    ('person', 'compliance.view', 'self'),
    ('person', 'compliance.upload', 'self'),
    ('area_rep', 'compliance.view', 'self'),
    ('area_rep', 'compliance.upload', 'self'),
    ('area_rep', 'compliance.view', 'area'),
    ('area_rep', 'compliance.upload', 'area'),
    ('league_officer', 'compliance.view', 'league'),
    ('league_officer', 'compliance.upload', 'league'),
    ('league_officer', 'compliance.approve', 'league'),
    ('league_officer', 'compliance.manage_requirements', 'league');

COMMIT;
PRAGMA foreign_keys = ON;

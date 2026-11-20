
-- JCP Portal: Redesign coach-specific records into a shared People structure.
-- Existing coach, assignment, compliance, and schedule-request tables are empty.
-- Seasons, divisions, areas, and teams are preserved.

-- -----------------------------------------------------
-- 1. Remove the empty coach-specific tables
-- -----------------------------------------------------

DROP TABLE IF EXISTS schedule_requests;
DROP TABLE IF EXISTS coach_compliance;
DROP TABLE IF EXISTS coach_team_assignments;
DROP TABLE IF EXISTS coaches;

-- -----------------------------------------------------
-- 2. Permanent People directory
-- -----------------------------------------------------

CREATE TABLE people (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    first_name TEXT NOT NULL,
    last_name TEXT NOT NULL,
    email TEXT,
    phone TEXT,
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX idx_people_email
ON people(LOWER(email))
WHERE email IS NOT NULL AND email != '';

CREATE INDEX idx_people_name
ON people(last_name, first_name);

CREATE INDEX idx_people_active
ON people(is_active);

-- -----------------------------------------------------
-- 3. Login accounts
-- A person can have one portal login account.
-- Authentication provider will be selected later.
-- -----------------------------------------------------

CREATE TABLE users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    person_id INTEGER NOT NULL UNIQUE,
    email TEXT NOT NULL UNIQUE,
    auth_provider TEXT NOT NULL,
    auth_subject TEXT NOT NULL,
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (person_id) REFERENCES people(id),
    UNIQUE (auth_provider, auth_subject)
);

CREATE INDEX idx_users_person
ON users(person_id);

-- -----------------------------------------------------
-- 4. User permissions
-- These are portal access permissions, not volunteer roles.
-- Coaching and Area Rep roles are stored separately.
-- -----------------------------------------------------

CREATE TABLE user_roles (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    role TEXT NOT NULL,
    assigned_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    assigned_by_user_id INTEGER,

    FOREIGN KEY (user_id) REFERENCES users(id),
    FOREIGN KEY (assigned_by_user_id) REFERENCES users(id),

    UNIQUE (user_id, role)
);

CREATE INDEX idx_user_roles_user
ON user_roles(user_id);

-- -----------------------------------------------------
-- 5. Team assignments
-- One person can coach multiple teams, including teams
-- in the same division. Each assignment has its own role.
-- -----------------------------------------------------

CREATE TABLE person_team_assignments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    person_id INTEGER NOT NULL,
    team_id INTEGER NOT NULL,
    role TEXT NOT NULL,
    is_active INTEGER NOT NULL DEFAULT 1,
    assigned_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (person_id) REFERENCES people(id),
    FOREIGN KEY (team_id) REFERENCES teams(id),

    UNIQUE (person_id, team_id, role)
);

CREATE INDEX idx_person_assignments_person
ON person_team_assignments(person_id);

CREATE INDEX idx_person_assignments_team
ON person_team_assignments(team_id);

-- -----------------------------------------------------
-- 6. Area Representative assignments
-- One Area per person per season.
-- A person can change Areas in a future season.
-- Multiple people can represent the same Area.
-- -----------------------------------------------------

CREATE TABLE person_area_assignments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    person_id INTEGER NOT NULL,
    area_id INTEGER NOT NULL,
    season_id INTEGER NOT NULL,
    is_active INTEGER NOT NULL DEFAULT 1,
    assigned_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (person_id) REFERENCES people(id),
    FOREIGN KEY (area_id) REFERENCES areas(id),
    FOREIGN KEY (season_id) REFERENCES seasons(id),

    UNIQUE (person_id, season_id)
);

CREATE INDEX idx_person_area_person
ON person_area_assignments(person_id);

CREATE INDEX idx_person_area_area
ON person_area_assignments(area_id);

CREATE INDEX idx_person_area_season
ON person_area_assignments(season_id);

-- -----------------------------------------------------
-- 7. Person compliance
-- Compliance reviewers are linked to user accounts.
-- -----------------------------------------------------

CREATE TABLE person_compliance (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    person_id INTEGER NOT NULL,
    requirement_id INTEGER NOT NULL,
    season_id INTEGER NOT NULL,
    status TEXT NOT NULL DEFAULT 'missing',
    submitted_at TEXT,
    expiration_date TEXT,
    reviewed_by_user_id INTEGER,
    reviewed_at TEXT,
    notes TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (person_id) REFERENCES people(id),
    FOREIGN KEY (requirement_id) REFERENCES compliance_requirements(id),
    FOREIGN KEY (season_id) REFERENCES seasons(id),
    FOREIGN KEY (reviewed_by_user_id) REFERENCES users(id),

    UNIQUE (person_id, requirement_id, season_id)
);

CREATE INDEX idx_person_compliance_person
ON person_compliance(person_id);

CREATE INDEX idx_person_compliance_season
ON person_compliance(season_id);

-- -----------------------------------------------------
-- 8. Schedule requests
-- Submitted by now references a person rather than
-- a coach-specific profile.
-- -----------------------------------------------------

CREATE TABLE schedule_requests (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    team_id INTEGER NOT NULL,
    season_id INTEGER NOT NULL,
    submitted_by_person_id INTEGER NOT NULL,
    request_type TEXT NOT NULL,
    requested_date TEXT,
    start_time TEXT,
    end_time TEXT,
    description TEXT,
    priority TEXT NOT NULL DEFAULT 'normal',
    status TEXT NOT NULL DEFAULT 'submitted',
    admin_notes TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (team_id) REFERENCES teams(id),
    FOREIGN KEY (season_id) REFERENCES seasons(id),
    FOREIGN KEY (submitted_by_person_id) REFERENCES people(id)
);

CREATE INDEX idx_schedule_requests_team
ON schedule_requests(team_id);

CREATE INDEX idx_schedule_requests_season
ON schedule_requests(season_id);

CREATE INDEX idx_schedule_requests_submitter
ON schedule_requests(submitted_by_person_id);

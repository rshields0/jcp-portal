-- 0008: Finalize season teams, team positions, and volunteer roles.
-- Team identity: Season + Area + Division + Team Name.
-- Volunteer roles are season-specific and independent of team assignments.
-- Team positions are Head Coach and Assistant Coach.
-- Preserves existing team and assignment IDs/data; local migration only.

PRAGMA foreign_keys = OFF;
BEGIN TRANSACTION;

-- 1. Rebuild teams: require Area and enforce season/division association.
CREATE TABLE teams_new (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    season_id INTEGER NOT NULL,
    area_id INTEGER NOT NULL,
    division_id INTEGER NOT NULL,
    name TEXT NOT NULL,
    is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (season_id) REFERENCES seasons(id),
    FOREIGN KEY (area_id) REFERENCES areas(id),
    FOREIGN KEY (season_id, division_id)
        REFERENCES season_divisions(season_id, division_id),
    UNIQUE (season_id, area_id, division_id, name)
);

INSERT INTO teams_new (id, season_id, area_id, division_id, name, is_active, created_at)
SELECT id, season_id, area_id, division_id, name, is_active, created_at
FROM teams;

DROP TABLE teams;
ALTER TABLE teams_new RENAME TO teams;

CREATE INDEX idx_teams_season ON teams(season_id);
CREATE INDEX idx_teams_area ON teams(area_id);
CREATE INDEX idx_teams_division ON teams(division_id);
CREATE INDEX idx_teams_season_area_division
    ON teams(season_id, area_id, division_id);

CREATE TRIGGER validate_team_season_division_insert
BEFORE INSERT ON teams
WHEN NOT EXISTS (
    SELECT 1 FROM season_divisions
    WHERE season_id = NEW.season_id
      AND division_id = NEW.division_id
      AND is_active = 1
)
BEGIN
    SELECT RAISE(ABORT, 'Division is not active for the selected season');
END;

CREATE TRIGGER validate_team_season_division_update
BEFORE UPDATE OF season_id, division_id ON teams
WHEN NOT EXISTS (
    SELECT 1 FROM season_divisions
    WHERE season_id = NEW.season_id
      AND division_id = NEW.division_id
      AND is_active = 1
)
BEGIN
    SELECT RAISE(ABORT, 'Division is not active for the selected season');
END;

CREATE TRIGGER prevent_used_season_division_deactivation
BEFORE UPDATE OF is_active ON season_divisions
WHEN NEW.is_active = 0
 AND EXISTS (
    SELECT 1 FROM teams
    WHERE season_id = OLD.season_id
      AND division_id = OLD.division_id
 )
BEGIN
    SELECT RAISE(ABORT, 'Cannot deactivate a division that has teams');
END;

-- 2. Rebuild team assignments. Inactive assignments remain as history.
CREATE TABLE person_team_assignments_new (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    person_id INTEGER NOT NULL,
    team_id INTEGER NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('Head Coach', 'Assistant Coach')),
    is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
    assigned_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (person_id) REFERENCES people(id),
    FOREIGN KEY (team_id) REFERENCES teams(id)
);

INSERT INTO person_team_assignments_new
    (id, person_id, team_id, role, is_active, assigned_at)
SELECT id, person_id, team_id, role, is_active, assigned_at
FROM person_team_assignments;

DROP TABLE person_team_assignments;
ALTER TABLE person_team_assignments_new RENAME TO person_team_assignments;

CREATE INDEX idx_person_assignments_person
    ON person_team_assignments(person_id);
CREATE INDEX idx_person_assignments_team
    ON person_team_assignments(team_id);
CREATE UNIQUE INDEX idx_person_team_one_active_position
    ON person_team_assignments(person_id, team_id)
    WHERE is_active = 1;
CREATE UNIQUE INDEX idx_team_one_active_head_coach
    ON person_team_assignments(team_id)
    WHERE is_active = 1 AND role = 'Head Coach';

-- 3. Controlled volunteer-role catalog.
CREATE TABLE volunteer_roles (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    code TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL UNIQUE,
    description TEXT,
    is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO volunteer_roles (code, name, description, sort_order) VALUES
    ('coach', 'Coach', 'Volunteer serving in a coaching capacity.', 1),
    ('area_rep', 'Area Rep', 'Volunteer representing an Area for a season.', 2),
    ('referee', 'Referee', 'Volunteer serving as a referee.', 3);

-- 4. Season-specific volunteer-role assignments.
-- A person may hold multiple roles in a season; no team assignment is required.
CREATE TABLE person_season_roles (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    person_id INTEGER NOT NULL,
    season_id INTEGER NOT NULL,
    volunteer_role_id INTEGER NOT NULL,
    is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
    assigned_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    assigned_by_user_id INTEGER,
    FOREIGN KEY (person_id) REFERENCES people(id),
    FOREIGN KEY (season_id) REFERENCES seasons(id),
    FOREIGN KEY (volunteer_role_id) REFERENCES volunteer_roles(id),
    FOREIGN KEY (assigned_by_user_id) REFERENCES users(id),
    UNIQUE (person_id, season_id, volunteer_role_id)
);

CREATE INDEX idx_person_season_roles_person
    ON person_season_roles(person_id);
CREATE INDEX idx_person_season_roles_season
    ON person_season_roles(season_id);
CREATE INDEX idx_person_season_roles_role
    ON person_season_roles(volunteer_role_id);

-- person_season_roles records Area Rep as a volunteer role.
-- person_area_assignments continues to record the Area represented.
-- The application should maintain both rows together transactionally.

COMMIT;
PRAGMA foreign_keys = ON;

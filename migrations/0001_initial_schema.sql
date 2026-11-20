
-- ==========================================
-- JCP SOCCER PORTAL
-- Initial Database Schema
-- ==========================================

-- SEASONS
CREATE TABLE seasons (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE,
    start_date TEXT,
    end_date TEXT,
    is_active INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- COACHES
CREATE TABLE coaches (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    first_name TEXT NOT NULL,
    last_name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    phone TEXT,
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- DIVISIONS
CREATE TABLE divisions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    season_id INTEGER NOT NULL,
    name TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (season_id) REFERENCES seasons(id),
    UNIQUE (season_id, name)
);

-- TEAMS
CREATE TABLE teams (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    season_id INTEGER NOT NULL,
    division_id INTEGER NOT NULL,
    name TEXT NOT NULL,
    area TEXT,
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (season_id) REFERENCES seasons(id),
    FOREIGN KEY (division_id) REFERENCES divisions(id),
    UNIQUE (season_id, division_id, name)
);

-- COACH TEAM ASSIGNMENTS
CREATE TABLE coach_team_assignments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    coach_id INTEGER NOT NULL,
    team_id INTEGER NOT NULL,
    role TEXT NOT NULL,
    is_active INTEGER NOT NULL DEFAULT 1,
    assigned_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (coach_id) REFERENCES coaches(id),
    FOREIGN KEY (team_id) REFERENCES teams(id),
    UNIQUE (coach_id, team_id, role)
);

-- COMPLIANCE REQUIREMENTS
CREATE TABLE compliance_requirements (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    description TEXT,
    validity_months INTEGER,
    is_required INTEGER NOT NULL DEFAULT 1,
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- COACH COMPLIANCE RECORDS
CREATE TABLE coach_compliance (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    coach_id INTEGER NOT NULL,
    requirement_id INTEGER NOT NULL,
    season_id INTEGER NOT NULL,
    status TEXT NOT NULL DEFAULT 'missing',
    submitted_at TEXT,
    expiration_date TEXT,
    reviewed_by INTEGER,
    reviewed_at TEXT,
    notes TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (coach_id) REFERENCES coaches(id),
    FOREIGN KEY (requirement_id) REFERENCES compliance_requirements(id),
    FOREIGN KEY (season_id) REFERENCES seasons(id),
    FOREIGN KEY (reviewed_by) REFERENCES coaches(id),
    UNIQUE (coach_id, requirement_id, season_id)
);

-- SCHEDULE REQUESTS
CREATE TABLE schedule_requests (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    team_id INTEGER NOT NULL,
    season_id INTEGER NOT NULL,
    submitted_by INTEGER NOT NULL,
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
    FOREIGN KEY (submitted_by) REFERENCES coaches(id)
);

-- INDEXES FOR COMMON LOOKUPS
CREATE INDEX idx_coaches_email ON coaches(email);
CREATE INDEX idx_teams_season ON teams(season_id);
CREATE INDEX idx_assignments_coach ON coach_team_assignments(coach_id);
CREATE INDEX idx_assignments_team ON coach_team_assignments(team_id);
CREATE INDEX idx_compliance_coach ON coach_compliance(coach_id);
CREATE INDEX idx_compliance_season ON coach_compliance(season_id);
CREATE INDEX idx_schedule_season ON schedule_requests(season_id);
CREATE INDEX idx_schedule_team ON schedule_requests(team_id);

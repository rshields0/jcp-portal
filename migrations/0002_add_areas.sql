
-- Create permanent league-wide Areas
CREATE TABLE areas (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE,
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Connect existing and future teams to an Area
-- Keep the old text-based area column temporarily
ALTER TABLE teams
ADD COLUMN area_id INTEGER REFERENCES areas(id);

-- Index for looking up teams by Area
CREATE INDEX idx_teams_area ON teams(area_id);

-- Index for finding active Areas
CREATE INDEX idx_areas_active ON areas(is_active);

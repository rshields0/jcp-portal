
-- Replace the old season-specific divisions table
-- with a permanent league-wide division list.

DROP TABLE divisions;

CREATE TABLE divisions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE,
    is_active INTEGER NOT NULL DEFAULT 1,
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Identify which divisions are offered in each season.
CREATE TABLE season_divisions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    season_id INTEGER NOT NULL,
    division_id INTEGER NOT NULL,
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (season_id) REFERENCES seasons(id),
    FOREIGN KEY (division_id) REFERENCES divisions(id),
    UNIQUE (season_id, division_id)
);

-- Add the four standard JCP divisions.
INSERT INTO divisions (name, sort_order) VALUES
    ('Varsity', 1),
    ('JV', 2),
    ('Minors', 3),
    ('Minors Girls', 4),
    ('Peewee', 5);

-- Make all four divisions available in existing seasons.
INSERT INTO season_divisions (season_id, division_id)
SELECT seasons.id, divisions.id
FROM seasons
CROSS JOIN divisions;

-- Helpful indexes.
CREATE INDEX idx_season_divisions_season
ON season_divisions(season_id);

CREATE INDEX idx_season_divisions_division
ON season_divisions(division_id);


-- JCP Portal: Team blackout dates
-- Blackouts take effect immediately when entered.
-- NULL start/end times represent an all-day blackout.

CREATE TABLE team_blackouts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,

    team_id INTEGER NOT NULL,
    season_id INTEGER NOT NULL,

    blackout_date TEXT NOT NULL,
    start_time TEXT,
    end_time TEXT,

    description TEXT,

    entered_by_person_id INTEGER NOT NULL,

    -- Snapshot of the role used when the blackout was entered.
    -- This allows permissions to distinguish coach, Area Rep,
    -- and League Officer entries.
    entered_by_role TEXT NOT NULL
        CHECK (
            entered_by_role IN (
                'head_coach',
                'assistant_coach',
                'area_rep',
                'league_officer'
            )
        ),

    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (team_id) REFERENCES teams(id),
    FOREIGN KEY (season_id) REFERENCES seasons(id),
    FOREIGN KEY (entered_by_person_id) REFERENCES people(id),

    -- Both times must be supplied, or neither.
    CHECK (
        (start_time IS NULL AND end_time IS NULL)
        OR
        (start_time IS NOT NULL AND end_time IS NOT NULL)
    ),

    -- Times use HH:MM 24-hour format.
    CHECK (
        start_time IS NULL
        OR (
            length(start_time) = 5
            AND length(end_time) = 5
            AND start_time < end_time
        )
    )
);

CREATE INDEX idx_team_blackouts_team
ON team_blackouts(team_id);

CREATE INDEX idx_team_blackouts_season
ON team_blackouts(season_id);

CREATE INDEX idx_team_blackouts_date
ON team_blackouts(blackout_date);

CREATE INDEX idx_team_blackouts_entered_by
ON team_blackouts(entered_by_person_id);

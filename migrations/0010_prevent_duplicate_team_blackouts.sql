-- Prevent more than one blackout for the same team on the same date.
-- Triggers allow pre-existing duplicate rows to remain while rejecting new ones.

CREATE TRIGGER prevent_duplicate_team_blackout_insert
BEFORE INSERT ON team_blackouts
WHEN EXISTS (
    SELECT 1
    FROM team_blackouts
    WHERE team_id = NEW.team_id
      AND blackout_date = NEW.blackout_date
)
BEGIN
    SELECT RAISE(ABORT, 'DUPLICATE_TEAM_BLACKOUT');
END;

CREATE TRIGGER prevent_duplicate_team_blackout_update
BEFORE UPDATE OF team_id, blackout_date ON team_blackouts
WHEN (NEW.team_id <> OLD.team_id OR NEW.blackout_date <> OLD.blackout_date)
 AND EXISTS (
    SELECT 1
    FROM team_blackouts
    WHERE team_id = NEW.team_id
      AND blackout_date = NEW.blackout_date
      AND id <> OLD.id
)
BEGIN
    SELECT RAISE(ABORT, 'DUPLICATE_TEAM_BLACKOUT');
END;

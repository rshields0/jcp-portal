-- Starter catalog requested for the first season setup.

INSERT INTO compliance_requirements (name, description, requires_artifact, requirement_type)
SELECT 'Sex Abuse Prevention Training', NULL, 1, 'standard'
WHERE NOT EXISTS (
    SELECT 1 FROM compliance_requirements WHERE LOWER(name) = LOWER('Sex Abuse Prevention Training')
);

INSERT INTO compliance_requirements (name, description, requires_artifact, requirement_type)
SELECT 'Background Check', NULL, 0, 'background_check'
WHERE NOT EXISTS (
    SELECT 1 FROM compliance_requirements WHERE LOWER(name) = LOWER('Background Check')
);

INSERT INTO compliance_requirements (name, description, requires_artifact, requirement_type)
SELECT 'Concussion Training', NULL, 1, 'standard'
WHERE NOT EXISTS (
    SELECT 1 FROM compliance_requirements WHERE LOWER(name) = LOWER('Concussion Training')
);

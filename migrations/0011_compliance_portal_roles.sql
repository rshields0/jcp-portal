-- Persistent compliance portal roles and league-wide compliance permissions.

INSERT OR IGNORE INTO role_permissions (role, permission_key, scope) VALUES
    ('compliance_reviewer', 'compliance.view', 'league'),
    ('compliance_reviewer', 'compliance.approve', 'league'),
    ('compliance_admin', 'compliance.view', 'league'),
    ('compliance_admin', 'compliance.approve', 'league'),
    ('compliance_admin', 'compliance.manage_requirements', 'league');

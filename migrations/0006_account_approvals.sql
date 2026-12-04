-- Track JCP Portal registrations and officer approval decisions.

CREATE TABLE account_approvals (
    id INTEGER PRIMARY KEY AUTOINCREMENT,

    -- Better Auth user ID
    auth_user_id TEXT NOT NULL UNIQUE,

    registration_name TEXT NOT NULL,
    registration_email TEXT NOT NULL,

    status TEXT NOT NULL DEFAULT 'pending_approval'
        CHECK (
            status IN (
                'pending_approval',
                'approved',
                'rejected',
                'suspended'
            )
        ),

    -- JCP person record selected or created during approval
    person_id INTEGER
        REFERENCES people(id),

    -- Officer who reviewed the registration
    reviewed_by_user_id INTEGER
        REFERENCES users(id),

    reviewed_at TEXT,

    rejection_reason TEXT,

    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_account_approvals_status
    ON account_approvals(status);

CREATE INDEX idx_account_approvals_email
    ON account_approvals(registration_email);
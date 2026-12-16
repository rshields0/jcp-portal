# JCP Soccer Portal — Codex Instructions

These instructions apply to all work in this repository.

## Project overview
JCP Soccer Portal is a custom coach and league-administration application for the JCP Soccer League. It provides coach tools, compliance tracking, Area Representative tools, and league administration.

## Technology stack
- React + TypeScript
- Cloudflare Workers and Workers Assets
- Cloudflare D1; R2 may be used for file storage
- Better Auth
- Resend for transactional email
- Vite and Wrangler

Use the existing architecture and conventions. Inspect relevant code, types, migrations, and API routes before changing them.

## Working method
1. Inspect existing implementation before proposing or making changes.
2. Prefer focused changes; avoid unrelated refactoring.
3. For multi-file or architectural work, explain the approach and affected files first.
4. Preserve decisions in `DECISIONS.md`.
5. Update `PROJECT_STATUS.md` and `DECISIONS.md` when meaningful status or decisions change.
6. Run `npm run build` after code changes and report the actual result. Run relevant tests if available.
7. Summarize changed files, behavior, checks, and remaining risks.
8. Ask one focused question when a requirement is materially ambiguous; do not silently guess.

## Approval boundaries — mandatory
Do not do any of the following without explicit user approval for that specific action:
- Deploy to Cloudflare or another remote environment.
- Apply migrations to remote/production D1.
- Modify production data or settings.
- Change DNS, domain, email-provider, or Cloudflare account configuration.
- Commit, push, merge, or publish GitHub changes.
- Add, remove, or rotate production secrets.
- Make major architectural changes or add substantial dependencies.

Local development, local builds, tests, and local D1 migrations are permitted when relevant. Identify whether database commands target local or remote resources before running them.

## Security
- Never print, copy into documentation, or commit `.dev.vars`, API keys, tokens, passwords, or secrets.
- Do not weaken authentication, account approval, authorization, or role checks to make a feature work.
- Enforce authorization in Worker/API handlers. UI visibility is not a security boundary.
- Validate server-side inputs, IDs, dates, times, and ownership/assignment scope.
- Avoid exposing unnecessary personal information in API responses or logs.

## Authentication and accounts
- The application uses Better Auth.
- New registrations require approval.
- The initial league administrator is bootstrapped manually as an approved user during setup.
- Do not weaken the normal approval process for other users.
- Preserve existing approval and session behavior unless a task explicitly calls for a reviewed change.

## Roles and permissions
Current role identifiers include `person`, `head_coach`, `assistant_coach`, `area_rep`, `league_officer`, `compliance_reviewer`, and `compliance_admin`.

A person may have multiple roles and multiple team assignments, including multiple teams in the same division. A person may also have Area Representative assignments. Do not assume one person equals one role or one team.

Home-page card visibility:
- Coach Portal: `head_coach` OR `assistant_coach`.
- Area Rep Portal: `area_rep`.
- League Officer Portal: `league_officer`.
- Compliance Portal: approved members can view their own requirements; reviewers receive league-wide review access; Compliance Admins manage requirements.
- Users with multiple roles see all matching cards.
- An Area Rep assignment alone does not replace the explicit `area_rep` role for card visibility.

Verify server-side access separately from UI visibility.

## Seasons and data retention
- Retain multiple seasons (for example, 2026, 2027, 2028).
- Do not overwrite or discard prior-season records during season rollover.
- Scope assignments, permissions, and season-specific operations to the correct season.
- Prefer a shared person profile (`people`) rather than coach-only identities.

## Team Blackouts — established requirements
- Head Coaches and Assistant Coaches can submit blackouts for teams to which they are actively assigned.
- Area Reps can submit blackouts for any team in areas assigned to them for the relevant season.
- League Officers can enter blackouts for any team.
- Approved users without relevant roles/assignments have no blackout access.
- All-day blackouts have both start and end times NULL; timed blackouts provide both.
- Entries take effect immediately; no approval workflow is required.
- Record the entering person and role.
- Editing/deletion permissions:
  - Head/Assistant Coaches can edit/delete each other's entries for their team.
  - Area Reps can edit/delete coach entries and other Area Rep entries for the same area and season.
  - Area Reps cannot modify League Officer entries.
  - Coaches cannot modify Area Rep or League Officer entries.
  - League Officers can modify any entry.
- Enforce all permissions in the Worker/API, not only in React.

## Local development
Known Windows project path: `C:\Users\roger\Projects\jcp-portal`

Common commands:
```powershell
npm install
npm run dev
npm run build
```

The local Vite server has previously used `http://localhost:5173/`. The D1 database is named `jcp-portal-db`, with Worker binding `jcp_portal_db`. Confirm current Wrangler configuration and migrations before database commands.

## Coding preferences
- Keep explanations practical and clear.
- Prefer complete, reviewable implementations over pseudocode.
- Avoid unrelated changes and unnecessary dependencies.
- Follow existing TypeScript and Worker patterns.
- Never claim a build, test, migration, or deployment succeeded unless it was actually run and checked.

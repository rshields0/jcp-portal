# JCP Soccer Portal — Project Status

_Last updated: 2026-12-16. Verify against the current repository before relying on this snapshot._

## Purpose
Build a low-cost JCP Soccer League coach and administration portal, preferably hosted on Cloudflare, with TeamSideline serving as an input/source layer where practical. The goal is to reduce reliance on TeamSideline Workflow while supporting league-specific processes.

## Technology and environment
- React + TypeScript
- Cloudflare Workers / Workers Assets with Vite
- Cloudflare D1 database: `jcp-portal-db`
- D1 binding: `jcp_portal_db`
- Better Auth
- Resend transactional email
- Wrangler
- GitHub repository: `https://github.com/rshields0/jcp-portal.git`
- Primary branch: `main`
- Known local Windows path: `C:\Users\roger\Projects\jcp-portal`

Confirm actual versions and configuration in the repository; chat history may be stale.

## Previously implemented or established
These items were reported during development. Verify current code and local database state before relying on them:
- React/TypeScript + Cloudflare project scaffold created.
- D1 database and binding created.
- Initial schema and subsequent migrations through `0013` were applied locally.
- Better Auth CLI/schema inspection was performed.
- Resend setup was initiated for `mail.jcpsoccer.org`, sender `JCP Soccer <noreply@mail.jcpsoccer.org>`.
- Multi-season data retention is a core requirement.
- Shared `people` profile model is preferred over coach-only identities.
- A person can have multiple roles and multiple assignments.
- Separate Coach, Area Rep, and League Officer portal areas exist.
- Coach Portal has a Team Blackouts navigation area.
- Area Rep Portal has its own Team Blackouts navigation area.
- League Officer Portal has a Team Blackouts section with dynamic Area, Division, and Team filters for existing entries and multi-team creation, plus CSV export of the filtered entries.
- League Officers can approve or reject verified pending registrations; rejection stores the optional reason and reviewer audit fields.
- Compliance Admin and Compliance Reviewer roles can be assigned to linked logins by League Officers in the People Directory.
- The Compliance Portal supports a shared requirement catalog, season-specific role applicability, personal submissions, league-wide review, background check expiration recording, and document storage in local R2.
- User completed end-to-end local Compliance workflow testing and reported that setup, role applicability, submissions, review decisions, and background check handling worked as expected.
- Coach and Area Rep blackout screens support list/calendar views, and Area Reps can apply entries to one or more assigned teams.
- Migrations `0009_create_team_blackouts.sql` and `0010_prevent_duplicate_team_blackouts.sql` were created and applied locally.
- Local development has run at `http://localhost:5173/`.
- `npm run build` is the standard build check.
- Do not assume production deployment has occurred.

## Database and migration notes
Known migration filenames include:
- `0001_initial_schema.sql`
- `0002_add_areas.sql`
- `0003_redesign_divisions.sql`
- `0004_redesign_people.sql`
- `0005_compliance_and_scoped_permissions.sql`
- `0006_account_approvals.sql`
- `0007_add_better_auth_tables.sql`
- `0008_team_and_volunteer_roles.sql`
- `0009_create_team_blackouts.sql`
- `0010_prevent_duplicate_team_blackouts.sql`
- `0011_compliance_portal_roles.sql`
- `0012_compliance_workflow.sql`
- `0013_seed_compliance_catalog.sql`

There may be additional migrations. The `migrations` directory and local D1 state are authoritative.

Migrations `0012_compliance_workflow.sql` and `0013_seed_compliance_catalog.sql` were applied to local D1. The `COMPLIANCE_DOCUMENTS` R2 binding is configured for local development; create the remote bucket before deploying.

The Team Blackouts table was described as storing team, season, date, optional start/end times, description, entering person, entering role, and timestamps, with constraints and indexes. Inspect the actual migration before changing its schema.

## Current feature requirements

### Home-page portal cards
- Coach Portal visible only to `head_coach` or `assistant_coach`.
- Area Rep Portal visible only to `area_rep`.
- League Officer Portal visible only to `league_officer`.
- Users with multiple roles see all matching cards.
- An Area Rep assignment without the explicit `area_rep` role does not independently show the Area Rep card.
- These UI rules do not replace API authorization.

### Team Blackouts
- Head Coaches and Assistant Coaches can submit for teams actively assigned to them.
- Area Reps can submit for any team in their assigned areas for the relevant season.
- League Officers can submit for any team.
- Approved users without relevant roles/assignments have no blackout access.
- All-day entries use NULL start and end times; timed entries specify both.
- Entries take effect immediately; no approval is required.
- Store the entering person and role.
- Apply the edit/delete permission matrix in `AGENTS.md`.
- Prevent more than one blackout for the same team/date, regardless of time or entering user; migration 0010 adds insert/update guards while retaining existing duplicate rows.
- Enforce permissions server-side.

## Known issue to investigate
An Area Rep account previously saw this message immediately after login, before selecting a portal card:

> Your JCP Portal account is approved and active, but this area is currently available only to league officers.

A suspected Worker authorization guard may have restricted most API paths to League Officers, with exceptions for `/api/me` and `/api/team-blackouts*`. The exact failing request URL had not yet been identified.

Before changing authorization:
1. Reproduce locally with an Area Rep account.
2. Open browser DevTools → Network → Fetch/XHR.
3. Identify the exact failing request URL and response.
4. Trace the route through the Worker.
5. Make the narrowest permission correction and test relevant roles.

Do not remove or broadly bypass the authorization guard as a workaround.

## Suggested next steps
1. Confirm the home-page card visibility change is in the working tree and run `npm run build`.
2. Test card visibility with Head Coach, Assistant Coach, Area Rep, League Officer, multi-role, and approved no-role accounts.
3. Revisit the Area Rep initial-login 403 using the exact failing request.
4. Continue Team Blackouts work only after checking current UI, Worker routes, migrations, and authorization rules.

## Operational boundary
The project has been developed locally. Do not infer that production is deployed or remote D1 migrations have been run. No remote deployment or remote migration without explicit user approval.

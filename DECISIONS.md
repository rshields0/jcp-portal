# JCP Soccer Portal — Decisions and Requirements

Record durable decisions here. If a new request conflicts with an established decision, flag the conflict and ask before silently changing behavior.

## Product and hosting
- Build a custom JCP Soccer coach/admin portal.
- Prefer Cloudflare Workers/Pages, D1, and R2 where suitable.
- Keep recurring hosting costs low; a target under approximately $100/year was discussed if practical.
- TeamSideline may remain an input/source layer.
- Do not assume TeamSideline Workflow is the long-term workflow engine.

## Identity and people
- Use one shared person profile rather than a coach-only identity.
- The neutral entity/table name `people` is preferred.
- One person may have multiple roles.
- One person may have multiple team assignments, including multiple teams in the same division.
- A person may also be an Area Representative.
- Preserve historical season records rather than overwriting prior seasons.

## Authentication and approval
- Use Better Auth.
- New registrations require approval.
- League Officers may reject verified pending registrations; preserve the optional rejection reason, reviewer, and review timestamp.
- The initial administrator is bootstrapped manually as an approved user during setup.
- Do not weaken normal approval requirements for other users.

## Portal roles and home cards
Role identifiers:
- `head_coach`
- `assistant_coach`
- `area_rep`
- `league_officer`

Home-page visibility:
- Coach Portal: show for `head_coach` or `assistant_coach`.
- An active `Head Coach` or `Assistant Coach` team assignment supplies the corresponding Coach Portal role in `/api/me`.
- Area Rep Portal: show for `area_rep`.
- League Officer Portal: show for `league_officer`.
- A user with multiple roles sees every matching card.
- An Area Rep assignment without the `area_rep` role does not independently grant Area Rep card visibility.

UI visibility does not grant API permissions. Worker/API authorization must independently enforce access.

## Compliance
- Compliance Admin is a persistent, non-season-specific individual role. Multiple people may hold it; League Officers assign and remove it.
- Compliance Reviewers have league-wide review access. A Compliance Admin has all Reviewer permissions, plus permission to edit the shared compliance requirement catalog and configure requirements by season.
- Compliance Admin and Compliance Reviewer are persistent portal roles stored on the linked login. League Officers assign or remove either role from the People Directory. Compliance users receive a Compliance Portal entry; role checks are enforced by the Worker.
- All approved portal members can view their own applicable requirements. Role options are read dynamically from database portal roles, volunteer roles, and team positions; All Roles includes roles added later.
- A person submits an artifact when required. Items without an artifact can be submitted for reviewer confirmation. Compliance Reviewers and Admins review league-wide; review decisions remain in append-only history.
- Background check proof is an expiration date entered by a Compliance Reviewer or Admin. It must be a valid date after today and after the season ends, and it automatically approves the record.
- Compliance artifacts are stored in the `COMPLIANCE_DOCUMENTS` R2 binding. Uploads accept PDF, JPEG, and PNG files up to 10 MB.
- The catalog includes editable requirement names, instructions/URLs, and whether an uploaded artifact is required. There is no requirement deadline setting.
- Seasonal requirements specify which roles they apply to. The selector reads roles from the database role sources and supports an All Roles choice that includes roles added later.
- Background checks are a special case: an Admin or Reviewer records the expiration date as proof. The date must be in the future and later than the season end; entering a valid date automatically approves the background check.
- Requirement changes take effect immediately. Existing submissions are retained, even when they no longer apply to a person.

## Team Blackouts

### Creation permissions
- Head Coaches and Assistant Coaches: teams to which they are actively assigned.
- Area Reps: any team in areas assigned to them for the applicable season.
- League Officers: any team.
- Approved users without a relevant role/assignment have no blackout access.

### Entry behavior
- No approval workflow; entries take effect immediately.
- All-day entry: `start_time` and `end_time` are both NULL.
- Timed entry: both start and end times are supplied.
- Store `entered_by_person_id` and `entered_by_role`.
- A team may have at most one blackout entry per calendar date, regardless of time range or who entered it. Enforce this in the UI, Worker, and database.

### Edit/delete permissions
| Actor | Entries they may edit/delete |
|---|---|
| Head Coach | Head/Assistant Coach entries for their team |
| Assistant Coach | Head/Assistant Coach entries for their team |
| Area Rep | Coach entries and other Area Rep entries for the same area and season |
| Area Rep | Cannot modify League Officer entries |
| Coach | Cannot modify Area Rep or League Officer entries |
| League Officer | Any entry |

Multiple Area Reps assigned to the same area/season may modify one another's entries. Enforce this matrix in the Worker/API; front-end hiding or disabling controls is insufficient.

## Portal organization
- Coach Portal is a distinct interface.
- Area Rep Portal is a distinct interface and may have different tools/navigation.
- Team Blackouts belongs under Coach Portal.
- Team Blackouts also has a separate Area Rep Portal entry point.
- League Officer Portal remains separate.

## League and scheduling context
- Divisions include Varsity, JV, Minors Girls, and Minors.
- Varsity is 7th/8th grade, plays 11v11, and follows NFHS rules.
- Varsity substitutions follow NFHS rules.
- No special goalkeeper rules or build-out lines for Varsity.
- Scheduling constraints previously discussed include excluding Sundays and keeping fields within 35 miles of Cumberland City Hall. Confirm applicability before using these constraints in a new scheduling feature.

## Development safeguards
- Keep changes focused; avoid unrelated refactoring.
- Inspect current implementation before changing it.
- Run `npm run build` after code changes.
- Do not claim checks passed unless actually run.
- No remote deployment, remote D1 migration, production-data modification, Git push/merge, DNS changes, or secret changes without explicit user approval.
- Never expose or commit `.dev.vars` or other secrets.

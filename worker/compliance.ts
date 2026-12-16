type ComplianceContext = {
  userId: number;
  personId: number;
  roles: string[];
};

type ComplianceRequirement = {
  id: number;
  season_id: number;
  requirement_id: number;
  name: string;
  description: string | null;
  instructions_url: string | null;
  requires_artifact: number;
  requirement_type: string;
  is_required: number;
  applies_to_all_roles: number;
  is_active: number;
  catalog_is_active?: number;
};

const json = (body: unknown, status = 200) =>
  Response.json(body, { status });

const isReviewer = (context: ComplianceContext) =>
  context.roles.includes("compliance_admin") ||
  context.roles.includes("compliance_reviewer") ||
  context.roles.includes("league_officer");

const canManage = (context: ComplianceContext) =>
  context.roles.includes("compliance_admin") ||
  context.roles.includes("league_officer");

function normalizeRole(value: string): string {
  return value.trim().toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
}

function displayRole(code: string): string {
  const known: Record<string, string> = {
    person: "Portal Member",
    area_rep: "Area Rep",
    coach: "Coach",
    referee: "Referee",
    league_officer: "League Officer",
    compliance_admin: "Compliance Admin",
    compliance_reviewer: "Compliance Reviewer",
    head_coach: "Head Coach",
    assistant_coach: "Assistant Coach",
  };
  return known[code] || code.split("_").map(part => part.charAt(0).toUpperCase() + part.slice(1)).join(" ");
}

async function personRoleCodes(db: D1Database, personId: number, seasonId: number): Promise<Set<string>> {
  const [portalRoles, seasonRoles, teamRoles] = await Promise.all([
    db.prepare(`SELECT ur.role FROM user_roles ur JOIN users u ON u.id = ur.user_id WHERE u.person_id = ?`)
      .bind(personId).all<{ role: string }>(),
    db.prepare(`SELECT vr.code AS role FROM person_season_roles psr JOIN volunteer_roles vr ON vr.id = psr.volunteer_role_id WHERE psr.person_id = ? AND psr.season_id = ? AND psr.is_active = 1`)
      .bind(personId, seasonId).all<{ role: string }>(),
    db.prepare(`SELECT pta.role FROM person_team_assignments pta JOIN teams t ON t.id = pta.team_id WHERE pta.person_id = ? AND pta.is_active = 1 AND t.season_id = ? AND t.is_active = 1`)
      .bind(personId, seasonId).all<{ role: string }>(),
  ]);
  const roles = new Set<string>();
  for (const row of portalRoles.results) roles.add(normalizeRole(row.role));
  for (const row of seasonRoles.results) roles.add(normalizeRole(row.role));
  for (const row of teamRoles.results) {
    const role = normalizeRole(row.role);
    roles.add(role);
    if (role === "head_coach" || role === "assistant_coach") roles.add("coach");
  }
  return roles;
}

async function getSeasonRequirement(db: D1Database, seasonRequirementId: number) {
  return db.prepare(`
    SELECT scr.id, scr.season_id, scr.requirement_id, scr.name, scr.description,
      cr.instructions_url, cr.requires_artifact, cr.requirement_type,
      scr.is_required, scr.applies_to_all_roles, scr.is_active,
      cr.is_active AS catalog_is_active, s.end_date AS season_end_date
    FROM season_compliance_requirements scr
    JOIN compliance_requirements cr ON cr.id = scr.requirement_id
    JOIN seasons s ON s.id = scr.season_id
    WHERE scr.id = ?
  `).bind(seasonRequirementId).first<ComplianceRequirement & { season_end_date: string | null }>();
}

async function isRequirementApplicable(
  db: D1Database,
  requirement: ComplianceRequirement,
  personId: number,
): Promise<boolean> {
  if (requirement.is_active !== 1 || requirement.catalog_is_active === 0) return false;
  if (requirement.applies_to_all_roles === 1) return true;
  const assigned = await db.prepare(`
    SELECT volunteer_role FROM season_compliance_requirement_roles
    WHERE season_compliance_requirement_id = ?
  `).bind(requirement.id).all<{ volunteer_role: string }>();
  if (!assigned.results.length) return false;
  const roles = await personRoleCodes(db, personId, requirement.season_id);
  return assigned.results.some(row => roles.has(normalizeRole(row.volunteer_role)));
}

async function roleCatalog(db: D1Database) {
  const result = await db.prepare(`
    SELECT role_code, role_name FROM (
      SELECT role AS role_code, role AS role_name FROM user_roles
      UNION
      SELECT role AS role_code, role AS role_name FROM role_permissions
      UNION
      SELECT code AS role_code, name AS role_name FROM volunteer_roles
      UNION
      SELECT CASE lower(role)
        WHEN 'head coach' THEN 'head_coach'
        WHEN 'assistant coach' THEN 'assistant_coach'
        ELSE lower(replace(role, ' ', '_')) END AS role_code,
        role AS role_name
      FROM person_team_assignments
    ) WHERE role_code IS NOT NULL AND role_code != ''
    ORDER BY role_name COLLATE NOCASE
  `).all<{ role_code: string; role_name: string }>();
  const unique = new Map<string, { role_code: string; role_name: string }>();
  for (const item of result.results) {
    const role_code = normalizeRole(item.role_code);
    if (role_code && !unique.has(role_code)) {
      const role_name = !item.role_name || normalizeRole(item.role_name) === role_code
        ? displayRole(role_code)
        : item.role_name;
      unique.set(role_code, { role_code, role_name });
    }
  }
  return [...unique.values()];
}

function validateUrl(value: unknown): string | null | undefined {
  if (value === null || value === "") return null;
  if (typeof value !== "string") return undefined;
  try {
    const parsed = new URL(value.trim());
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return undefined;
    return parsed.toString();
  } catch {
    return undefined;
  }
}

function isValidDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export async function handleComplianceApi(
  request: Request,
  env: Env,
  context: ComplianceContext,
): Promise<Response | null> {
  const url = new URL(request.url);
  const path = url.pathname;
  const db = env.jcp_portal_db;

  if (path === "/api/compliance/seasons" && request.method === "GET") {
    const seasons = await db.prepare(`SELECT id, name, start_date, end_date, is_active FROM seasons ORDER BY start_date DESC, name DESC`).all();
    return json({ success: true, seasons: seasons.results });
  }

  if (path === "/api/compliance/role-catalog" && request.method === "GET") {
    return json({ success: true, roles: await roleCatalog(db) });
  }

  if (path === "/api/compliance/catalog" && request.method === "GET") {
    if (!canManage(context)) return json({ success: false, error: "Compliance Admin or League Officer access is required to manage the requirement catalog." }, 403);
    const catalog = await db.prepare(`
      SELECT id, name, description, instructions_url, requires_artifact, requirement_type, is_required, is_active, created_at, updated_at
      FROM compliance_requirements ORDER BY is_active DESC, name COLLATE NOCASE
    `).all();
    return json({ success: true, requirements: catalog.results });
  }

  if (path === "/api/compliance/catalog" && request.method === "POST") {
    if (!canManage(context)) return json({ success: false, error: "Compliance Admin or League Officer access is required to manage the requirement catalog." }, 403);
    try {
      const body = await request.json<{
        id?: number; name?: string; description?: string | null; instructions_url?: string | null;
        requires_artifact?: boolean; requirement_type?: string; is_required?: boolean; is_active?: boolean;
      }>();
      const name = body.name?.trim();
      const description = body.description?.trim() || null;
      const instructionsUrl = validateUrl(body.instructions_url);
      const type = body.requirement_type === "background_check" ? "background_check" : "standard";
      if (!name || name.length > 120) return json({ success: false, error: "Enter a requirement name up to 120 characters." }, 400);
      if (instructionsUrl === undefined) return json({ success: false, error: "Enter a valid HTTP or HTTPS instruction URL." }, 400);
      const requiresArtifact = type === "background_check" ? 0 : body.requires_artifact === false ? 0 : 1;
      if (body.id && Number.isInteger(body.id)) {
        const result = await db.prepare(`
          UPDATE compliance_requirements SET name = ?, description = ?, instructions_url = ?,
            requires_artifact = ?, requirement_type = ?, is_required = ?, is_active = ?, updated_at = CURRENT_TIMESTAMP
          WHERE id = ? RETURNING id, name, description, instructions_url, requires_artifact, requirement_type, is_required, is_active
        `).bind(name, description, instructionsUrl, requiresArtifact, type, body.is_required === false ? 0 : 1,
          body.is_active === false ? 0 : 1, body.id).first();
        if (!result) return json({ success: false, error: "Requirement not found." }, 404);
        await db.prepare(`UPDATE season_compliance_requirements SET name = ?, description = ?, is_active = CASE WHEN ? = 0 THEN 0 ELSE is_active END, updated_at = CURRENT_TIMESTAMP WHERE requirement_id = ?`)
          .bind(name, description, body.is_active === false ? 0 : 1, body.id).run();
        return json({ success: true, requirement: result });
      }
      const result = await db.prepare(`
        INSERT INTO compliance_requirements (name, description, instructions_url, requires_artifact, requirement_type, is_required)
        VALUES (?, ?, ?, ?, ?, ?) RETURNING id, name, description, instructions_url, requires_artifact, requirement_type, is_required, is_active
      `).bind(name, description, instructionsUrl, requiresArtifact, type, body.is_required === false ? 0 : 1).first();
      return json({ success: true, requirement: result }, 201);
    } catch (error) {
      return json({ success: false, error: error instanceof Error ? error.message : "Unable to save requirement." }, 500);
    }
  }

  if (path === "/api/compliance/requirements" && request.method === "GET") {
    const seasonId = Number(url.searchParams.get("season_id"));
    if (!Number.isInteger(seasonId) || seasonId <= 0) return json({ success: false, error: "Select a valid season." }, 400);
    const result = await db.prepare(`
      SELECT scr.id, scr.season_id, scr.requirement_id, scr.name, scr.description,
        scr.is_required, scr.applies_to_all_roles, scr.is_active,
        cr.instructions_url, cr.requires_artifact, cr.requirement_type
      FROM season_compliance_requirements scr JOIN compliance_requirements cr ON cr.id = scr.requirement_id
      WHERE scr.season_id = ? ORDER BY scr.is_active DESC, scr.name COLLATE NOCASE
    `).bind(seasonId).all<ComplianceRequirement>();
    const requirements = await Promise.all(result.results.map(async requirement => {
      const roles = await db.prepare(`SELECT volunteer_role FROM season_compliance_requirement_roles WHERE season_compliance_requirement_id = ? ORDER BY volunteer_role`)
        .bind(requirement.id).all<{ volunteer_role: string }>();
      return { ...requirement, roles: roles.results.map(item => item.volunteer_role) };
    }));
    return json({ success: true, requirements });
  }

  if (path === "/api/compliance/requirements" && request.method === "POST") {
    if (!canManage(context)) return json({ success: false, error: "Compliance Admin or League Officer access is required to configure seasonal requirements." }, 403);
    try {
      const body = await request.json<{
        season_id?: number; requirement_id?: number; is_required?: boolean; applies_to_all_roles?: boolean;
        roles?: string[]; is_active?: boolean;
      }>();
      if (!Number.isInteger(body.season_id) || !Number.isInteger(body.requirement_id)) return json({ success: false, error: "Select a season and catalog requirement." }, 400);
      const season = await db.prepare("SELECT id FROM seasons WHERE id = ?").bind(body.season_id).first();
      const catalog = await db.prepare("SELECT id, name, description, is_active FROM compliance_requirements WHERE id = ?").bind(body.requirement_id).first<{ id: number; name: string; description: string | null; is_active: number }>();
      if (!season || !catalog || catalog.is_active !== 1) return json({ success: false, error: "The selected season or active requirement is unavailable." }, 404);
      const allRoles = body.applies_to_all_roles !== false;
      const roleCodes = [...new Set((body.roles || []).map(normalizeRole).filter(Boolean))];
      if (!allRoles && !roleCodes.length) return json({ success: false, error: "Select at least one role or choose All Roles." }, 400);
      if (!allRoles) {
        const knownRoles = new Set((await roleCatalog(db)).map(role => role.role_code));
        if (roleCodes.some(role => !knownRoles.has(role))) return json({ success: false, error: "One or more selected roles are no longer available." }, 409);
      }
      const existing = await db.prepare(`SELECT id FROM season_compliance_requirements WHERE season_id = ? AND requirement_id = ?`)
        .bind(body.season_id, body.requirement_id).first<{ id: number }>();
      const requirement = existing
        ? await db.prepare(`UPDATE season_compliance_requirements SET name = ?, description = ?, is_required = ?, applies_to_all_roles = ?, is_active = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? RETURNING id`)
          .bind(catalog.name, catalog.description, body.is_required === false ? 0 : 1, allRoles ? 1 : 0, body.is_active === false ? 0 : 1, existing.id).first<{ id: number }>()
        : await db.prepare(`INSERT INTO season_compliance_requirements (season_id, requirement_id, name, description, is_required, applies_to_all_roles, is_active) VALUES (?, ?, ?, ?, ?, ?, ?) RETURNING id`)
          .bind(body.season_id, body.requirement_id, catalog.name, catalog.description, body.is_required === false ? 0 : 1, allRoles ? 1 : 0, body.is_active === false ? 0 : 1).first<{ id: number }>();
      await db.prepare("DELETE FROM season_compliance_requirement_roles WHERE season_compliance_requirement_id = ?").bind(requirement!.id).run();
      if (!allRoles && roleCodes.length) {
        await db.batch(roleCodes.map(role => db.prepare(`INSERT INTO season_compliance_requirement_roles (season_compliance_requirement_id, volunteer_role) VALUES (?, ?)`)
          .bind(requirement!.id, role)));
      }
      return json({ success: true, season_requirement_id: requirement!.id });
    } catch (error) {
      return json({ success: false, error: error instanceof Error ? error.message : "Unable to save seasonal requirement." }, 500);
    }
  }

  if (path === "/api/compliance/my-records" && request.method === "GET") {
    const seasonId = Number(url.searchParams.get("season_id"));
    if (!Number.isInteger(seasonId) || seasonId <= 0) return json({ success: false, error: "Select a valid season." }, 400);
    const config = await db.prepare(`
      SELECT scr.id, scr.season_id, scr.requirement_id, scr.name, scr.description,
        scr.is_required, scr.applies_to_all_roles, scr.is_active,
        cr.instructions_url, cr.requires_artifact, cr.requirement_type
      FROM season_compliance_requirements scr JOIN compliance_requirements cr ON cr.id = scr.requirement_id
      WHERE scr.season_id = ? AND scr.is_active = 1 AND cr.is_active = 1 ORDER BY scr.name COLLATE NOCASE
    `).bind(seasonId).all<ComplianceRequirement>();
    const [roles, existingRecords] = await Promise.all([
      personRoleCodes(db, context.personId, seasonId),
      db.prepare(`
        SELECT pc.id, pc.season_compliance_requirement_id, pc.status, pc.expiration_date, pc.notes, pc.updated_at,
          cd.id AS document_id, cd.original_filename, cd.content_type, cd.status AS document_status
        FROM person_compliance pc LEFT JOIN compliance_documents cd
          ON cd.person_compliance_id = pc.id AND cd.is_current = 1
        WHERE pc.person_id = ?
      `).bind(context.personId).all(),
    ]);
    const byRequirement = new Map((existingRecords.results as Array<Record<string, unknown>>).map(record => [record.season_compliance_requirement_id, record]));
    const requirements = await Promise.all(config.results.map(async requirement => {
      if (requirement.applies_to_all_roles !== 1) {
        const assigned = await db.prepare(`SELECT volunteer_role FROM season_compliance_requirement_roles WHERE season_compliance_requirement_id = ?`)
          .bind(requirement.id).all<{ volunteer_role: string }>();
        if (!assigned.results.some(item => roles.has(normalizeRole(item.volunteer_role)))) return null;
      }
      const record = byRequirement.get(requirement.id) || null;
      if (record && typeof record.expiration_date === "string" && record.expiration_date < new Date().toISOString().slice(0, 10) && record.status === "approved") {
        record.status = "expired";
      }
      return { ...requirement, record };
    }));
    return json({ success: true, requirements: requirements.filter(Boolean) });
  }

  if (path === "/api/compliance/my-records" && request.method === "POST") {
    let storageKey: string | null = null;
    try {
      const form = await request.formData();
      const requirementId = Number(form.get("season_requirement_id"));
      const requirement = Number.isInteger(requirementId) ? await getSeasonRequirement(db, requirementId) : null;
      if (!requirement || !(await isRequirementApplicable(db, requirement, context.personId))) return json({ success: false, error: "This requirement is not active for your roles in the selected season." }, 404);
      if (requirement.requirement_type === "background_check") return json({ success: false, error: "A Compliance Admin or Reviewer must enter background check expiration dates." }, 403);
      const file = form.get("file");
      const hasFile = file instanceof File && file.size > 0;
      if (requirement.requires_artifact === 1 && !hasFile) return json({ success: false, error: "Upload the required document before submitting." }, 400);
      if (hasFile && file instanceof File) {
        const acceptedTypes = ["application/pdf", "image/jpeg", "image/png"];
        if (!acceptedTypes.includes(file.type)) return json({ success: false, error: "Upload a PDF, JPEG, or PNG file." }, 400);
        if (file.size > 10 * 1024 * 1024) return json({ success: false, error: "Files must be 10 MB or smaller." }, 400);
      }
      const notes = String(form.get("notes") || "").trim().slice(0, 1000) || null;
      if (hasFile && file instanceof File) {
        storageKey = `compliance/${context.personId}/${crypto.randomUUID()}`;
        await env.COMPLIANCE_DOCUMENTS.put(storageKey, file.stream(), { httpMetadata: { contentType: file.type } });
      }
      const record = await db.prepare(`
        INSERT INTO person_compliance (person_id, season_compliance_requirement_id, status, notes)
        VALUES (?, ?, 'pending', ?)
        ON CONFLICT(person_id, season_compliance_requirement_id)
        DO UPDATE SET status = 'pending', expiration_date = NULL, notes = excluded.notes, updated_at = CURRENT_TIMESTAMP
        RETURNING id
      `).bind(context.personId, requirementId, notes).first<{ id: number }>();
      if (!record) return json({ success: false, error: "Unable to create the compliance record." }, 500);
      if (hasFile && file instanceof File && storageKey) {
        const previousDocument = await db.prepare(`SELECT id FROM compliance_documents WHERE person_compliance_id = ? AND is_current = 1`)
          .bind(record.id).first<{ id: number }>();
        const statements = [
          db.prepare(`INSERT INTO compliance_documents (person_compliance_id, uploaded_by_user_id, storage_key, original_filename, content_type, size_bytes, status, submitted_at, supersedes_document_id) VALUES (?, ?, ?, ?, ?, ?, 'pending', CURRENT_TIMESTAMP, ?)`)
            .bind(record.id, context.userId, storageKey, file.name.slice(0, 240), file.type, file.size, previousDocument?.id ?? null),
        ];
        if (previousDocument) statements.push(db.prepare(`UPDATE compliance_documents SET status = 'superseded', is_current = 0 WHERE id = ?`).bind(previousDocument.id));
        await db.batch(statements);
      }
      return json({ success: true, record_id: record.id });
    } catch (error) {
      if (storageKey) await env.COMPLIANCE_DOCUMENTS.delete(storageKey).catch(() => undefined);
      return json({ success: false, error: error instanceof Error ? error.message : "Unable to submit compliance information." }, 500);
    }
  }

  if (path === "/api/compliance/review-queue" && request.method === "GET") {
    if (!isReviewer(context)) return json({ success: false, error: "Compliance Reviewer access is required." }, 403);
    const seasonId = Number(url.searchParams.get("season_id"));
    if (!Number.isInteger(seasonId) || seasonId <= 0) return json({ success: false, error: "Select a valid season." }, 400);
    const queue = await db.prepare(`
      SELECT pc.id, pc.person_id, pc.season_compliance_requirement_id, pc.status, pc.expiration_date, pc.notes,
        p.first_name, p.last_name, p.email, scr.name AS requirement_name, scr.is_required,
        scr.applies_to_all_roles,
        cr.requirement_type, cr.requires_artifact,
        cd.id AS document_id, cd.original_filename, cd.content_type, cd.size_bytes, cd.status AS document_status
      FROM person_compliance pc
      JOIN people p ON p.id = pc.person_id
      JOIN season_compliance_requirements scr ON scr.id = pc.season_compliance_requirement_id
      JOIN compliance_requirements cr ON cr.id = scr.requirement_id
      LEFT JOIN compliance_documents cd ON cd.person_compliance_id = pc.id AND cd.is_current = 1
      WHERE scr.season_id = ? AND scr.is_active = 1 AND cr.is_active = 1 AND pc.status = 'pending'
      ORDER BY p.last_name, p.first_name, scr.name
    `).bind(seasonId).all();
    const applicableRecords = await Promise.all((queue.results as Array<Record<string, unknown>>).map(async record => {
      if (record.applies_to_all_roles === 1) return record;
      const assigned = await db.prepare(`SELECT volunteer_role FROM season_compliance_requirement_roles WHERE season_compliance_requirement_id = ?`)
        .bind(record.season_compliance_requirement_id).all<{ volunteer_role: string }>();
      const personId = Number(record.person_id);
      const roles = await personRoleCodes(db, personId, seasonId);
      return assigned.results.some(item => roles.has(normalizeRole(item.volunteer_role))) ? record : null;
    }));
    return json({ success: true, records: applicableRecords.filter(Boolean) });
  }

  if (path === "/api/compliance/review-count" && request.method === "GET") {
    if (!isReviewer(context)) return json({ success: false, error: "Compliance Reviewer access is required." }, 403);
    const pending = await db.prepare(`
      SELECT pc.person_id, scr.id AS season_requirement_id, scr.season_id, scr.applies_to_all_roles
      FROM person_compliance pc
      JOIN season_compliance_requirements scr ON scr.id = pc.season_compliance_requirement_id
      JOIN compliance_requirements cr ON cr.id = scr.requirement_id
      WHERE pc.status = 'pending' AND scr.is_active = 1 AND cr.is_active = 1
    `).all<{ person_id: number; season_requirement_id: number; season_id: number; applies_to_all_roles: number }>();
    const applicable = await Promise.all(pending.results.map(async record => {
      if (record.applies_to_all_roles === 1) return true;
      const assigned = await db.prepare(`SELECT volunteer_role FROM season_compliance_requirement_roles WHERE season_compliance_requirement_id = ?`)
        .bind(record.season_requirement_id).all<{ volunteer_role: string }>();
      const roles = await personRoleCodes(db, record.person_id, record.season_id);
      return assigned.results.some(item => roles.has(normalizeRole(item.volunteer_role)));
    }));
    return json({ success: true, count: applicable.filter(Boolean).length });
  }

  if (path === "/api/compliance/review-queue/people" && request.method === "GET") {
    if (!isReviewer(context)) return json({ success: false, error: "Compliance Reviewer access is required." }, 403);
    const seasonId = Number(url.searchParams.get("season_id"));
    if (!Number.isInteger(seasonId) || seasonId <= 0) return json({ success: false, error: "Select a valid season." }, 400);
    const people = await db.prepare(`SELECT id, first_name, last_name, email FROM people WHERE is_active = 1 ORDER BY last_name, first_name`).all<{ id: number; first_name: string; last_name: string; email: string | null }>();
    const requirements = await db.prepare(`SELECT scr.id, scr.name, scr.applies_to_all_roles, cr.requirement_type FROM season_compliance_requirements scr JOIN compliance_requirements cr ON cr.id = scr.requirement_id WHERE scr.season_id = ? AND scr.is_active = 1 AND cr.is_active = 1 AND cr.requirement_type = 'background_check'`)
      .bind(seasonId).all<{ id: number; name: string; applies_to_all_roles: number; requirement_type: string }>();
    const assignments = await db.prepare(`SELECT srr.season_compliance_requirement_id, srr.volunteer_role FROM season_compliance_requirement_roles srr JOIN season_compliance_requirements scr ON scr.id = srr.season_compliance_requirement_id WHERE scr.season_id = ?`)
      .bind(seasonId).all<{ season_compliance_requirement_id: number; volunteer_role: string }>();
    const assignedRoles = new Map<number, string[]>();
    for (const assignment of assignments.results) {
      assignedRoles.set(assignment.season_compliance_requirement_id, [...(assignedRoles.get(assignment.season_compliance_requirement_id) || []), normalizeRole(assignment.volunteer_role)]);
    }
    const eligiblePeople = await Promise.all(people.results.map(async person => {
      const roles = await personRoleCodes(db, person.id, seasonId);
      const eligibleBackgroundRequirements = requirements.results.filter(requirement =>
        requirement.applies_to_all_roles === 1 || (assignedRoles.get(requirement.id) || []).some(role => roles.has(role))
      ).map(requirement => requirement.id);
      return { ...person, roles: [...roles], background_requirement_ids: eligibleBackgroundRequirements };
    }));
    return json({ success: true, people: eligiblePeople, background_requirements: requirements.results });
  }

  const reviewMatch = path.match(/^\/api\/compliance\/records\/(\d+)\/review$/);
  if (reviewMatch && request.method === "POST") {
    if (!isReviewer(context)) return json({ success: false, error: "Compliance Reviewer access is required." }, 403);
    try {
      const recordId = Number(reviewMatch[1]);
      const body = await request.json<{ decision?: string; comments?: string | null }>();
      if (body.decision !== "approved" && body.decision !== "rejected") return json({ success: false, error: "Choose approve or reject." }, 400);
      const record = await db.prepare(`SELECT id, status FROM person_compliance WHERE id = ?`).bind(recordId).first<{ id: number; status: string }>();
      if (!record || record.status !== "pending") return json({ success: false, error: "This compliance submission is no longer pending review." }, 409);
      const document = await db.prepare(`SELECT id FROM compliance_documents WHERE person_compliance_id = ? AND is_current = 1 AND status = 'pending'`)
        .bind(recordId).first<{ id: number }>();
      const comments = body.comments?.trim().slice(0, 1000) || null;
      const statements = [
        db.prepare(`UPDATE person_compliance SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`).bind(body.decision, recordId),
        db.prepare(`INSERT INTO compliance_record_review_history (person_compliance_id, reviewer_user_id, decision, comments) VALUES (?, ?, ?, ?)`)
          .bind(recordId, context.userId, body.decision, comments),
      ];
      if (document) {
        statements.push(db.prepare(`UPDATE compliance_documents SET status = ? WHERE id = ?`).bind(body.decision, document.id));
        statements.push(db.prepare(`INSERT INTO compliance_approval_history (document_id, reviewer_user_id, decision, comments) VALUES (?, ?, ?, ?)`)
          .bind(document.id, context.userId, body.decision, comments));
      }
      await db.batch(statements);
      return json({ success: true });
    } catch (error) {
      return json({ success: false, error: error instanceof Error ? error.message : "Unable to record review decision." }, 500);
    }
  }

  if (path === "/api/compliance/background-check" && request.method === "POST") {
    if (!isReviewer(context)) return json({ success: false, error: "Compliance Reviewer access is required." }, 403);
    try {
      const body = await request.json<{ person_id?: number; season_requirement_id?: number; expiration_date?: string }>();
      if (!Number.isInteger(body.person_id) || !Number.isInteger(body.season_requirement_id) || !isValidDate(body.expiration_date || "")) return json({ success: false, error: "Select a person, requirement, and valid expiration date." }, 400);
      const requirement = await getSeasonRequirement(db, body.season_requirement_id!);
      if (!requirement || requirement.requirement_type !== "background_check" || !(await isRequirementApplicable(db, requirement, body.person_id!))) return json({ success: false, error: "This background check requirement does not apply to that person." }, 400);
      const today = new Date().toISOString().slice(0, 10);
      if (body.expiration_date! <= today || (requirement.season_end_date && body.expiration_date! <= requirement.season_end_date)) return json({ success: false, error: "The background check expiration must be in the future and after the season ends." }, 400);
      const record = await db.prepare(`
        INSERT INTO person_compliance (person_id, season_compliance_requirement_id, status, expiration_date, notes)
        VALUES (?, ?, 'approved', ?, 'Background check expiration verified by compliance reviewer')
        ON CONFLICT(person_id, season_compliance_requirement_id)
        DO UPDATE SET status = 'approved', expiration_date = excluded.expiration_date, notes = excluded.notes, updated_at = CURRENT_TIMESTAMP
        RETURNING id
      `).bind(body.person_id, requirement.id, body.expiration_date).first<{ id: number }>();
      await db.prepare(`INSERT INTO compliance_record_review_history (person_compliance_id, reviewer_user_id, decision, comments) VALUES (?, ?, 'approved', ?)`)
        .bind(record!.id, context.userId, `Expiration date: ${body.expiration_date}`).run();
      return json({ success: true, record_id: record!.id, status: "approved" });
    } catch (error) {
      return json({ success: false, error: error instanceof Error ? error.message : "Unable to record background check." }, 500);
    }
  }

  const documentMatch = path.match(/^\/api\/compliance\/documents\/(\d+)$/);
  if (documentMatch && request.method === "GET") {
    const documentId = Number(documentMatch[1]);
    const document = await db.prepare(`
      SELECT cd.storage_key, cd.original_filename, cd.content_type, pc.person_id
      FROM compliance_documents cd JOIN person_compliance pc ON pc.id = cd.person_compliance_id WHERE cd.id = ?
    `).bind(documentId).first<{ storage_key: string; original_filename: string; content_type: string | null; person_id: number }>();
    if (!document) return json({ success: false, error: "Document not found." }, 404);
    if (document.person_id !== context.personId && !isReviewer(context)) return json({ success: false, error: "You cannot view this compliance document." }, 403);
    const object = await env.COMPLIANCE_DOCUMENTS.get(document.storage_key);
    if (!object) return json({ success: false, error: "The stored document is unavailable." }, 404);
    const safeName = document.original_filename.replace(/[\r\n"\\]/g, "_").replace(/[^\x20-\x7E]/g, "_");
    const encodedName = encodeURIComponent(document.original_filename);
    const previewable = ["application/pdf", "image/jpeg", "image/png"].includes(document.content_type || "");
    const forceDownload = url.searchParams.get("download") === "1" || !previewable;
    return new Response(object.body, { headers: {
      "Content-Type": document.content_type || "application/octet-stream",
      "Content-Disposition": `${forceDownload ? "attachment" : "inline"}; filename="${safeName}"; filename*=UTF-8''${encodedName}`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    } });
  }

  return null;
}

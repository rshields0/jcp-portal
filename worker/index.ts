import { createAuth } from "./auth.js";


export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;

    // Better Auth endpoints
    if (path === "/api/auth" || path.startsWith("/api/auth/")) {
      const auth = createAuth(env, request);
      return auth.handler(request);
    }


    // Protect all JCP API endpoints
    if (path.startsWith("/api/")) {
      const auth = createAuth(env, request);

      // Require a valid login session
      const session = await auth.api.getSession({
        headers: request.headers,
      });

      if (!session) {
        return Response.json(
          {
            success: false,
            error: "Authentication required.",
          },
          { status: 401 }
        );
      }

      // Require an active JCP account with league officer permissions
      const jcpUser = await env.jcp_portal_db
        .prepare(`
          SELECT u.id
          FROM users u
          INNER JOIN user_roles ur ON ur.user_id = u.id
          WHERE u.auth_provider = 'better-auth'
            AND u.auth_subject = ?
            AND u.is_active = 1
            AND ur.role = 'league_officer'
          LIMIT 1
        `)
        .bind(session.user.id)
        .first<{ id: number }>();

      if (!jcpUser) {
        return Response.json(
          {
            success: false,
            code: "PENDING_APPROVAL",
            error: "Your account has not been approved for JCP Portal access.",
          },
          { status: 403 }
        );
      }
    }
    

    // Retrieve all seasons
    if (path === "/api/seasons" && request.method === "GET") {
      try {
        const result = await env.jcp_portal_db
          .prepare(`
            SELECT id, name, start_date, end_date, is_active
            FROM seasons
            ORDER BY start_date DESC, name
          `)
          .all();

        return Response.json({
          success: true,
          seasons: result.results,
        });
      } catch (error: unknown) {
        return Response.json(
          {
            success: false,
            error: error instanceof Error ? error.message : String(error),
          },
          { status: 500 }
        );
      }
    }

    // Create a new season
    if (path === "/api/seasons" && request.method === "POST") {
      try {
        const body = await request.json<{
          name?: string;
          start_date?: string;
          end_date?: string;
        }>();

        const name = body.name?.trim();

        if (!name) {
          return Response.json(
            { success: false, error: "Season name is required." },
            { status: 400 }
          );
        }

        const result = await env.jcp_portal_db
          .prepare(`
            INSERT INTO seasons (name, start_date, end_date)
            VALUES (?, ?, ?)
            RETURNING id, name, start_date, end_date, is_active
          `)
          .bind(name, body.start_date || null, body.end_date || null)
          .first();

        return Response.json(
          { success: true, season: result },
          { status: 201 }
        );
      } catch (error: unknown) {
        const message =
          error instanceof Error ? error.message : String(error);

        return Response.json(
          {
            success: false,
            error: message.includes("UNIQUE")
              ? "A season with that name already exists."
              : message,
          },
          { status: message.includes("UNIQUE") ? 409 : 500 }
        );
      }
    }

    // Edit an existing season
    const editMatch = path.match(/^\/api\/seasons\/(\d+)$/);

    if (editMatch && request.method === "PUT") {
      try {
        const id = Number(editMatch[1]);
        const body = await request.json<{
          name?: string;
          start_date?: string | null;
          end_date?: string | null;
        }>();

        const name = body.name?.trim();

        if (!name) {
          return Response.json(
            { success: false, error: "Season name is required." },
            { status: 400 }
          );
        }

        const result = await env.jcp_portal_db
          .prepare(`
            UPDATE seasons
            SET name = ?, start_date = ?, end_date = ?
            WHERE id = ?
            RETURNING id, name, start_date, end_date, is_active
          `)
          .bind(
            name,
            body.start_date || null,
            body.end_date || null,
            id
          )
          .first();

        if (!result) {
          return Response.json(
            { success: false, error: "Season not found." },
            { status: 404 }
          );
        }

        return Response.json({ success: true, season: result });
      } catch (error: unknown) {
        const message =
          error instanceof Error ? error.message : String(error);

        return Response.json(
          {
            success: false,
            error: message.includes("UNIQUE")
              ? "A season with that name already exists."
              : message,
          },
          { status: message.includes("UNIQUE") ? 409 : 500 }
        );
      }
    }

    // Activate a season and deactivate all others
    const activateMatch = path.match(/^\/api\/seasons\/(\d+)\/activate$/);

    if (activateMatch && request.method === "POST") {
      try {
        const id = Number(activateMatch[1]);

        const existing = await env.jcp_portal_db
          .prepare("SELECT id FROM seasons WHERE id = ?")
          .bind(id)
          .first();

        if (!existing) {
          return Response.json(
            { success: false, error: "Season not found." },
            { status: 404 }
          );
        }

        await env.jcp_portal_db
          .prepare(`
            UPDATE seasons
            SET is_active = CASE WHEN id = ? THEN 1 ELSE 0 END
          `)
          .bind(id)
          .run();

        const season = await env.jcp_portal_db
          .prepare(`
            SELECT id, name, start_date, end_date, is_active
            FROM seasons
            WHERE id = ?
          `)
          .bind(id)
          .first();

        return Response.json({
          success: true,
          message: "Active season updated.",
          season,
        });
      } catch (error: unknown) {
        return Response.json(
          {
            success: false,
            error: error instanceof Error ? error.message : String(error),
          },
          { status: 500 }
        );
      }
    }



    // Retrieve divisions for a season
    
    // ==========================================
    // DIVISION MANAGEMENT
    // ==========================================

    // Retrieve all permanent divisions
    if (path === "/api/divisions" && request.method === "GET") {
      try {
        const result = await env.jcp_portal_db
          .prepare(`
            SELECT
              d.id,
              d.name,
              d.is_active,
              d.sort_order,
              d.created_at,
              COUNT(DISTINCT CASE WHEN t.is_active = 1 THEN t.id END) AS active_team_count
            FROM divisions d
            LEFT JOIN teams t ON t.division_id = d.id
            GROUP BY d.id
            ORDER BY d.sort_order, d.name
          `)
          .all();

        return Response.json({
          success: true,
          divisions: result.results,
        });
      } catch (error: unknown) {
        return Response.json(
          {
            success: false,
            error: error instanceof Error ? error.message : String(error),
          },
          { status: 500 }
        );
      }
    }

    // Create a permanent division
    if (path === "/api/divisions" && request.method === "POST") {
      try {
        const body = await request.json<{
          name?: string;
          sort_order?: number;
        }>();

        const name = body.name?.trim();

        if (!name) {
          return Response.json(
            { success: false, error: "Division name is required." },
            { status: 400 }
          );
        }

        const result = await env.jcp_portal_db
          .prepare(`
            INSERT INTO divisions (name, sort_order)
            VALUES (?, ?)
            RETURNING id, name, is_active, sort_order, created_at
          `)
          .bind(
            name,
            Number.isInteger(body.sort_order) && body.sort_order! > 0
              ? body.sort_order
              : 99
          )
          .first();

        return Response.json(
          { success: true, division: result },
          { status: 201 }
        );
      } catch (error: unknown) {
        const message =
          error instanceof Error ? error.message : String(error);

        return Response.json(
          {
            success: false,
            error: message.includes("UNIQUE")
              ? "A division with that name already exists."
              : message,
          },
          { status: message.includes("UNIQUE") ? 409 : 500 }
        );
      }
    }

    // Rename a permanent division
    const divisionMatch = path.match(/^\/api\/divisions\/(\d+)$/);

    if (divisionMatch && request.method === "PUT") {
      try {
        const id = Number(divisionMatch[1]);
        const body = await request.json<{ name?: string }>();
        const name = body.name?.trim();

        if (!name) {
          return Response.json(
            { success: false, error: "Division name is required." },
            { status: 400 }
          );
        }

        const result = await env.jcp_portal_db
          .prepare(`
            UPDATE divisions
            SET name = ?, updated_at = CURRENT_TIMESTAMP
            WHERE id = ?
            RETURNING id, name, is_active, sort_order
          `)
          .bind(name, id)
          .first();

        if (!result) {
          return Response.json(
            { success: false, error: "Division not found." },
            { status: 404 }
          );
        }

        return Response.json({ success: true, division: result });
      } catch (error: unknown) {
        const message =
          error instanceof Error ? error.message : String(error);

        return Response.json(
          {
            success: false,
            error: message.includes("UNIQUE")
              ? "A division with that name already exists."
              : message,
          },
          { status: message.includes("UNIQUE") ? 409 : 500 }
        );
      }
    }

    // Activate or deactivate a permanent division
    if (divisionMatch && request.method === "PATCH") {
      try {
        const id = Number(divisionMatch[1]);
        const body = await request.json<{ is_active?: boolean }>();

        if (typeof body.is_active !== "boolean") {
          return Response.json(
            { success: false, error: "A valid active status is required." },
            { status: 400 }
          );
        }

        const division = await env.jcp_portal_db
          .prepare("SELECT id FROM divisions WHERE id = ?")
          .bind(id)
          .first();

        if (!division) {
          return Response.json(
            { success: false, error: "Division not found." },
            { status: 404 }
          );
        }

        if (!body.is_active) {
          const assigned = await env.jcp_portal_db
            .prepare(`
              SELECT COUNT(*) AS count
              FROM teams
              WHERE division_id = ? AND is_active = 1
            `)
            .bind(id)
            .first<{ count: number }>();

          if (assigned && assigned.count > 0) {
            return Response.json(
              {
                success: false,
                error: `This division has ${assigned.count} active team(s). Reassign or deactivate those teams before deactivating the division.`,
              },
              { status: 409 }
            );
          }
        }

        await env.jcp_portal_db
          .prepare(`
            UPDATE divisions
            SET is_active = ?, updated_at = CURRENT_TIMESTAMP
            WHERE id = ?
          `)
          .bind(body.is_active ? 1 : 0, id)
          .run();

        return Response.json({
          success: true,
          message: body.is_active
            ? "Division activated."
            : "Division deactivated.",
        });
      } catch (error: unknown) {
        return Response.json(
          {
            success: false,
            error: error instanceof Error ? error.message : String(error),
          },
          { status: 500 }
        );
      }
    }

    // ==========================================
    // SEASON DIVISION ASSIGNMENTS
    // ==========================================

    // Retrieve divisions assigned to a particular season
    const seasonDivisionsMatch = path.match(
      /^\/api\/seasons\/(\d+)\/divisions$/
    );

    if (seasonDivisionsMatch && request.method === "GET") {
      try {
        const seasonId = Number(seasonDivisionsMatch[1]);

        const result = await env.jcp_portal_db
          .prepare(`
            SELECT
              d.id,
              d.name,
              d.is_active AS division_is_active,
              d.sort_order,
              sd.is_active AS season_is_active,
              sd.id AS assignment_id,
              COUNT(DISTINCT CASE WHEN t.is_active = 1 THEN t.id END) AS active_team_count
            FROM season_divisions sd
            JOIN divisions d ON d.id = sd.division_id
            LEFT JOIN teams t
              ON t.division_id = d.id
              AND t.season_id = sd.season_id
            WHERE sd.season_id = ?
            GROUP BY d.id, sd.id
            ORDER BY d.sort_order, d.name
          `)
          .bind(seasonId)
          .all();

        return Response.json({
          success: true,
          divisions: result.results,
        });
      } catch (error: unknown) {
        return Response.json(
          {
            success: false,
            error: error instanceof Error ? error.message : String(error),
          },
          { status: 500 }
        );
      }
    }

    // Assign an existing division to a season
    if (seasonDivisionsMatch && request.method === "POST") {
      try {
        const seasonId = Number(seasonDivisionsMatch[1]);
        const body = await request.json<{ division_id?: number }>();

        if (!Number.isInteger(body.division_id) || body.division_id! <= 0) {
          return Response.json(
            { success: false, error: "A valid division ID is required." },
            { status: 400 }
          );
        }

        const season = await env.jcp_portal_db
          .prepare("SELECT id FROM seasons WHERE id = ?")
          .bind(seasonId)
          .first();

        if (!season) {
          return Response.json(
            { success: false, error: "Season not found." },
            { status: 404 }
          );
        }

        const division = await env.jcp_portal_db
          .prepare("SELECT id, is_active FROM divisions WHERE id = ?")
          .bind(body.division_id)
          .first<{ id: number; is_active: number }>();

        if (!division) {
          return Response.json(
            { success: false, error: "Division not found." },
            { status: 404 }
          );
        }

        if (division.is_active !== 1) {
          return Response.json(
            {
              success: false,
              error: "An inactive division cannot be assigned to a season.",
            },
            { status: 409 }
          );
        }

        const result = await env.jcp_portal_db
          .prepare(`
            INSERT INTO season_divisions (season_id, division_id)
            VALUES (?, ?)
            RETURNING id, season_id, division_id, is_active
          `)
          .bind(seasonId, body.division_id)
          .first();

        return Response.json(
          { success: true, assignment: result },
          { status: 201 }
        );
      } catch (error: unknown) {
        const message =
          error instanceof Error ? error.message : String(error);

        return Response.json(
          {
            success: false,
            error: message.includes("UNIQUE")
              ? "This division is already assigned to that season."
              : message,
          },
          { status: message.includes("UNIQUE") ? 409 : 500 }
        );
      }
    }

    // Activate or deactivate a division within a particular season
    const seasonDivisionStatusMatch = path.match(
      /^\/api\/seasons\/(\d+)\/divisions\/(\d+)$/
    );

    if (seasonDivisionStatusMatch && request.method === "PATCH") {
      try {
        const seasonId = Number(seasonDivisionStatusMatch[1]);
        const divisionId = Number(seasonDivisionStatusMatch[2]);
        const body = await request.json<{ is_active?: boolean }>();

        if (typeof body.is_active !== "boolean") {
          return Response.json(
            { success: false, error: "A valid active status is required." },
            { status: 400 }
          );
        }

        const assignment = await env.jcp_portal_db
          .prepare(`
            SELECT id
            FROM season_divisions
            WHERE season_id = ? AND division_id = ?
          `)
          .bind(seasonId, divisionId)
          .first();

        if (!assignment) {
          return Response.json(
            {
              success: false,
              error: "This division is not assigned to that season.",
            },
            { status: 404 }
          );
        }

        if (body.is_active) {
          const division = await env.jcp_portal_db
            .prepare("SELECT is_active FROM divisions WHERE id = ?")
            .bind(divisionId)
            .first<{ is_active: number }>();

          if (!division || division.is_active !== 1) {
            return Response.json(
              {
                success: false,
                error: "This division is globally inactive. Activate it before enabling it for a season.",
              },
              { status: 409 }
            );
          }
        } else {
          const assigned = await env.jcp_portal_db
            .prepare(`
              SELECT COUNT(*) AS count
              FROM teams
              WHERE season_id = ?
                AND division_id = ?
                AND is_active = 1
            `)
            .bind(seasonId, divisionId)
            .first<{ count: number }>();

          if (assigned && assigned.count > 0) {
            return Response.json(
              {
                success: false,
                error: `This division has ${assigned.count} active team(s) in this season. Reassign or deactivate those teams first.`,
              },
              { status: 409 }
            );
          }
        }

        await env.jcp_portal_db
          .prepare(`
            UPDATE season_divisions
            SET is_active = ?
            WHERE season_id = ? AND division_id = ?
          `)
          .bind(body.is_active ? 1 : 0, seasonId, divisionId)
          .run();

        return Response.json({
          success: true,
          message: body.is_active
            ? "Division enabled for this season."
            : "Division disabled for this season.",
        });
      } catch (error: unknown) {
        return Response.json(
          {
            success: false,
            error: error instanceof Error ? error.message : String(error),
          },
          { status: 500 }
        );
      }
    }





    // ==========================================
    // TEAM MANAGEMENT
    // ==========================================

    // Retrieve teams for a season
    if (path === "/api/teams" && request.method === "GET") {
      try {
        const seasonId = Number(url.searchParams.get("season_id"));
        const includeInactive =
          url.searchParams.get("include_inactive") === "true";

        if (!Number.isInteger(seasonId) || seasonId <= 0) {
          return Response.json(
            { success: false, error: "A valid season_id is required." },
            { status: 400 }
          );
        }

        const result = await env.jcp_portal_db
          .prepare(`
            SELECT
              t.id,
              t.season_id,
              t.name,
              t.division_id,
              d.name AS division_name,
              t.area_id,
              a.name AS area_name,
              t.is_active,
              t.created_at
            FROM teams t
            JOIN divisions d ON d.id = t.division_id
            LEFT JOIN areas a ON a.id = t.area_id
            WHERE t.season_id = ?
              AND (? = 1 OR t.is_active = 1)
            ORDER BY d.sort_order, d.name, t.name
          `)
          .bind(seasonId, includeInactive ? 1 : 0)
          .all();

        return Response.json({
          success: true,
          teams: result.results,
        });
      } catch (error: unknown) {
        return Response.json(
          {
            success: false,
            error: error instanceof Error ? error.message : String(error),
          },
          { status: 500 }
        );
      }
    }

    // Create a team
    if (path === "/api/teams" && request.method === "POST") {
      try {
        const body = await request.json<{
          season_id?: number;
          name?: string;
          division_id?: number;
          area_id?: number;
        }>();

        const name = body.name?.trim();

        if (
          !name ||
          !Number.isInteger(body.season_id) ||
          body.season_id! <= 0 ||
          !Number.isInteger(body.division_id) ||
          body.division_id! <= 0 ||
          !Number.isInteger(body.area_id) ||
          body.area_id! <= 0
        ) {
          return Response.json(
            {
              success: false,
              error: "Team name, season, division, and Area are required.",
            },
            { status: 400 }
          );
        }

        const season = await env.jcp_portal_db
          .prepare("SELECT id FROM seasons WHERE id = ?")
          .bind(body.season_id)
          .first();

        if (!season) {
          return Response.json(
            { success: false, error: "Season not found." },
            { status: 404 }
          );
        }

        const division = await env.jcp_portal_db
          .prepare(`
            SELECT d.id
            FROM divisions d
            JOIN season_divisions sd ON sd.division_id = d.id
            WHERE d.id = ?
              AND sd.season_id = ?
              AND d.is_active = 1
              AND sd.is_active = 1
          `)
          .bind(body.division_id, body.season_id)
          .first();

        if (!division) {
          return Response.json(
            {
              success: false,
              error: "The selected division is not active and available for this season.",
            },
            { status: 409 }
          );
        }

        const area = await env.jcp_portal_db
          .prepare("SELECT id FROM areas WHERE id = ? AND is_active = 1")
          .bind(body.area_id)
          .first();

        if (!area) {
          return Response.json(
            { success: false, error: "The selected Area is not active." },
            { status: 409 }
          );
        }

        const result = await env.jcp_portal_db
          .prepare(`
            INSERT INTO teams (season_id, division_id, name, area_id)
            VALUES (?, ?, ?, ?)
            RETURNING id, season_id, division_id, name, area_id, is_active
          `)
          .bind(body.season_id, body.division_id, name, body.area_id)
          .first();

        return Response.json(
          { success: true, team: result },
          { status: 201 }
        );
      } catch (error: unknown) {
        const message =
          error instanceof Error ? error.message : String(error);

        return Response.json(
          {
            success: false,
            error: message.includes("UNIQUE")
              ? "A team with that name already exists in this division and season."
              : message,
          },
          { status: message.includes("UNIQUE") ? 409 : 500 }
        );
      }
    }

    // Edit a team
    const teamMatch = path.match(/^\/api\/teams\/(\d+)$/);

    if (teamMatch && request.method === "PUT") {
      try {
        const id = Number(teamMatch[1]);

        const body = await request.json<{
          name?: string;
          division_id?: number;
          area_id?: number;
        }>();

        const existing = await env.jcp_portal_db
          .prepare(`
            SELECT id, season_id, name, division_id, area_id
            FROM teams
            WHERE id = ?
          `)
          .bind(id)
          .first<{
            id: number;
            season_id: number;
            name: string;
            division_id: number;
            area_id: number | null;
          }>();

        if (!existing) {
          return Response.json(
            { success: false, error: "Team not found." },
            { status: 404 }
          );
        }

        const name = body.name?.trim() || existing.name;
        const divisionId = body.division_id ?? existing.division_id;
        const areaId = body.area_id ?? existing.area_id;

        if (!areaId) {
          return Response.json(
            { success: false, error: "A team must be assigned to an Area." },
            { status: 400 }
          );
        }

        const division = await env.jcp_portal_db
          .prepare(`
            SELECT d.id
            FROM divisions d
            JOIN season_divisions sd ON sd.division_id = d.id
            WHERE d.id = ?
              AND sd.season_id = ?
              AND d.is_active = 1
              AND sd.is_active = 1
          `)
          .bind(divisionId, existing.season_id)
          .first();

        if (!division) {
          return Response.json(
            {
              success: false,
              error: "The selected division is not active and available for this season.",
            },
            { status: 409 }
          );
        }

        const area = await env.jcp_portal_db
          .prepare("SELECT id FROM areas WHERE id = ? AND is_active = 1")
          .bind(areaId)
          .first();

        if (!area) {
          return Response.json(
            { success: false, error: "The selected Area is not active." },
            { status: 409 }
          );
        }

        const result = await env.jcp_portal_db
          .prepare(`
            UPDATE teams
            SET name = ?, division_id = ?, area_id = ?
            WHERE id = ?
            RETURNING id, season_id, division_id, name, area_id, is_active
          `)
          .bind(name, divisionId, areaId, id)
          .first();

        return Response.json({ success: true, team: result });
      } catch (error: unknown) {
        const message =
          error instanceof Error ? error.message : String(error);

        return Response.json(
          {
            success: false,
            error: message.includes("UNIQUE")
              ? "A team with that name already exists in this division and season."
              : message,
          },
          { status: message.includes("UNIQUE") ? 409 : 500 }
        );
      }
    }

    // Activate or deactivate a team
    if (teamMatch && request.method === "PATCH") {
      try {
        const id = Number(teamMatch[1]);
        const body = await request.json<{ is_active?: boolean }>();

        if (typeof body.is_active !== "boolean") {
          return Response.json(
            { success: false, error: "A valid active status is required." },
            { status: 400 }
          );
        }

        const team = await env.jcp_portal_db
          .prepare(`
            SELECT id, season_id, division_id, area_id
            FROM teams
            WHERE id = ?
          `)
          .bind(id)
          .first<{
            id: number;
            season_id: number;
            division_id: number;
            area_id: number | null;
          }>();

        if (!team) {
          return Response.json(
            { success: false, error: "Team not found." },
            { status: 404 }
          );
        }

        if (body.is_active) {
          const validAssignment = await env.jcp_portal_db
            .prepare(`
              SELECT d.id
              FROM divisions d
              JOIN season_divisions sd ON sd.division_id = d.id
              JOIN areas a ON a.id = ?
              WHERE d.id = ?
                AND sd.season_id = ?
                AND d.is_active = 1
                AND sd.is_active = 1
                AND a.is_active = 1
            `)
            .bind(team.area_id, team.division_id, team.season_id)
            .first();

          if (!validAssignment) {
            return Response.json(
              {
                success: false,
                error: "The team's division or Area is inactive. Update those assignments before reactivating the team.",
              },
              { status: 409 }
            );
          }
        }

        await env.jcp_portal_db
          .prepare("UPDATE teams SET is_active = ? WHERE id = ?")
          .bind(body.is_active ? 1 : 0, id)
          .run();

        return Response.json({
          success: true,
          message: body.is_active ? "Team activated." : "Team deactivated.",
        });
      } catch (error: unknown) {
        return Response.json(
          {
            success: false,
            error: error instanceof Error ? error.message : String(error),
          },
          { status: 500 }
        );
      }
    }





    // Retrieve all Areas
    if (path === "/api/areas" && request.method === "GET") {
      try {
        const result = await env.jcp_portal_db
          .prepare(`
            SELECT
              a.id,
              a.name,
              a.is_active,
              a.created_at,
              COUNT(t.id) AS team_count
            FROM areas a
            LEFT JOIN teams t ON t.area_id = a.id
            GROUP BY a.id
            ORDER BY a.name
          `)
          .all();

        return Response.json({
          success: true,
          areas: result.results,
        });
      } catch (error: unknown) {
        return Response.json(
          {
            success: false,
            error: error instanceof Error ? error.message : String(error),
          },
          { status: 500 }
        );
      }
    }

    // Create a new Area
    if (path === "/api/areas" && request.method === "POST") {
      try {
        const body = await request.json<{ name?: string }>();
        const name = body.name?.trim();

        if (!name) {
          return Response.json(
            { success: false, error: "Area name is required." },
            { status: 400 }
          );
        }

        const result = await env.jcp_portal_db
          .prepare(`
            INSERT INTO areas (name)
            VALUES (?)
            RETURNING id, name, is_active, created_at
          `)
          .bind(name)
          .first();

        return Response.json(
          { success: true, area: result },
          { status: 201 }
        );
      } catch (error: unknown) {
        const message =
          error instanceof Error ? error.message : String(error);

        return Response.json(
          {
            success: false,
            error: message.includes("UNIQUE")
              ? "An Area with that name already exists."
              : message,
          },
          { status: message.includes("UNIQUE") ? 409 : 500 }
        );
      }
    }

    // Rename an Area
    const areaMatch = path.match(/^\/api\/areas\/(\d+)$/);

    if (areaMatch && request.method === "PUT") {
      try {
        const id = Number(areaMatch[1]);
        const body = await request.json<{ name?: string }>();
        const name = body.name?.trim();

        if (!name) {
          return Response.json(
            { success: false, error: "Area name is required." },
            { status: 400 }
          );
        }

        const result = await env.jcp_portal_db
          .prepare(`
            UPDATE areas
            SET name = ?, updated_at = CURRENT_TIMESTAMP
            WHERE id = ?
            RETURNING id, name, is_active, created_at
          `)
          .bind(name, id)
          .first();

        if (!result) {
          return Response.json(
            { success: false, error: "Area not found." },
            { status: 404 }
          );
        }

        return Response.json({ success: true, area: result });
      } catch (error: unknown) {
        const message =
          error instanceof Error ? error.message : String(error);

        return Response.json(
          {
            success: false,
            error: message.includes("UNIQUE")
              ? "An Area with that name already exists."
              : message,
          },
          { status: message.includes("UNIQUE") ? 409 : 500 }
        );
      }
    }

    // Activate or deactivate an Area
    if (areaMatch && request.method === "PATCH") {
      try {
        const id = Number(areaMatch[1]);
        const body = await request.json<{ is_active?: boolean }>();

        if (typeof body.is_active !== "boolean") {
          return Response.json(
            { success: false, error: "A valid active status is required." },
            { status: 400 }
          );
        }

        const area = await env.jcp_portal_db
          .prepare("SELECT id FROM areas WHERE id = ?")
          .bind(id)
          .first();

        if (!area) {
          return Response.json(
            { success: false, error: "Area not found." },
            { status: 404 }
          );
        }

        if (!body.is_active) {
          const assigned = await env.jcp_portal_db
            .prepare("SELECT COUNT(*) AS count FROM teams WHERE area_id = ?")
            .bind(id)
            .first<{ count: number }>();

          if (assigned && assigned.count > 0) {
            return Response.json(
              {
                success: false,
                error: `This Area has ${assigned.count} assigned team(s). Reassign those teams before deactivating it.`,
              },
              { status: 409 }
            );
          }
        }

        await env.jcp_portal_db
          .prepare(`
            UPDATE areas
            SET is_active = ?, updated_at = CURRENT_TIMESTAMP
            WHERE id = ?
          `)
          .bind(body.is_active ? 1 : 0, id)
          .run();

        return Response.json({
          success: true,
          message: body.is_active
            ? "Area activated."
            : "Area deactivated.",
        });
      } catch (error: unknown) {
        return Response.json(
          {
            success: false,
            error: error instanceof Error ? error.message : String(error),
          },
          { status: 500 }
        );
      }
    }



    // ==========================================
    // PEOPLE DIRECTORY
    // ==========================================

    // Retrieve people, with active role summaries
    if (path === "/api/people" && request.method === "GET") {
      try {
        const includeInactive = url.searchParams.get("include_inactive") === "true";
        const search = (url.searchParams.get("search") || "").trim();

        const result = await env.jcp_portal_db
          .prepare(`
            SELECT
              p.id,
              p.first_name,
              p.last_name,
              p.email,
              p.phone,
              p.is_active,
              p.created_at,
              p.updated_at,
              COUNT(DISTINCT CASE
                WHEN pta.is_active = 1 AND t.is_active = 1 THEN pta.id
              END) AS active_team_assignment_count,
              COUNT(DISTINCT CASE
                WHEN paa.is_active = 1 AND s.is_active = 1 THEN paa.id
              END) AS active_area_rep_assignment_count
            FROM people p
            LEFT JOIN person_team_assignments pta ON pta.person_id = p.id
            LEFT JOIN teams t ON t.id = pta.team_id
            LEFT JOIN person_area_assignments paa ON paa.person_id = p.id
            LEFT JOIN seasons s ON s.id = paa.season_id
            WHERE (? = 1 OR p.is_active = 1)
              AND (
                ? = ''
                OR p.first_name LIKE ?
                OR p.last_name LIKE ?
                OR COALESCE(p.email, '') LIKE ?
              )
            GROUP BY p.id
            ORDER BY p.last_name, p.first_name
          `)
          .bind(
            includeInactive ? 1 : 0,
            search,
            `%${search}%`,
            `%${search}%`,
            `%${search}%`
          )
          .all();

        return Response.json({ success: true, people: result.results });
      } catch (error: unknown) {
        return Response.json(
          {
            success: false,
            error: error instanceof Error ? error.message : String(error),
          },
          { status: 500 }
        );
      }
    }

    // Create a person
    if (path === "/api/people" && request.method === "POST") {
      try {
        const body = await request.json<{
          first_name?: string;
          last_name?: string;
          email?: string | null;
          phone?: string | null;
        }>();

        const firstName = body.first_name?.trim();
        const lastName = body.last_name?.trim();
        const email = body.email?.trim().toLowerCase() || null;
        const phone = body.phone?.trim() || null;

        if (!firstName || !lastName) {
          return Response.json(
            { success: false, error: "First name and last name are required." },
            { status: 400 }
          );
        }

        const result = await env.jcp_portal_db
          .prepare(`
            INSERT INTO people (first_name, last_name, email, phone)
            VALUES (?, ?, ?, ?)
            RETURNING id, first_name, last_name, email, phone, is_active, created_at
          `)
          .bind(firstName, lastName, email, phone)
          .first();

        return Response.json({ success: true, person: result }, { status: 201 });
      } catch (error: unknown) {
        const message = error instanceof Error ? error.message : String(error);
        const duplicateEmail = message.includes("UNIQUE");
        return Response.json(
          {
            success: false,
            error: duplicateEmail
              ? "A person with that email address already exists."
              : message,
          },
          { status: duplicateEmail ? 409 : 500 }
        );
      }
    }

    const personMatch = path.match(/^\/api\/people\/(\d+)$/);

    // Retrieve one person and their assignments
    if (personMatch && request.method === "GET") {
      try {
        const personId = Number(personMatch[1]);
        const person = await env.jcp_portal_db
          .prepare(`
            SELECT id, first_name, last_name, email, phone, is_active, created_at, updated_at
            FROM people
            WHERE id = ?
          `)
          .bind(personId)
          .first();

        if (!person) {
          return Response.json(
            { success: false, error: "Person not found." },
            { status: 404 }
          );
        }

        const teamAssignments = await env.jcp_portal_db
          .prepare(`
            SELECT
              pta.id AS assignment_id,
              pta.person_id,
              pta.team_id,
              pta.role,
              pta.is_active,
              pta.assigned_at,
              t.name AS team_name,
              t.season_id,
              s.name AS season_name,
              d.name AS division_name,
              a.name AS area_name
            FROM person_team_assignments pta
            JOIN teams t ON t.id = pta.team_id
            JOIN seasons s ON s.id = t.season_id
            JOIN divisions d ON d.id = t.division_id
            LEFT JOIN areas a ON a.id = t.area_id
            WHERE pta.person_id = ?
            ORDER BY s.start_date DESC, d.sort_order, t.name, pta.role
          `)
          .bind(personId)
          .all();

        const areaAssignments = await env.jcp_portal_db
          .prepare(`
            SELECT
              paa.id AS assignment_id,
              paa.person_id,
              paa.area_id,
              paa.season_id,
              paa.is_active,
              paa.assigned_at,
              a.name AS area_name,
              s.name AS season_name
            FROM person_area_assignments paa
            JOIN areas a ON a.id = paa.area_id
            JOIN seasons s ON s.id = paa.season_id
            WHERE paa.person_id = ?
            ORDER BY s.start_date DESC, s.name
          `)
          .bind(personId)
          .all();

        return Response.json({
          success: true,
          person,
          team_assignments: teamAssignments.results,
          area_assignments: areaAssignments.results,
        });
      } catch (error: unknown) {
        return Response.json(
          {
            success: false,
            error: error instanceof Error ? error.message : String(error),
          },
          { status: 500 }
        );
      }
    }

    // Edit a person's profile
    if (personMatch && request.method === "PUT") {
      try {
        const personId = Number(personMatch[1]);
        const body = await request.json<{
          first_name?: string;
          last_name?: string;
          email?: string | null;
          phone?: string | null;
        }>();

        const existing = await env.jcp_portal_db
          .prepare("SELECT id, first_name, last_name, email, phone FROM people WHERE id = ?")
          .bind(personId)
          .first<{
            id: number;
            first_name: string;
            last_name: string;
            email: string | null;
            phone: string | null;
          }>();

        if (!existing) {
          return Response.json(
            { success: false, error: "Person not found." },
            { status: 404 }
          );
        }

        const firstName = body.first_name?.trim() ?? existing.first_name;
        const lastName = body.last_name?.trim() ?? existing.last_name;
        const email =
          body.email === undefined
            ? existing.email
            : body.email?.trim().toLowerCase() || null;
        const phone =
          body.phone === undefined
            ? existing.phone
            : body.phone?.trim() || null;

        if (!firstName || !lastName) {
          return Response.json(
            { success: false, error: "First name and last name are required." },
            { status: 400 }
          );
        }

        const result = await env.jcp_portal_db
          .prepare(`
            UPDATE people
            SET first_name = ?, last_name = ?, email = ?, phone = ?,
                updated_at = CURRENT_TIMESTAMP
            WHERE id = ?
            RETURNING id, first_name, last_name, email, phone, is_active, created_at, updated_at
          `)
          .bind(firstName, lastName, email, phone, personId)
          .first();

        return Response.json({ success: true, person: result });
      } catch (error: unknown) {
        const message = error instanceof Error ? error.message : String(error);
        const duplicateEmail = message.includes("UNIQUE");
        return Response.json(
          {
            success: false,
            error: duplicateEmail
              ? "A person with that email address already exists."
              : message,
          },
          { status: duplicateEmail ? 409 : 500 }
        );
      }
    }

    // Activate or deactivate a person (assignments are retained)
    if (personMatch && request.method === "PATCH") {
      try {
        const personId = Number(personMatch[1]);
        const body = await request.json<{ is_active?: boolean }>();

        if (typeof body.is_active !== "boolean") {
          return Response.json(
            { success: false, error: "A valid active status is required." },
            { status: 400 }
          );
        }

        const result = await env.jcp_portal_db
          .prepare(`
            UPDATE people
            SET is_active = ?, updated_at = CURRENT_TIMESTAMP
            WHERE id = ?
            RETURNING id, first_name, last_name, email, phone, is_active
          `)
          .bind(body.is_active ? 1 : 0, personId)
          .first();

        if (!result) {
          return Response.json(
            { success: false, error: "Person not found." },
            { status: 404 }
          );
        }

        return Response.json({
          success: true,
          person: result,
          message: body.is_active ? "Person activated." : "Person deactivated.",
        });
      } catch (error: unknown) {
        return Response.json(
          {
            success: false,
            error: error instanceof Error ? error.message : String(error),
          },
          { status: 500 }
        );
      }
    }

    // ==========================================
    // PERSON / TEAM ASSIGNMENTS
    // ==========================================

    const personTeamAssignmentsMatch = path.match(
      /^\/api\/people\/(\d+)\/team-assignments$/
    );

    if (personTeamAssignmentsMatch && request.method === "GET") {
      try {
        const personId = Number(personTeamAssignmentsMatch[1]);
        const seasonId = Number(url.searchParams.get("season_id"));
        const includeInactive = url.searchParams.get("include_inactive") === "true";

        const person = await env.jcp_portal_db
          .prepare("SELECT id FROM people WHERE id = ?")
          .bind(personId)
          .first();

        if (!person) {
          return Response.json(
            { success: false, error: "Person not found." },
            { status: 404 }
          );
        }

        const result = await env.jcp_portal_db
          .prepare(`
            SELECT
              pta.id AS assignment_id,
              pta.person_id,
              pta.team_id,
              pta.role,
              pta.is_active,
              pta.assigned_at,
              t.name AS team_name,
              t.season_id,
              s.name AS season_name,
              d.name AS division_name,
              a.name AS area_name
            FROM person_team_assignments pta
            JOIN teams t ON t.id = pta.team_id
            JOIN seasons s ON s.id = t.season_id
            JOIN divisions d ON d.id = t.division_id
            LEFT JOIN areas a ON a.id = t.area_id
            WHERE pta.person_id = ?
              AND (? = 0 OR t.season_id = ?)
              AND (? = 1 OR pta.is_active = 1)
            ORDER BY s.start_date DESC, d.sort_order, t.name, pta.role
          `)
          .bind(
            personId,
            Number.isInteger(seasonId) && seasonId > 0 ? 1 : 0,
            seasonId,
            includeInactive ? 1 : 0
          )
          .all();

        return Response.json({ success: true, assignments: result.results });
      } catch (error: unknown) {
        return Response.json(
          {
            success: false,
            error: error instanceof Error ? error.message : String(error),
          },
          { status: 500 }
        );
      }
    }

    if (personTeamAssignmentsMatch && request.method === "POST") {
      try {
        const personId = Number(personTeamAssignmentsMatch[1]);
        const body = await request.json<{ team_id?: number; role?: string }>();
        const role = body.role?.trim();

        if (!Number.isInteger(body.team_id) || body.team_id! <= 0 || !role) {
          return Response.json(
            { success: false, error: "A valid team and assignment role are required." },
            { status: 400 }
          );
        }

        const person = await env.jcp_portal_db
          .prepare("SELECT id, is_active FROM people WHERE id = ?")
          .bind(personId)
          .first<{ id: number; is_active: number }>();

        if (!person) {
          return Response.json(
            { success: false, error: "Person not found." },
            { status: 404 }
          );
        }
        if (person.is_active !== 1) {
          return Response.json(
            { success: false, error: "Activate this person before assigning them to a team." },
            { status: 409 }
          );
        }

        const team = await env.jcp_portal_db
          .prepare(`
            SELECT t.id
            FROM teams t
            JOIN divisions d ON d.id = t.division_id
            JOIN season_divisions sd
              ON sd.season_id = t.season_id AND sd.division_id = t.division_id
            WHERE t.id = ?
              AND t.is_active = 1
              AND d.is_active = 1
              AND sd.is_active = 1
          `)
          .bind(body.team_id)
          .first();

        if (!team) {
          return Response.json(
            { success: false, error: "The selected team is not active and available for its season." },
            { status: 409 }
          );
        }

        const result = await env.jcp_portal_db
          .prepare(`
            INSERT INTO person_team_assignments (person_id, team_id, role)
            VALUES (?, ?, ?)
            RETURNING id, person_id, team_id, role, is_active, assigned_at
          `)
          .bind(personId, body.team_id, role)
          .first();

        return Response.json({ success: true, assignment: result }, { status: 201 });
      } catch (error: unknown) {
        const message = error instanceof Error ? error.message : String(error);
        const duplicate = message.includes("UNIQUE");
        return Response.json(
          {
            success: false,
            error: duplicate
              ? "This person already has that role assignment for this team."
              : message,
          },
          { status: duplicate ? 409 : 500 }
        );
      }
    }

    const personTeamAssignmentMatch = path.match(
      /^\/api\/people\/(\d+)\/team-assignments\/(\d+)$/
    );

    if (personTeamAssignmentMatch && request.method === "PATCH") {
      try {
        const personId = Number(personTeamAssignmentMatch[1]);
        const assignmentId = Number(personTeamAssignmentMatch[2]);
        const body = await request.json<{ is_active?: boolean; role?: string }>();

        if (
          body.is_active === undefined &&
          body.role === undefined
        ) {
          return Response.json(
            { success: false, error: "Provide an active status or role to update." },
            { status: 400 }
          );
        }
        if (body.is_active !== undefined && typeof body.is_active !== "boolean") {
          return Response.json(
            { success: false, error: "A valid active status is required." },
            { status: 400 }
          );
        }
        if (body.role !== undefined && !body.role.trim()) {
          return Response.json(
            { success: false, error: "Assignment role cannot be blank." },
            { status: 400 }
          );
        }

        const existing = await env.jcp_portal_db
          .prepare(`
            SELECT id, role, is_active
            FROM person_team_assignments
            WHERE id = ? AND person_id = ?
          `)
          .bind(assignmentId, personId)
          .first<{ id: number; role: string; is_active: number }>();

        if (!existing) {
          return Response.json(
            { success: false, error: "Team assignment not found." },
            { status: 404 }
          );
        }

        const role = body.role?.trim() ?? existing.role;
        const isActive =
          body.is_active === undefined ? existing.is_active : body.is_active ? 1 : 0;

        const result = await env.jcp_portal_db
          .prepare(`
            UPDATE person_team_assignments
            SET role = ?, is_active = ?
            WHERE id = ? AND person_id = ?
            RETURNING id, person_id, team_id, role, is_active, assigned_at
          `)
          .bind(role, isActive, assignmentId, personId)
          .first();

        return Response.json({ success: true, assignment: result });
      } catch (error: unknown) {
        const message = error instanceof Error ? error.message : String(error);
        const duplicate = message.includes("UNIQUE");
        return Response.json(
          {
            success: false,
            error: duplicate
              ? "This person already has that role assignment for this team."
              : message,
          },
          { status: duplicate ? 409 : 500 }
        );
      }
    }

    // ==========================================
    // PERSON / AREA REP ASSIGNMENTS
    // ==========================================

    const personAreaAssignmentsMatch = path.match(
      /^\/api\/people\/(\d+)\/area-assignments$/
    );

    if (personAreaAssignmentsMatch && request.method === "GET") {
      try {
        const personId = Number(personAreaAssignmentsMatch[1]);
        const includeInactive = url.searchParams.get("include_inactive") === "true";

        const result = await env.jcp_portal_db
          .prepare(`
            SELECT
              paa.id AS assignment_id,
              paa.person_id,
              paa.area_id,
              paa.season_id,
              paa.is_active,
              paa.assigned_at,
              a.name AS area_name,
              s.name AS season_name
            FROM person_area_assignments paa
            JOIN areas a ON a.id = paa.area_id
            JOIN seasons s ON s.id = paa.season_id
            WHERE paa.person_id = ?
              AND (? = 1 OR paa.is_active = 1)
            ORDER BY s.start_date DESC, s.name
          `)
          .bind(personId, includeInactive ? 1 : 0)
          .all();

        return Response.json({ success: true, assignments: result.results });
      } catch (error: unknown) {
        return Response.json(
          {
            success: false,
            error: error instanceof Error ? error.message : String(error),
          },
          { status: 500 }
        );
      }
    }

    if (personAreaAssignmentsMatch && request.method === "POST") {
      try {
        const personId = Number(personAreaAssignmentsMatch[1]);
        const body = await request.json<{ area_id?: number; season_id?: number }>();

        if (
          !Number.isInteger(body.area_id) || body.area_id! <= 0 ||
          !Number.isInteger(body.season_id) || body.season_id! <= 0
        ) {
          return Response.json(
            { success: false, error: "A valid Area and season are required." },
            { status: 400 }
          );
        }

        const person = await env.jcp_portal_db
          .prepare("SELECT id, is_active FROM people WHERE id = ?")
          .bind(personId)
          .first<{ id: number; is_active: number }>();

        if (!person) {
          return Response.json(
            { success: false, error: "Person not found." },
            { status: 404 }
          );
        }
        if (person.is_active !== 1) {
          return Response.json(
            { success: false, error: "Activate this person before assigning an Area Rep role." },
            { status: 409 }
          );
        }

        const area = await env.jcp_portal_db
          .prepare("SELECT id FROM areas WHERE id = ? AND is_active = 1")
          .bind(body.area_id)
          .first();
        if (!area) {
          return Response.json(
            { success: false, error: "The selected Area is not active." },
            { status: 409 }
          );
        }

        const season = await env.jcp_portal_db
          .prepare("SELECT id FROM seasons WHERE id = ?")
          .bind(body.season_id)
          .first();
        if (!season) {
          return Response.json(
            { success: false, error: "Season not found." },
            { status: 404 }
          );
        }

        const result = await env.jcp_portal_db
          .prepare(`
            INSERT INTO person_area_assignments (person_id, area_id, season_id)
            VALUES (?, ?, ?)
            RETURNING id, person_id, area_id, season_id, is_active, assigned_at
          `)
          .bind(personId, body.area_id, body.season_id)
          .first();

        return Response.json({ success: true, assignment: result }, { status: 201 });
      } catch (error: unknown) {
        const message = error instanceof Error ? error.message : String(error);
        const duplicate = message.includes("UNIQUE");
        return Response.json(
          {
            success: false,
            error: duplicate
              ? "This person already has an Area Rep assignment for that season. Edit the existing assignment to change Areas."
              : message,
          },
          { status: duplicate ? 409 : 500 }
        );
      }
    }

    const personAreaAssignmentMatch = path.match(
      /^\/api\/people\/(\d+)\/area-assignments\/(\d+)$/
    );

    // Change the Area for an existing season assignment
    if (personAreaAssignmentMatch && request.method === "PUT") {
      try {
        const personId = Number(personAreaAssignmentMatch[1]);
        const assignmentId = Number(personAreaAssignmentMatch[2]);
        const body = await request.json<{ area_id?: number }>();

        if (!Number.isInteger(body.area_id) || body.area_id! <= 0) {
          return Response.json(
            { success: false, error: "A valid Area ID is required." },
            { status: 400 }
          );
        }

        const area = await env.jcp_portal_db
          .prepare("SELECT id FROM areas WHERE id = ? AND is_active = 1")
          .bind(body.area_id)
          .first();
        if (!area) {
          return Response.json(
            { success: false, error: "The selected Area is not active." },
            { status: 409 }
          );
        }

        const result = await env.jcp_portal_db
          .prepare(`
            UPDATE person_area_assignments
            SET area_id = ?
            WHERE id = ? AND person_id = ?
            RETURNING id, person_id, area_id, season_id, is_active, assigned_at
          `)
          .bind(body.area_id, assignmentId, personId)
          .first();

        if (!result) {
          return Response.json(
            { success: false, error: "Area Rep assignment not found." },
            { status: 404 }
          );
        }

        return Response.json({ success: true, assignment: result });
      } catch (error: unknown) {
        return Response.json(
          {
            success: false,
            error: error instanceof Error ? error.message : String(error),
          },
          { status: 500 }
        );
      }
    }

    // Activate or deactivate an Area Rep assignment
    if (personAreaAssignmentMatch && request.method === "PATCH") {
      try {
        const personId = Number(personAreaAssignmentMatch[1]);
        const assignmentId = Number(personAreaAssignmentMatch[2]);
        const body = await request.json<{ is_active?: boolean }>();

        if (typeof body.is_active !== "boolean") {
          return Response.json(
            { success: false, error: "A valid active status is required." },
            { status: 400 }
          );
        }

        const result = await env.jcp_portal_db
          .prepare(`
            UPDATE person_area_assignments
            SET is_active = ?
            WHERE id = ? AND person_id = ?
            RETURNING id, person_id, area_id, season_id, is_active, assigned_at
          `)
          .bind(body.is_active ? 1 : 0, assignmentId, personId)
          .first();

        if (!result) {
          return Response.json(
            { success: false, error: "Area Rep assignment not found." },
            { status: 404 }
          );
        }

        return Response.json({ success: true, assignment: result });
      } catch (error: unknown) {
        return Response.json(
          {
            success: false,
            error: error instanceof Error ? error.message : String(error),
          },
          { status: 500 }
        );
      }
    }

    return new Response("Not Found", { status: 404 });
  },
} satisfies ExportedHandler<Env>;

#!/usr/bin/env node
/**
 * Minimal stateful HTTP boundary stand-in for Nook's web verification when
 * neither PostgreSQL nor Docker is available on the host.
 *
 * Implements the HTTP contract consumed by apps/web (Vite dev server) so UI
 * routing, forms, state persistence across reloads, and client-side rendering
 * can be exercised in isolation. Explicitly marks /api/health with
 * mode="web-standin" so Doctor and reports never confuse this with a full
 * PostgreSQL-backed API run.
 */

import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";

const PORT = Number.parseInt(process.env.NOOK_API_PORT || "14337", 10);
const WEB_ORIGIN = process.env.NOOK_WEB_ORIGIN || "http://127.0.0.1:15173";
const STATE_PATH =
  process.env.NOOK_STANDIN_STATE || "/tmp/nook-verify-standin-state.json";
const ASSETS_DIR = path.join(path.dirname(STATE_PATH), "standin-assets");
const COMMIT_SHA = process.env.NOOK_COMMIT_SHA || "unknown";

function defaultState() {
  return {
    users: [],
    sessions: [],
    workspaces: [],
    members: [],
    projects: [],
    columns: [],
    tasks: [],
    relations: [],
    timeEntries: [],
    labels: [],
    notifications: [],
    assets: [],
  };
}

function loadState() {
  try {
    if (fs.existsSync(STATE_PATH)) {
      return JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));
    }
  } catch {
    // Fall back to fresh state on parse failure
  }
  const initial = defaultState();
  saveState(initial);
  return initial;
}

function saveState(state) {
  fs.mkdirSync(path.dirname(STATE_PATH), { recursive: true });
  const tmp = `${STATE_PATH}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(state, null, 2));
  fs.renameSync(tmp, STATE_PATH);
}

let state = loadState();

const DEFAULT_COLUMNS = [
  { slug: "to-do", name: "To Do", icon: "circle", color: null, isFinal: false, position: 0 },
  { slug: "in-progress", name: "In Progress", icon: "clock", color: null, isFinal: false, position: 1 },
  { slug: "in-review", name: "In Review", icon: "eye", color: null, isFinal: false, position: 2 },
  { slug: "done", name: "Done", icon: "check-circle", color: null, isFinal: true, position: 3 },
];

function nowIso() {
  return new Date().toISOString();
}

function uid(prefix) {
  return `${prefix}_${crypto.randomBytes(6).toString("hex")}`;
}

function readRawBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on("data", (chunk) => chunks.push(chunk));
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on("data", (chunk) => chunks.push(chunk));
    req.on("end", () => {
      const raw = Buffer.concat(chunks).toString("utf8").trim();
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch (err) {
        reject(err);
      }
    });
    req.on("error", reject);
  });
}

function parseCookies(header) {
  const map = {};
  if (!header) return map;
  for (const part of header.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    map[part.slice(0, idx).trim()] = decodeURIComponent(part.slice(idx + 1).trim());
  }
  return map;
}

function getSessionFromReq(req) {
  const cookies = parseCookies(req.headers.cookie);
  const token =
    cookies["better-auth.session_token"] ||
    cookies["nook_verify_session"] ||
    (req.headers.authorization?.startsWith("Bearer ")
      ? req.headers.authorization.slice(7).trim()
      : null);
  if (!token) return null;
  const session = state.sessions.find((s) => s.token === token);
  if (!session) return null;
  const user = state.users.find((u) => u.id === session.userId);
  if (!user) return null;
  return { session, user };
}

function setCors(req, res) {
  const origin = req.headers.origin;
  const isLoopbackSamePort =
    typeof origin === "string" &&
    /^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(origin) &&
    origin.split(":").pop() === WEB_ORIGIN.split(":").pop();
  const allowed = origin === WEB_ORIGIN || isLoopbackSamePort ? origin : WEB_ORIGIN;
  res.setHeader("Access-Control-Allow-Origin", allowed);
  res.setHeader("Access-Control-Allow-Credentials", "true");
  res.setHeader(
    "Access-Control-Allow-Headers",
    "Content-Type, Authorization, X-Kaneo-Window-Id, X-Invitation-Id, X-Api-Key",
  );
  res.setHeader(
    "Access-Control-Allow-Methods",
    "GET, POST, PUT, PATCH, DELETE, OPTIONS",
  );
  res.setHeader("Vary", "Origin");
}

function sendJson(req, res, status, payload, extraHeaders = {}) {
  setCors(req, res);
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    ...extraHeaders,
  });
  res.end(body);
}

function setSessionCookieHeader(token) {
  return {
    "Set-Cookie": `better-auth.session_token=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax`,
  };
}

function clearSessionCookieHeader() {
  return {
    "Set-Cookie":
      "better-auth.session_token=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax",
  };
}

function buildConfig() {
  return {
    isCloud: false,
    instanceName: "Kaneo",
    disableRegistration: false,
    disablePasswordRegistration: false,
    disableEmailOtpSignIn: true,
    disableWorkspaceCreation: false,
    disabledIntegrations: [],
    isDemoMode: false,
    hasSmtp: false,
    hasImageUploads: false,
    hasGithubSignIn: false,
    hasGoogleSignIn: false,
    hasDiscordSignIn: false,
    hasCustomOAuth: false,
    hasGuestAccess: false,
    disableLoginForm: false,
    customOAuthName: null,
    customOAuthAutoLogin: false,
    customOAuthLogoutUrl: null,
    customOAuthManagedProfileFields: [],
    customOAuthAccountUrl: null,
    billingEnabled: false,
  };
}

function projectColumns(projectId) {
  let cols = state.columns.filter((c) => c.projectId === projectId);
  if (cols.length === 0) {
    cols = DEFAULT_COLUMNS.map((c) => ({
      id: uid("col"),
      projectId,
      ...c,
    }));
    state.columns.push(...cols);
    saveState(state);
  }
  return cols.sort((a, b) => a.position - b.position);
}

function serializeBoardTask(task) {
  const user = task.userId ? state.users.find((u) => u.id === task.userId) : null;
  const childRels = state.relations.filter(
    (r) => r.sourceTaskId === task.id && r.relationType === "subtask",
  );
  const parentRels = state.relations.filter(
    (r) => r.targetTaskId === task.id && r.relationType === "subtask",
  );
  const childTasks = childRels
    .map((r) => state.tasks.find((t) => t.id === r.targetTaskId))
    .filter(Boolean);
  const completedChildren = childTasks.filter((t) => t.status === "done").length;

  return {
    id: task.id,
    title: task.title,
    number: task.number,
    description: task.description ?? null,
    status: task.status,
    priority: task.priority || "no-priority",
    startDate: task.startDate ?? null,
    dueDate: task.dueDate ?? null,
    completedAt: task.completedAt ?? null,
    recurrence: null,
    position: task.position ?? 0,
    createdAt: task.createdAt,
    userId: task.userId ?? null,
    assigneeName: user?.name ?? null,
    assigneeId: user?.id ?? null,
    assigneeImage: null,
    projectId: task.projectId,
    isSubtask: parentRels.length > 0,
    subtaskCounts: { completed: completedChildren, total: childTasks.length },
    subtaskParents: parentRels
      .map((r) => state.tasks.find((t) => t.id === r.sourceTaskId))
      .filter(Boolean)
      .map((p) => ({ id: p.id, title: p.title, projectId: p.projectId })),
    labels: [],
    externalLinks: [],
    t3CodeLinks: [],
  };
}

function buildBoardResponse(project) {
  const cols = projectColumns(project.id);
  const projectTasks = state.tasks.filter((t) => t.projectId === project.id);
  const columns = cols.map((col) => ({
    id: col.slug,
    columnId: col.id,
    slug: col.slug,
    name: col.name,
    icon: col.icon,
    color: col.color,
    isFinal: col.isFinal,
    position: col.position,
    tasks: projectTasks
      .filter((t) => t.status === col.slug)
      .sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
      .map(serializeBoardTask),
  }));

  return {
    data: {
      id: project.id,
      name: project.name,
      slug: project.slug,
      icon: project.icon ?? "Layout",
      description: project.description ?? null,
      isPublic: false,
      includeSubtasks: true,
      workspaceId: project.workspaceId,
      backgroundVersion: null,
      columns,
      archivedTasks: projectTasks
        .filter((t) => t.status === "archived")
        .map(serializeBoardTask),
      plannedTasks: projectTasks
        .filter((t) => t.status === "planned")
        .map(serializeBoardTask),
    },
    pagination: {
      total: projectTasks.length,
      page: 1,
      pageSize: 100,
      totalPages: 1,
      relatedPage: 1,
      relatedPageSize: 100,
      relatedTotalPages: 1,
    },
  };
}

function buildProjectSummary(project) {
  const projectTasks = state.tasks.filter((t) => t.projectId === project.id);
  const done = projectTasks.filter((t) => t.status === "done").length;
  return {
    ...project,
    statistics: {
      totalTasks: projectTasks.length,
      completedTasks: done,
      completionPercentage:
        projectTasks.length === 0
          ? 0
          : Math.round((done / projectTasks.length) * 100),
      dueDate: null,
    },
  };
}

function isFinalStandinStatus(cols, status) {
  const matched = cols.find((c) => c.slug === status);
  if (matched) return Boolean(matched.isFinal);
  return status === "done" || status === "canceled";
}

function createTaskRecord(projectId, body) {
  const existing = state.tasks.filter((t) => t.projectId === projectId);
  const nextNumber =
    existing.reduce((max, t) => Math.max(max, t.number || 0), 0) + 1;
  const cols = projectColumns(projectId);
  const requestedStatus = body.status || cols[0]?.slug || "to-do";
  const matchedCol = cols.find((c) => c.slug === requestedStatus) || cols[0];
  const createdAt = nowIso();
  const task = {
    id: body.creationId || uid("task"),
    projectId,
    number: nextNumber,
    position: existing.filter((t) => t.status === matchedCol.slug).length,
    title: String(body.title || "").trim(),
    description: body.description ?? null,
    status: matchedCol.slug,
    columnId: matchedCol.id,
    priority: body.priority || "no-priority",
    startDate: body.startDate ?? null,
    dueDate: body.dueDate ?? null,
    completedAt: isFinalStandinStatus(cols, matchedCol.slug) ? createdAt : null,
    userId: body.userId ?? null,
    createdAt,
    updatedAt: createdAt,
  };
  state.tasks.push(task);
  if (body.parentTaskId) {
    state.relations.push({
      id: uid("rel"),
      sourceTaskId: body.parentTaskId,
      targetTaskId: task.id,
      relationType: "subtask",
      createdAt: nowIso(),
    });
  }
  saveState(state);
  return task;
}

const server = http.createServer(async (req, res) => {
  if (req.method === "OPTIONS") {
    setCors(req, res);
    res.writeHead(204);
    res.end();
    return;
  }

  const url = new URL(req.url || "/", `http://127.0.0.1:${PORT}`);
  const pathname = url.pathname.replace(/\/+$/, "") || "/";
  const method = req.method || "GET";

  try {
    // Public health & status
    if (method === "GET" && pathname === "/api/health") {
      return sendJson(req, res, 200, {
        status: "ok",
        mode: "web-standin",
        commitSha: COMMIT_SHA,
        statePath: STATE_PATH,
      });
    }

    if (method === "GET" && pathname === "/api/config") {
      return sendJson(req, res, 200, buildConfig());
    }

    if (method === "GET" && pathname === "/api/instance/status") {
      return sendJson(req, res, 200, {
        hasUsers: state.users.length > 0,
        hasAdmin: state.users.some((u) => u.role === "admin"),
      });
    }

    // Better Auth endpoints
    if (method === "GET" && pathname === "/api/auth/get-session") {
      const auth = getSessionFromReq(req);
      return sendJson(req, res, 200, auth ? { session: auth.session, user: auth.user } : null);
    }

    if (method === "POST" && pathname === "/api/auth/sign-up/email") {
      const body = await readJsonBody(req);
      const email = String(body.email || "").trim().toLowerCase();
      const name = String(body.name || "").trim();
      const password = String(body.password || "");
      if (!email || !name || password.length < 8) {
        return sendJson(req, res, 400, {
          code: "INVALID_INPUT",
          message: "Name, valid email, and password (min 8 chars) are required",
        });
      }
      if (state.users.some((u) => u.email === email)) {
        return sendJson(req, res, 422, {
          code: "USER_ALREADY_EXISTS",
          message: "User already exists",
        });
      }
      const isFirst = state.users.length === 0;
      const user = {
        id: uid("usr"),
        name,
        email,
        password,
        emailVerified: true,
        image: null,
        role: isFirst ? "admin" : "user",
        locale: "en-US",
        createdAt: nowIso(),
        updatedAt: nowIso(),
      };
      const token = uid("tok");
      const session = {
        id: uid("ses"),
        token,
        userId: user.id,
        activeOrganizationId: null,
        expiresAt: new Date(Date.now() + 86400 * 1000).toISOString(),
        createdAt: nowIso(),
        updatedAt: nowIso(),
      };
      state.users.push(user);
      state.sessions.push(session);
      saveState(state);
      const { password: _pw, ...safeUser } = user;
      return sendJson(
        req,
        res,
        200,
        { token, user: safeUser, session },
        setSessionCookieHeader(token),
      );
    }

    if (method === "POST" && pathname === "/api/auth/sign-in/email") {
      const body = await readJsonBody(req);
      const email = String(body.email || "").trim().toLowerCase();
      const password = String(body.password || "");
      const user = state.users.find(
        (u) => u.email === email && u.password === password,
      );
      if (!user) {
        return sendJson(req, res, 401, {
          code: "INVALID_EMAIL_OR_PASSWORD",
          message: "Invalid email or password",
        });
      }
      const membership = state.members.find((m) => m.userId === user.id);
      const token = uid("tok");
      const session = {
        id: uid("ses"),
        token,
        userId: user.id,
        activeOrganizationId: membership?.organizationId ?? null,
        expiresAt: new Date(Date.now() + 86400 * 1000).toISOString(),
        createdAt: nowIso(),
        updatedAt: nowIso(),
      };
      state.sessions.push(session);
      saveState(state);
      const { password: _pw, ...safeUser } = user;
      return sendJson(
        req,
        res,
        200,
        { token, user: safeUser, session },
        setSessionCookieHeader(token),
      );
    }

    if (method === "POST" && pathname === "/api/auth/sign-out") {
      const auth = getSessionFromReq(req);
      if (auth) {
        state.sessions = state.sessions.filter((s) => s.id !== auth.session.id);
        saveState(state);
      }
      return sendJson(req, res, 200, { success: true }, clearSessionCookieHeader());
    }

    // Authenticated gate
    const auth = getSessionFromReq(req);
    if (!auth) {
      return sendJson(req, res, 401, { message: "Unauthorized" });
    }

    // Organization (workspace) Better Auth endpoints
    if (method === "GET" && pathname === "/api/auth/organization/list") {
      const memberOrgIds = new Set(
        state.members
          .filter((m) => m.userId === auth.user.id)
          .map((m) => m.organizationId),
      );
      return sendJson(
        req,
        res,
        200,
        state.workspaces.filter((w) => memberOrgIds.has(w.id)),
      );
    }

    if (method === "POST" && pathname === "/api/auth/organization/create") {
      const body = await readJsonBody(req);
      const ws = {
        id: uid("ws"),
        name: String(body.name || "").trim(),
        slug:
          String(body.slug || "").trim() ||
          `${String(body.name || "ws").toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${crypto.randomBytes(2).toString("hex")}`,
        logo: null,
        metadata: null,
        createdAt: nowIso(),
        archivedAt: null,
      };
      state.workspaces.push(ws);
      state.members.push({
        id: uid("mem"),
        organizationId: ws.id,
        userId: auth.user.id,
        role: "owner",
        createdAt: nowIso(),
        user: {
          id: auth.user.id,
          name: auth.user.name,
          email: auth.user.email,
          image: null,
        },
      });
      auth.session.activeOrganizationId = ws.id;
      saveState(state);
      return sendJson(req, res, 200, ws);
    }

    if (method === "POST" && pathname === "/api/auth/organization/set-active") {
      const body = await readJsonBody(req);
      const ws = state.workspaces.find((w) => w.id === body.organizationId);
      if (!ws) return sendJson(req, res, 404, { message: "Workspace not found" });
      auth.session.activeOrganizationId = ws.id;
      saveState(state);
      return sendJson(req, res, 200, ws);
    }

    if (
      method === "GET" &&
      pathname === "/api/auth/organization/get-full-organization"
    ) {
      const orgId =
        url.searchParams.get("organizationId") ||
        auth.session.activeOrganizationId;
      const ws = state.workspaces.find((w) => w.id === orgId);
      if (!ws) return sendJson(req, res, 200, null);
      return sendJson(req, res, 200, {
        ...ws,
        members: state.members.filter((m) => m.organizationId === ws.id),
        invitations: [],
      });
    }

    if (
      method === "GET" &&
      pathname === "/api/auth/organization/get-active-member"
    ) {
      const orgId = auth.session.activeOrganizationId;
      const member =
        state.members.find(
          (m) => m.organizationId === orgId && m.userId === auth.user.id,
        ) || state.members.find((m) => m.userId === auth.user.id);
      return sendJson(req, res, 200, member || null);
    }

    if (
      method === "GET" &&
      pathname === "/api/auth/organization/get-active-member-role"
    ) {
      return sendJson(req, res, 200, { role: "owner" });
    }

    if (
      method === "GET" &&
      pathname === "/api/auth/organization/list-user-invitations"
    ) {
      return sendJson(req, res, 200, []);
    }

    if (
      method === "GET" &&
      pathname === "/api/auth/organization/list-members"
    ) {
      const orgId =
        url.searchParams.get("organizationId") ||
        auth.session.activeOrganizationId;
      const members = state.members.filter(
        (m) => !orgId || m.organizationId === orgId,
      );
      return sendJson(req, res, 200, { members, total: members.length });
    }

    if (
      method === "POST" &&
      pathname === "/api/auth/organization/has-permission"
    ) {
      return sendJson(req, res, 200, { success: true });
    }

    // Projects
    if (method === "GET" && pathname === "/api/project") {
      const workspaceId =
        url.searchParams.get("workspaceId") || auth.session.activeOrganizationId;
      const list = state.projects
        .filter((p) => !workspaceId || p.workspaceId === workspaceId)
        .map(buildProjectSummary);
      return sendJson(req, res, 200, list);
    }

    if (method === "POST" && pathname === "/api/project") {
      const body = await readJsonBody(req);
      const project = {
        id: uid("prj"),
        workspaceId: body.workspaceId || auth.session.activeOrganizationId,
        name: String(body.name || "").trim(),
        slug: String(body.slug || "PRJ").trim().toUpperCase(),
        icon: body.icon || "Layout",
        description: body.description ?? null,
        isPublic: false,
        archivedAt: null,
        position: state.projects.length,
        createdAt: nowIso(),
        updatedAt: nowIso(),
      };
      state.projects.push(project);
      projectColumns(project.id);
      saveState(state);
      return sendJson(req, res, 200, project);
    }

    let match;
    if (
      method === "GET" &&
      (match = pathname.match(/^\/api\/project\/([^/]+)$/))
    ) {
      const project = state.projects.find((p) => p.id === match[1]);
      if (!project) return sendJson(req, res, 404, { message: "Not found" });
      return sendJson(req, res, 200, buildProjectSummary(project));
    }

    // Columns
    if (
      method === "GET" &&
      (match = pathname.match(/^\/api\/column\/([^/]+)$/))
    ) {
      return sendJson(req, res, 200, projectColumns(match[1]));
    }

    // Tasks
    if (
      method === "GET" &&
      (match = pathname.match(/^\/api\/task\/tasks\/([^/]+)$/))
    ) {
      const project = state.projects.find((p) => p.id === match[1]);
      if (!project) return sendJson(req, res, 404, { message: "Not found" });
      return sendJson(req, res, 200, buildBoardResponse(project));
    }

    if (method === "GET" && pathname === "/api/task/assigned") {
      return sendJson(req, res, 200, { tasks: [], total: 0 });
    }

    if (
      method === "POST" &&
      (match = pathname.match(/^\/api\/task\/import\/([^/]+)$/))
    ) {
      const body = await readJsonBody(req);
      const items = Array.isArray(body.tasks) ? body.tasks : [];
      const created = items.map((item) => createTaskRecord(match[1], item));
      return sendJson(req, res, 200, {
        results: {
          total: items.length,
          successful: created.length,
          failed: 0,
          tasks: created.map((t) => ({ success: true, task: t })),
        },
      });
    }

    if (
      method === "PUT" &&
      (match = pathname.match(/^\/api\/task\/title\/([^/]+)$/))
    ) {
      const body = await readJsonBody(req);
      const task = state.tasks.find((t) => t.id === match[1]);
      if (!task) return sendJson(req, res, 404, { message: "Task not found" });
      task.title = String(body.title || "").trim();
      task.updatedAt = nowIso();
      saveState(state);
      return sendJson(req, res, 200, task);
    }

    if (
      method === "PUT" &&
      (match = pathname.match(/^\/api\/task\/status\/([^/]+)$/))
    ) {
      const body = await readJsonBody(req);
      const task = state.tasks.find((t) => t.id === match[1]);
      if (!task) return sendJson(req, res, 404, { message: "Task not found" });
      const cols = projectColumns(task.projectId);
      const nextStatus = String(body.status || task.status);
      const nextCol = cols.find((c) => c.slug === nextStatus);
      const now = nowIso();
      if (nextStatus !== "archived") {
        task.completedAt = isFinalStandinStatus(cols, nextStatus)
          ? (task.completedAt ?? now)
          : null;
      }
      task.status = nextStatus;
      task.columnId = nextCol?.id ?? null;
      task.updatedAt = now;
      saveState(state);
      return sendJson(req, res, 200, task);
    }

    if (
      method === "GET" &&
      (match = pathname.match(/^\/api\/task\/([^/]+)$/))
    ) {
      const task = state.tasks.find((t) => t.id === match[1]);
      if (!task) return sendJson(req, res, 404, { message: "Task not found" });
      const project = state.projects.find((p) => p.id === task.projectId);
      return sendJson(req, res, 200, {
        ...serializeBoardTask(task),
        workspaceId: project?.workspaceId ?? auth.session.activeOrganizationId,
        columnId: task.columnId ?? null,
      });
    }

    if (
      method === "POST" &&
      (match = pathname.match(/^\/api\/task\/([^/]+)$/))
    ) {
      const body = await readJsonBody(req);
      const task = createTaskRecord(match[1], body);
      return sendJson(req, res, 200, task);
    }

    // Time entries
    if (
      method === "GET" &&
      (match = pathname.match(/^\/api\/time-entry\/task\/([^/]+)$/))
    ) {
      const entries = state.timeEntries.filter((e) => e.taskId === match[1]);
      return sendJson(req, res, 200, entries);
    }

    if (method === "POST" && pathname === "/api/time-entry") {
      const body = await readJsonBody(req);
      const entry = {
        id: uid("te"),
        taskId: body.taskId,
        userId: auth.user.id,
        userName: auth.user.name,
        description: body.description ?? null,
        startTime: body.startTime || nowIso(),
        endTime: body.endTime ?? null,
        duration: body.duration ?? 0,
        createdAt: nowIso(),
      };
      state.timeEntries.push(entry);
      saveState(state);
      return sendJson(req, res, 200, entry);
    }

    if (
      method === "PUT" &&
      (match = pathname.match(/^\/api\/time-entry\/([^/]+)$/))
    ) {
      const body = await readJsonBody(req);
      const entry = state.timeEntries.find((e) => e.id === match[1]);
      if (!entry) return sendJson(req, res, 404, { message: "Not found" });
      entry.endTime = body.endTime || nowIso();
      const startMs = Date.parse(entry.startTime);
      const endMs = Date.parse(entry.endTime);
      entry.duration = Math.max(0, Math.round((endMs - startMs) / 1000));
      saveState(state);
      return sendJson(req, res, 200, entry);
    }

    // Search
    if (method === "GET" && pathname === "/api/search") {
      const q = (url.searchParams.get("q") || "").trim().toLowerCase();
      const workspaceId = url.searchParams.get("workspaceId");
      const results = [];
      if (q) {
        for (const task of state.tasks) {
          const project = state.projects.find((p) => p.id === task.projectId);
          if (workspaceId && project?.workspaceId !== workspaceId) continue;
          const ticket = `${project?.slug || "PRJ"}-${task.number}`.toLowerCase();
          if (
            task.title.toLowerCase().includes(q) ||
            ticket.includes(q) ||
            (task.description || "").toLowerCase().includes(q)
          ) {
            results.push({
              id: task.id,
              title: task.title,
              description: task.description,
              type: "task",
              projectId: task.projectId,
              projectName: project?.name,
              projectSlug: project?.slug,
              projectIcon: project?.icon,
              workspaceId: project?.workspaceId,
              taskNumber: task.number,
              priority: task.priority,
              status: task.status,
            });
          }
        }
      }
      return sendJson(req, res, 200, {
        results,
        totalCount: results.length,
        searchQuery: q,
      });
    }

    // Auxiliary read endpoints used by authenticated layouts & modals
    if (method === "GET" && pathname.startsWith("/api/custom-field/project/")) {
      return sendJson(req, res, 200, []);
    }
    if (method === "GET" && pathname.startsWith("/api/label/")) {
      return sendJson(req, res, 200, []);
    }
    if (method === "GET" && pathname.startsWith("/api/notification")) {
      return sendJson(req, res, 200, []);
    }
    if (method === "GET" && pathname.startsWith("/api/activity/")) {
      return sendJson(req, res, 200, []);
    }
    if (method === "GET" && pathname.startsWith("/api/comment/")) {
      return sendJson(req, res, 200, []);
    }
    if (method === "GET" && pathname.startsWith("/api/task-relation/")) {
      const taskId = pathname.split("/").at(-1);
      return sendJson(
        req,
        res,
        200,
        state.relations.filter(
          (r) => r.sourceTaskId === taskId || r.targetTaskId === taskId,
        ),
      );
    }
    if (method === "GET" && pathname.startsWith("/api/external-link/")) {
      return sendJson(req, res, 200, []);
    }
    if (method === "GET" && pathname.startsWith("/api/plugins")) {
      return sendJson(req, res, 200, []);
    }
    if (method === "GET" && pathname.startsWith("/api/admin/access")) {
      return sendJson(req, res, 200, {
        isAdmin: auth.user.role === "admin",
        permissions: {},
      });
    }
    if (method === "GET" && pathname.startsWith("/api/billing/")) {
      return sendJson(req, res, 200, {
        plan: "free",
        status: "none",
        trialEndsAt: null,
        hasUsedTrial: false,
      });
    }
    if (method === "GET" && pathname.startsWith("/api/workspace/")) {
      if (pathname.endsWith("/capabilities")) {
        return sendJson(req, res, 200, {
          manageProjects: true,
          createProjects: true,
          updateProjects: true,
          shareProjects: true,
          deleteProjects: true,
          updateTasks: true,
          createTasks: true,
          deleteTasks: true,
          assignTasks: true,
          createLabels: true,
          updateLabels: true,
          deleteLabels: true,
          manageWorkspace: true,
          manageSettings: true,
          deleteWorkspace: true,
          inviteUsers: true,
          createMembers: true,
          manageTeam: true,
          updateMembers: true,
          removeMembers: true,
        });
      }
      if (pathname.endsWith("/permissions")) {
        return sendJson(req, res, 200, {
          role: "owner",
          permissions: {
            workspace: ["read", "update", "delete"],
            project: ["create", "read", "update", "delete"],
            task: ["create", "read", "update", "delete"],
            member: ["create", "read", "update", "delete"],
            label: ["create", "read", "update", "delete"],
          },
        });
      }
      if (pathname.endsWith("/roles")) {
        return sendJson(req, res, 200, []);
      }
      if (pathname.endsWith("/members")) {
        return sendJson(req, res, 200, state.members);
      }
      const wsId = pathname.split("/")[3];
      const ws = state.workspaces.find((w) => w.id === wsId);
      if (ws) return sendJson(req, res, 200, ws);
    }
    if (
      method === "POST" &&
      (/^\/api\/task\/draft-upload\/[^/]+\/direct$/.test(pathname) ||
        /^\/api\/task\/image-upload\/[^/]+\/direct$/.test(pathname))
    ) {
      const raw = await readRawBody(req);
      const request = new Request(`http://127.0.0.1:${PORT}${pathname}`, {
        method,
        headers: {
          "content-type": req.headers["content-type"] || "application/octet-stream",
        },
        body: raw,
      });
      const form = await request.formData();
      const file = form.get("file");
      if (!(file instanceof File)) {
        return sendJson(req, res, 400, { message: "Missing file field" });
      }
      const assetId = uid("ast");
      const bytes = Buffer.from(await file.arrayBuffer());
      fs.mkdirSync(ASSETS_DIR, { recursive: true });
      fs.writeFileSync(path.join(ASSETS_DIR, assetId), bytes);
      if (!Array.isArray(state.assets)) state.assets = [];
      state.assets.push({
        id: assetId,
        filename: file.name || "file",
        mimeType: file.type || "application/octet-stream",
        size: bytes.byteLength,
      });
      saveState(state);
      return sendJson(req, res, 200, {
        id: assetId,
        url: `http://127.0.0.1:${PORT}/api/asset/${assetId}`,
      });
    }
    if (method === "GET" && /^\/api\/asset\/[^/]+$/.test(pathname)) {
      const assetId = pathname.split("/")[3];
      const meta = (state.assets || []).find((a) => a.id === assetId);
      const filePath = path.join(ASSETS_DIR, assetId);
      if (!meta || !fs.existsSync(filePath)) {
        return sendJson(req, res, 404, { message: "Asset not found" });
      }
      const bytes = fs.readFileSync(filePath);
      setCors(req, res);
      res.writeHead(200, {
        "Content-Type": meta.mimeType || "application/octet-stream",
        "Content-Length": String(bytes.byteLength),
        "Cache-Control": "private, max-age=31536000, immutable",
      });
      res.end(bytes);
      return;
    }
    if (method === "GET" && pathname.startsWith("/api/invitation")) {
      return sendJson(req, res, 200, []);
    }
    if (method === "GET" && pathname.startsWith("/api/t3-code-integration")) {
      return sendJson(req, res, 200, []);
    }
    if (method === "GET" && pathname.startsWith("/api/github-integration")) {
      return sendJson(req, res, 200, null);
    }

    return sendJson(req, res, 404, {
      message: `Stand-in route not implemented: ${method} ${pathname}`,
    });
  } catch (error) {
    return sendJson(req, res, 500, {
      message: error instanceof Error ? error.message : String(error),
    });
  }
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(
    `[nook-verify-standin] Listening at http://127.0.0.1:${PORT} (origin=${WEB_ORIGIN}, state=${STATE_PATH})`,
  );
});

process.on("SIGTERM", () => {
  server.close(() => process.exit(0));
});
process.on("SIGINT", () => {
  server.close(() => process.exit(0));
});

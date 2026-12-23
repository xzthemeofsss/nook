import type {
  T3AgentMapping,
  T3CodeConnection,
  T3CodeConnectionInput,
  T3DefaultAgent,
  T3StatusMappings,
  T3ThreadStatus,
} from "@/fetchers/t3-code-integration/types";

export type T3CodeFormValues = {
  t3ProjectId: string;
  t3ProjectTitle: string;
  workspaceRoot: string;
  environmentId: string;
  defaultAgentId: string;
  agentMappings: T3AgentMapping[];
  statusMappings: T3StatusMappings;
  autoSyncStatus: boolean;
  syncSecret: string;
  clearSyncSecret: boolean;
  isActive: boolean;
};

export const EMPTY_T3_CODE_FORM: T3CodeFormValues = {
  t3ProjectId: "",
  t3ProjectTitle: "",
  workspaceRoot: "",
  environmentId: "",
  defaultAgentId: "",
  agentMappings: [],
  statusMappings: {},
  autoSyncStatus: true,
  syncSecret: "",
  clearSyncSecret: false,
  isActive: true,
};

export type T3StatusRuleGroup = {
  key: "started" | "waiting" | "settled" | "cancelled";
  dotClassName: string;
  allowDone: boolean;
  statuses: readonly T3ThreadStatus[];
};

export const T3_STATUS_RULE_GROUPS: readonly T3StatusRuleGroup[] = [
  {
    key: "started",
    dotClassName: "bg-blue-500",
    allowDone: false,
    statuses: ["preparing", "queued", "starting", "running"],
  },
  {
    key: "waiting",
    dotClassName: "bg-amber-500",
    allowDone: false,
    statuses: ["waiting", "interrupted", "completed"],
  },
  {
    key: "settled",
    dotClassName: "bg-emerald-500",
    allowDone: true,
    statuses: ["settled"],
  },
  {
    key: "cancelled",
    dotClassName: "bg-muted-foreground/70",
    allowDone: false,
    statuses: ["cancelled", "rolled_back"],
  },
] as const;

export function isDoneColumnOption(col: {
  slug: string;
  isFinal?: boolean;
}): boolean {
  const slug = col.slug.toLowerCase();
  if (slug === "done" || slug === "completed") return true;
  return Boolean(col.isFinal) && slug !== "canceled" && slug !== "cancelled";
}

export function getGroupMappedSlug(
  mappings: T3StatusMappings,
  group: T3StatusRuleGroup,
): string {
  for (const status of group.statuses) {
    const slug = mappings[status];
    if (slug) return slug;
  }
  return "";
}

export function applyGroupMappedSlug(
  mappings: T3StatusMappings,
  group: T3StatusRuleGroup,
  slug: string,
): T3StatusMappings {
  const next: T3StatusMappings = { ...mappings };
  for (const status of group.statuses) {
    if (slug) {
      next[status] = slug;
    } else {
      delete next[status];
    }
  }
  return next;
}

export function parseT3ThreadInput(raw: string): {
  t3ThreadId: string;
  t3ThreadUrl?: string;
  environmentId?: string;
} {
  const trimmed = raw.trim();
  const v2Match = /^t3-thread:\/\/v2\/([^/]+)\/(.+)$/i.exec(trimmed);
  if (v2Match?.[1] && v2Match[2]) {
    return {
      t3ThreadId: v2Match[2].trim(),
      t3ThreadUrl: trimmed,
      environmentId: decodeURIComponent(v2Match[1]),
    };
  }
  const simpleMatch = /^t3-thread:\/\/(.+)$/i.exec(trimmed);
  if (simpleMatch?.[1]) {
    return {
      t3ThreadId: simpleMatch[1].trim(),
      t3ThreadUrl: trimmed,
    };
  }
  return { t3ThreadId: trimmed };
}

export function slugifyAgentId(name: string): string {
  const ascii = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return ascii || `agent-${Date.now().toString(36)}`;
}

export function fromT3CodeConnection(
  connection: T3CodeConnection | null | undefined,
): T3CodeFormValues {
  if (!connection) return EMPTY_T3_CODE_FORM;
  return {
    t3ProjectId: connection.t3ProjectId,
    t3ProjectTitle: connection.t3ProjectTitle ?? "",
    workspaceRoot: connection.workspaceRoot ?? "",
    environmentId: connection.environmentId ?? "",
    defaultAgentId: connection.defaultAgent?.nookAgentId ?? "",
    agentMappings: connection.agentMappings,
    statusMappings: connection.statusMappings,
    autoSyncStatus: connection.autoSyncStatus,
    syncSecret: "",
    clearSyncSecret: false,
    isActive: connection.isActive,
  };
}

export function suggestDefaultStatusMappings(
  columns: readonly { slug: string; isFinal?: boolean }[],
): T3StatusMappings {
  const findSlug = (candidates: readonly string[]) =>
    candidates.find((slug) => columns.some((col) => col.slug === slug));

  const inProgress = findSlug(["in-progress", "doing"]);
  const inReview = findSlug(["in-review", "review", "in-progress"]);
  const done =
    findSlug(["done", "completed"]) ??
    columns.find((col) => isDoneColumnOption(col))?.slug;
  const canceled = findSlug(["canceled", "cancelled"]);

  let next: T3StatusMappings = {};
  if (inProgress)
    next = applyGroupMappedSlug(next, T3_STATUS_RULE_GROUPS[0]!, inProgress);
  if (inReview)
    next = applyGroupMappedSlug(next, T3_STATUS_RULE_GROUPS[1]!, inReview);
  if (done) next = applyGroupMappedSlug(next, T3_STATUS_RULE_GROUPS[2]!, done);
  if (canceled)
    next = applyGroupMappedSlug(next, T3_STATUS_RULE_GROUPS[3]!, canceled);

  return next;
}

export function buildT3CodeConnectionPayload(
  values: T3CodeFormValues,
): T3CodeConnectionInput {
  const selectedAgent = values.defaultAgentId
    ? values.agentMappings.find(
        (mapping) => mapping.nookAgentId === values.defaultAgentId,
      )
    : undefined;

  const defaultAgent: T3DefaultAgent | null = selectedAgent
    ? {
        nookAgentId: selectedAgent.nookAgentId,
        nookAgentName: selectedAgent.nookAgentName,
        ...(selectedAgent.providerInstanceId
          ? { providerInstanceId: selectedAgent.providerInstanceId }
          : {}),
        ...(selectedAgent.model ? { model: selectedAgent.model } : {}),
        ...(selectedAgent.runtimeMode
          ? { runtimeMode: selectedAgent.runtimeMode }
          : {}),
        ...(selectedAgent.interactionMode
          ? { interactionMode: selectedAgent.interactionMode }
          : {}),
      }
    : null;

  const trimmedMappings: T3StatusMappings = {};
  for (const [status, slug] of Object.entries(values.statusMappings)) {
    if (slug?.trim()) {
      trimmedMappings[status as T3ThreadStatus] = slug.trim();
    }
  }

  const effectiveProjectId =
    values.t3ProjectId.trim() ||
    values.t3ProjectTitle.trim() ||
    values.workspaceRoot.trim();

  return {
    t3ProjectId: effectiveProjectId,
    ...(values.t3ProjectTitle.trim()
      ? { t3ProjectTitle: values.t3ProjectTitle.trim() }
      : {}),
    ...(values.workspaceRoot.trim()
      ? { workspaceRoot: values.workspaceRoot.trim() }
      : {}),
    ...(values.environmentId.trim()
      ? { environmentId: values.environmentId.trim() }
      : {}),
    defaultAgent,
    agentMappings: values.agentMappings,
    statusMappings: trimmedMappings,
    autoSyncStatus: values.autoSyncStatus,
    ...(values.clearSyncSecret
      ? { syncSecret: null }
      : values.syncSecret.trim()
        ? { syncSecret: values.syncSecret.trim() }
        : {}),
    isActive: values.isActive,
  };
}

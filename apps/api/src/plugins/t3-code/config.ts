import {
  type T3AgentMapping,
  type T3CodeConfig,
  type T3DefaultAgent,
  type T3StatusMappings,
  T3_THREAD_STATUSES,
  t3CodeConfigSchema,
} from "./types";

const ALLOWED_T3_URL_PROTOCOLS = new Set([
  "t3-thread:",
  "t3:",
  "https:",
  "http:",
]);

function trimOptional(value: string | null | undefined): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

export function isAllowedT3ThreadUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return ALLOWED_T3_URL_PROTOCOLS.has(parsed.protocol.toLowerCase());
  } catch {
    return false;
  }
}

export function buildT3ThreadUrl({
  threadId,
  environmentId,
}: {
  threadId: string;
  environmentId?: string | null;
}): string {
  const cleanThreadId = threadId.trim();
  const cleanEnv = trimOptional(environmentId);
  if (cleanEnv) {
    return `t3-thread://v2/${encodeURIComponent(cleanEnv)}/${cleanThreadId}`;
  }
  return `t3-thread://${cleanThreadId}`;
}

export function maskSyncSecret(secret: string | undefined): string | null {
  if (!secret) return null;
  return secret.length > 8
    ? `${secret.slice(0, 4)}…${secret.slice(-4)}`
    : "••••";
}

function normalizeDefaultAgent(
  agent: T3DefaultAgent | null | undefined,
): T3DefaultAgent | undefined {
  if (!agent) return undefined;
  const normalized: T3DefaultAgent = {
    ...(trimOptional(agent.nookAgentId)
      ? { nookAgentId: trimOptional(agent.nookAgentId) }
      : {}),
    ...(trimOptional(agent.nookAgentName)
      ? { nookAgentName: trimOptional(agent.nookAgentName) }
      : {}),
    ...(trimOptional(agent.providerInstanceId)
      ? { providerInstanceId: trimOptional(agent.providerInstanceId) }
      : {}),
    ...(trimOptional(agent.model) ? { model: trimOptional(agent.model) } : {}),
    ...(agent.runtimeMode ? { runtimeMode: agent.runtimeMode } : {}),
    ...(agent.interactionMode
      ? { interactionMode: agent.interactionMode }
      : {}),
  };
  return Object.keys(normalized).length > 0 ? normalized : undefined;
}

function normalizeAgentMappings(
  mappings: readonly T3AgentMapping[] | undefined,
): T3AgentMapping[] {
  if (!mappings || mappings.length === 0) return [];
  const seen = new Set<string>();
  const result: T3AgentMapping[] = [];

  for (const item of mappings) {
    const nookAgentId = trimOptional(item.nookAgentId);
    const nookAgentName = trimOptional(item.nookAgentName);
    if (!nookAgentId || !nookAgentName || seen.has(nookAgentId)) continue;
    seen.add(nookAgentId);
    result.push({
      nookAgentId,
      nookAgentName,
      ...(trimOptional(item.providerInstanceId)
        ? { providerInstanceId: trimOptional(item.providerInstanceId) }
        : {}),
      ...(trimOptional(item.model) ? { model: trimOptional(item.model) } : {}),
      ...(item.runtimeMode ? { runtimeMode: item.runtimeMode } : {}),
      ...(item.interactionMode
        ? { interactionMode: item.interactionMode }
        : {}),
    });
  }

  return result;
}

function normalizeStatusMappings(
  mappings: T3StatusMappings | undefined,
): T3StatusMappings {
  if (!mappings) return {};
  const result: T3StatusMappings = {};
  for (const status of T3_THREAD_STATUSES) {
    const slug = trimOptional(mappings[status]);
    if (slug) {
      result[status] = slug;
    }
  }
  return result;
}

export function normalizeT3CodeConfig(
  input: Partial<T3CodeConfig>,
): T3CodeConfig {
  const defaultAgent = normalizeDefaultAgent(input.defaultAgent);
  return {
    t3ProjectId: input.t3ProjectId?.trim() ?? "",
    ...(trimOptional(input.t3ProjectTitle)
      ? { t3ProjectTitle: trimOptional(input.t3ProjectTitle) }
      : {}),
    ...(trimOptional(input.workspaceRoot)
      ? { workspaceRoot: trimOptional(input.workspaceRoot) }
      : {}),
    ...(trimOptional(input.environmentId)
      ? { environmentId: trimOptional(input.environmentId) }
      : {}),
    ...(trimOptional(input.environmentName)
      ? { environmentName: trimOptional(input.environmentName) }
      : {}),
    ...(defaultAgent ? { defaultAgent } : {}),
    agentMappings: normalizeAgentMappings(input.agentMappings),
    statusMappings: normalizeStatusMappings(input.statusMappings),
    autoSyncStatus: input.autoSyncStatus ?? true,
    ...(trimOptional(input.syncSecret)
      ? { syncSecret: trimOptional(input.syncSecret) }
      : {}),
  };
}

export function parseStoredT3CodeConfig(rawConfig: string): T3CodeConfig {
  const parsedJson: unknown = JSON.parse(rawConfig);
  const parsed = t3CodeConfigSchema.safeParse(parsedJson);
  if (!parsed.success) {
    throw new Error(
      `Invalid stored T3 Code integration config: ${parsed.error.issues
        .map((issue) => issue.message)
        .join(", ")}`,
    );
  }
  return normalizeT3CodeConfig(parsed.data);
}

export async function validateT3CodeConfig(
  config: unknown,
): Promise<{ valid: boolean; errors?: string[] }> {
  const parsed = t3CodeConfigSchema.safeParse(config);
  if (!parsed.success) {
    return {
      valid: false,
      errors: parsed.error.issues.map((issue) => {
        const path = issue.path.length > 0 ? `${issue.path.join(".")}: ` : "";
        return `${path}${issue.message}`;
      }),
    };
  }
  return { valid: true };
}

export function resolveAgentMapping(
  config: T3CodeConfig,
  input: {
    nookAgentId?: string | null;
    providerInstanceId?: string | null;
    model?: string | null;
  },
): T3AgentMapping | undefined {
  const nookAgentId = trimOptional(input.nookAgentId);
  if (nookAgentId) {
    const byId = config.agentMappings.find(
      (mapping) => mapping.nookAgentId === nookAgentId,
    );
    if (byId) return byId;
  }

  const provider = trimOptional(input.providerInstanceId);
  const model = trimOptional(input.model);
  if (!provider && !model) return undefined;

  return config.agentMappings.find((mapping) => {
    const providerMatches =
      !mapping.providerInstanceId ||
      !provider ||
      mapping.providerInstanceId === provider;
    const modelMatches = !mapping.model || !model || mapping.model === model;
    return (
      providerMatches &&
      modelMatches &&
      Boolean(mapping.providerInstanceId || mapping.model)
    );
  });
}

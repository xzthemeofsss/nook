import {
  type AgentKind,
  getMachineBadgeText,
  normalizeExecutionMachine,
} from "@kaneo/permissions";

export type AgentKindMeta = {
  id: AgentKind;
  label: string;
  avatarClassName: string;
  entryIconClassName: string;
  entryRunClassName: string;
};

export const AGENT_KIND_META = {
  t3: {
    id: "t3",
    label: "T3",
    avatarClassName:
      "border border-indigo-500/35 bg-indigo-500/15 text-indigo-600 dark:text-indigo-300",
    entryIconClassName: "text-indigo-600 dark:text-indigo-400",
    entryRunClassName:
      "text-[#425abd] hover:bg-[#edf0fc] hover:text-[#314ba7] active:bg-[#e0e6fb] dark:text-indigo-400 dark:hover:bg-indigo-500/15 dark:hover:text-indigo-300 dark:active:bg-indigo-500/25",
  },
  alma: {
    id: "alma",
    label: "Alma",
    avatarClassName:
      "border border-pink-500/35 bg-pink-500/15 text-pink-600 dark:text-pink-300",
    entryIconClassName: "text-pink-600 dark:text-pink-400",
    entryRunClassName:
      "text-pink-700 hover:bg-pink-500/10 hover:text-pink-800 active:bg-pink-500/20 dark:text-pink-400 dark:hover:bg-pink-500/15 dark:hover:text-pink-300",
  },
  codex: {
    id: "codex",
    label: "Codex",
    avatarClassName:
      "border border-emerald-500/35 bg-emerald-500/15 text-emerald-600 dark:text-emerald-300",
    entryIconClassName: "text-emerald-600 dark:text-emerald-400",
    entryRunClassName:
      "text-emerald-700 hover:bg-emerald-500/10 hover:text-emerald-800 active:bg-emerald-500/20 dark:text-emerald-400 dark:hover:bg-emerald-500/15 dark:hover:text-emerald-300",
  },
  pi: {
    id: "pi",
    label: "Pi",
    avatarClassName:
      "border border-amber-500/35 bg-amber-500/15 text-amber-600 dark:text-amber-300",
    entryIconClassName: "text-amber-600 dark:text-amber-400",
    entryRunClassName:
      "text-amber-700 hover:bg-amber-500/10 hover:text-amber-800 active:bg-amber-500/20 dark:text-amber-400 dark:hover:bg-amber-500/15 dark:hover:text-amber-300",
  },
} as const satisfies Record<AgentKind, AgentKindMeta>;

const MACHINE_BADGE_TONES = [
  "bg-blue-500 text-white",
  "bg-violet-500 text-white",
  "bg-emerald-600 text-white",
  "bg-orange-500 text-white",
  "bg-rose-500 text-white",
  "bg-cyan-600 text-white",
] as const;

export function getMachineBadgeTone(machineName: string): string {
  const normalized = machineName.trim().toLowerCase();
  let hash = 0;
  for (let i = 0; i < normalized.length; i += 1) {
    hash = (hash << 5) - hash + normalized.charCodeAt(i);
    hash |= 0;
  }
  return (
    MACHINE_BADGE_TONES[Math.abs(hash) % MACHINE_BADGE_TONES.length] ??
    MACHINE_BADGE_TONES[0]
  );
}

export function getMachineBadgeDisplay(
  machineName: string | null | undefined,
): { name: string; text: string; toneClassName: string } | null {
  const name = normalizeExecutionMachine(machineName);
  if (!name) return null;
  const text = getMachineBadgeText(name);
  if (!text) return null;
  return {
    name,
    text,
    toneClassName: getMachineBadgeTone(name),
  };
}

export function resolveTaskExecutionMachine(task: {
  executionMachine?: string | null;
  t3CodeLinks?: ReadonlyArray<{ machineName?: string | null }> | null;
}): string | null {
  const direct = normalizeExecutionMachine(task.executionMachine);
  if (direct) return direct;
  const fromLink = task.t3CodeLinks?.find((link) =>
    Boolean(normalizeExecutionMachine(link.machineName)),
  );
  return normalizeExecutionMachine(fromLink?.machineName);
}

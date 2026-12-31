import { useQuery } from "@tanstack/react-query";
import { getWorkspaceT3CodeLinks } from "@/fetchers/t3-code-integration/workspace-links";

const POLL_INTERVAL_MS = 15_000;

export function useWorkspaceT3CodeLinks(
  workspaceId: string | undefined,
  options?: { machine?: string; limit?: number; enabled?: boolean },
) {
  return useQuery({
    queryKey: [
      "t3-code-workspace-links",
      workspaceId ?? "",
      options?.machine ?? "",
    ],
    queryFn: () =>
      getWorkspaceT3CodeLinks(workspaceId ?? "", {
        machine: options?.machine,
        limit: options?.limit,
      }),
    enabled: Boolean(workspaceId) && (options?.enabled ?? true),
    refetchInterval: POLL_INTERVAL_MS,
  });
}

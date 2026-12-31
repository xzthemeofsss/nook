import {
  QueryClient,
  QueryClientContext,
  useQuery,
} from "@tanstack/react-query";
import { useContext } from "react";
import getExternalLinkPreview, {
  type ExternalLinkPreview,
} from "@/fetchers/external-link/get-external-link-preview";

const PREVIEW_STALE_TIME_MS = 1000 * 60 * 30;
const PREVIEW_GC_TIME_MS = 1000 * 60 * 60;

// Allows components rendered outside a QueryClientProvider (such as isolated
// unit tests) to call useExternalLinkPreview safely without triggering queries.
const fallbackQueryClient = new QueryClient();

export function externalLinkPreviewQueryKey(url: string) {
  return ["external-link-preview", "v2", url] as const;
}

export function useExternalLinkPreview(url: string, enabled = true) {
  const contextQueryClient = useContext(QueryClientContext);
  const activeQueryClient = contextQueryClient ?? fallbackQueryClient;

  return useQuery(
    {
      queryKey: externalLinkPreviewQueryKey(url),
      queryFn: () => getExternalLinkPreview(url),
      enabled: Boolean(contextQueryClient && enabled && url),
      staleTime: PREVIEW_STALE_TIME_MS,
      gcTime: PREVIEW_GC_TIME_MS,
      retry: false,
      refetchOnWindowFocus: false,
      refetchOnReconnect: false,
    },
    activeQueryClient,
  );
}

export async function fetchExternalLinkPreviewCached(
  queryClient: QueryClient,
  url: string,
): Promise<ExternalLinkPreview | null> {
  try {
    return await queryClient.fetchQuery({
      queryKey: externalLinkPreviewQueryKey(url),
      queryFn: () => getExternalLinkPreview(url),
      staleTime: PREVIEW_STALE_TIME_MS,
      gcTime: PREVIEW_GC_TIME_MS,
      retry: false,
    });
  } catch {
    return null;
  }
}

export default useExternalLinkPreview;

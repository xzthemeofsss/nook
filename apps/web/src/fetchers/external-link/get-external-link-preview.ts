import { client } from "@kaneo/libs";
import { HttpError } from "@/lib/http-error";

export type ExternalLinkPreview = {
  url: string;
  title: string | null;
  siteName: string | null;
  host: string | null;
  faviconUrl: string | null;
};

function normalizeNullableString(value: unknown): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}

async function getExternalLinkPreview(
  url: string,
): Promise<ExternalLinkPreview> {
  const response = await client["external-link"].preview.$get({
    query: { url },
  });

  if (!response.ok) {
    throw await HttpError.fromResponse(response);
  }

  const data: unknown = await response.json();
  if (typeof data !== "object" || data === null) {
    return {
      url,
      title: null,
      siteName: null,
      host: null,
      faviconUrl: null,
    };
  }

  const record = data as Record<string, unknown>;
  return {
    url: typeof record.url === "string" ? record.url : url,
    title: normalizeNullableString(record.title),
    siteName: normalizeNullableString(record.siteName),
    host: normalizeNullableString(record.host),
    faviconUrl: normalizeNullableString(record.faviconUrl),
  };
}

export default getExternalLinkPreview;

export const PROJECT_ICON_URL_PREFIX = "/api/project/icon/";

export function buildProjectIconUrl(iconId: string) {
  return `${PROJECT_ICON_URL_PREFIX}${iconId}`;
}

export function extractProjectIconId(
  icon: string | null | undefined,
): string | null {
  if (!icon?.startsWith(PROJECT_ICON_URL_PREFIX)) return null;
  const iconId = icon.slice(PROJECT_ICON_URL_PREFIX.length);
  return iconId.length > 0 && !/[/?#]/.test(iconId) ? iconId : null;
}

export function isUploadedProjectIconUrl(
  icon: string | null | undefined,
): boolean {
  return extractProjectIconId(icon) !== null;
}

import labelColors from "@/constants/label-colors";

export const COLUMN_COLORS = labelColors;

const HEX_COLOR = /^#(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/i;

export function resolveColumnColor(
  value: string | null | undefined,
): string | undefined {
  const trimmed = value?.trim();
  if (!trimmed) return undefined;

  const mapped = COLUMN_COLORS.find((color) => color.value === trimmed)?.color;
  if (mapped) return mapped;

  if (HEX_COLOR.test(trimmed)) return trimmed;

  return undefined;
}

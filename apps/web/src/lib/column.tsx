import { CheckCircle2, Circle } from "lucide-react";
import columnIcons, {
  DEFAULT_COLUMN_ICON_NAMES,
} from "@/constants/column-icons";
import { resolveColumnColor } from "@/lib/column-color";

export const getColumnIcon = (
  columnId: string,
  isFinal?: boolean,
  iconName?: string | null,
  color?: string | null,
) => {
  const resolvedIconName =
    iconName ||
    (Object.hasOwn(DEFAULT_COLUMN_ICON_NAMES, columnId)
      ? DEFAULT_COLUMN_ICON_NAMES[
          columnId as keyof typeof DEFAULT_COLUMN_ICON_NAMES
        ]
      : undefined);
  const Icon =
    typeof resolvedIconName === "string" &&
    Object.hasOwn(columnIcons, resolvedIconName) &&
    columnIcons[resolvedIconName as keyof typeof columnIcons];

  const resolvedColor = resolveColumnColor(color);
  const className = resolvedColor ? "w-4 h-4" : "w-4 h-4 text-muted-foreground";
  const style = resolvedColor ? { color: resolvedColor } : undefined;

  if (Icon) {
    return <Icon className={className} style={style} />;
  }

  return isFinal ? (
    <CheckCircle2 className={className} style={style} />
  ) : (
    <Circle className={className} style={style} />
  );
};

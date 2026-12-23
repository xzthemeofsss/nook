import { Result } from "effect";
import { InvalidArgument } from "../errors/errors.js";

export const DEFAULT_PROJECT_ICON = "Layout";

export const PROJECT_ICONS = [
  "Layout",
  "Inbox",
  "Briefcase",
  "FolderKanban",
  "Target",
  "Rocket",
  "Sparkles",
  "Bot",
  "Code",
  "NotebookPen",
  "BookOpen",
  "Home",
  "Globe",
  "Compass",
  "Flame",
  "Zap",
  "Box",
  "Boxes",
  "Bookmark",
  "Bug",
  "Building2",
  "Calendar",
  "Camera",
  "CircuitBoard",
  "Cloud",
  "Coffee",
  "Cog",
  "Cpu",
  "Database",
  "FileText",
  "Flag",
  "FlaskConical",
  "Folder",
  "GitBranch",
  "GraduationCap",
  "Hammer",
  "Heart",
  "Image",
  "Layers",
  "Leaf",
  "Lightbulb",
  "Link2",
  "List",
  "MapPin",
  "Megaphone",
  "MessageSquare",
  "Music",
  "Package",
  "Palette",
  "PenTool",
  "Phone",
  "PieChart",
  "Puzzle",
  "Radio",
  "ScrollText",
  "Search",
  "Settings",
  "Share2",
  "Shield",
  "ShoppingBag",
  "Smartphone",
  "Smile",
  "Star",
  "Table",
  "Tags",
  "Terminal",
  "ThumbsUp",
  "Timer",
  "Tool",
  "Trash2",
  "Trophy",
  "Tv2",
  "User",
  "Users",
  "Video",
  "Wallet",
  "Wand2",
  "Watch",
  "Wrench",
] as const;

export const PROJECT_ICON_COLORS = [
  "slate",
  "red",
  "orange",
  "amber",
  "green",
  "emerald",
  "cyan",
  "blue",
  "indigo",
  "violet",
  "pink",
  "rose",
] as const;

const EMOJI_PATTERN =
  /\p{Extended_Pictographic}|\u20E3|\p{Regional_Indicator}{2}/u;
const graphemeSegmenter = new Intl.Segmenter(undefined, {
  granularity: "grapheme",
});

function compact(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, "");
}

function matchEmoji(value: string): string | null {
  const trimmed = value.trim();
  const raw = trimmed.startsWith("emoji:")
    ? trimmed.slice("emoji:".length).trim()
    : trimmed;
  if (!raw || raw.length > 32 || !EMOJI_PATTERN.test(raw)) return null;
  let count = 0;
  let first = "";
  for (const { segment } of graphemeSegmenter.segment(raw)) {
    count += 1;
    if (count > 1) return null;
    first = segment;
  }
  return count === 1 && EMOJI_PATTERN.test(first) ? first : null;
}

export function matchProjectIcon(
  input: string,
): Result.Result<string, InvalidArgument> {
  const trimmed = input.trim();
  const emoji = matchEmoji(trimmed);
  if (emoji) {
    return Result.succeed(emoji);
  }

  const colonIndex = trimmed.indexOf(":");
  if (colonIndex > 0) {
    const iconPart = trimmed.slice(0, colonIndex);
    const colorPart = trimmed.slice(colonIndex + 1).toLowerCase();
    const matchedIcon = PROJECT_ICONS.find(
      (icon) => compact(icon) === compact(iconPart),
    );
    const matchedColor = PROJECT_ICON_COLORS.find(
      (color) => color === colorPart,
    );
    if (matchedIcon && matchedColor) {
      return Result.succeed(`${matchedIcon}:${matchedColor}`);
    }
  }

  const wanted = compact(trimmed);
  const match = PROJECT_ICONS.find((icon) => compact(icon) === wanted);
  return match
    ? Result.succeed(match)
    : Result.fail(
        new InvalidArgument({
          message: `"${input}" is not a project icon.`,
          hint: `Use a Lucide icon name (e.g. ${PROJECT_ICONS.slice(0, 4).join(", ")}), an icon with a color (e.g. Rocket:blue), or a single emoji (e.g. 🚀).`,
        }),
      );
}

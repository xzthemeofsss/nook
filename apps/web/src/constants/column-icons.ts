import {
  Archive,
  CheckCircle2,
  Circle,
  CircleDashed,
  CircleDot,
  CircleX,
  Clock,
  Search,
} from "lucide-react";
import projectIcons from "./project-icons";

export const DEFAULT_COLUMN_ICON_NAMES = {
  backlog: "CircleDashed",
  "to-do": "Circle",
  "in-progress": "CircleDot",
  "in-review": "Search",
  done: "CheckCircle2",
  canceled: "CircleX",
  archived: "Archive",
  planned: "Clock",
} as const;

const columnIcons = {
  ...projectIcons,
  Circle,
  CircleDot,
  Search,
  CheckCircle2,
  CircleDashed,
  CircleX,
  Clock,
  Archive,
};

export type ColumnIconName = keyof typeof columnIcons;

export default columnIcons;

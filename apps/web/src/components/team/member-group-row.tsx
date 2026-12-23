import { TableHead, TableRow } from "@/components/ui/table";

type MemberGroupRowProps = {
  label: string;
  count: number;
  columns: number;
};

export function MemberGroupRow({ label, count, columns }: MemberGroupRowProps) {
  return (
    <TableRow className="border-0 hover:bg-transparent">
      <TableHead
        colSpan={columns}
        className="h-8 border-b border-border/60 bg-muted/65 ps-(--data-gutter) text-xs font-medium text-muted-foreground"
      >
        {label}{" "}
        <span className="ms-1 font-normal text-muted-foreground/80 tabular-nums">
          {count}
        </span>
      </TableHead>
    </TableRow>
  );
}

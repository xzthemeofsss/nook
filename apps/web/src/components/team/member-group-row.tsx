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
        className="h-8 rounded-lg bg-muted ps-(--data-gutter) text-xs"
      >
        {label} <span className="ms-1 font-normal tabular-nums">{count}</span>
      </TableHead>
    </TableRow>
  );
}

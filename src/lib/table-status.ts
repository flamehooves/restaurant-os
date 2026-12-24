// Table status → label + colour, shared by the dashboard and the Tables floor view.
// DB values: available | occupied | reserved | cleaning ("cleaning" is shown as Inactive).

export type TableStatus = "available" | "occupied" | "reserved" | "cleaning";

export const TABLE_STATUS: Record<TableStatus, { label: string; color: string }> = {
  occupied:  { label: "Occupied",  color: "#e5484d" }, // red
  reserved:  { label: "Reserved",  color: "#257de0" }, // blue
  available: { label: "Available", color: "#f2a600" }, // yellow
  cleaning:  { label: "Inactive",  color: "#9ca3af" }, // grey
};

export const TABLE_STATUS_ORDER: TableStatus[] = ["occupied", "reserved", "available", "cleaning"];

export function tableStatus(s: string | null | undefined): TableStatus {
  return s && s in TABLE_STATUS ? (s as TableStatus) : "available";
}

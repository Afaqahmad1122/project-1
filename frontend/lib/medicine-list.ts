import type { SearchQuery } from "./contracts";
import { isResourceId } from "./utils";

export const MEDICINE_SEARCH_MAX_LENGTH = 120;
export const LOW_STOCK_LIMIT = 5;

export type MedicineListFilters = Partial<Pick<SearchQuery, "search" | "beforeId" | "maxStock">>;

export function medicineListQuery({ search, beforeId, maxStock }: MedicineListFilters) {
  const query = new URLSearchParams();
  const term = typeof search === "string" ? search.trim() : "";
  if (term && term.length <= MEDICINE_SEARCH_MAX_LENGTH) query.set("search", term);
  if (maxStock === "0" || maxStock === String(LOW_STOCK_LIMIT)) query.set("maxStock", maxStock);
  if (isResourceId(beforeId)) query.set("beforeId", beforeId);
  return query;
}

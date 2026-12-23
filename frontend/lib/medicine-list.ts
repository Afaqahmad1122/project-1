import type { SearchQuery } from "./contracts";
import { isResourceId } from "./utils";

export const MEDICINE_SEARCH_MAX_LENGTH = 120;

export type MedicineListFilters = Partial<Pick<SearchQuery, "search" | "beforeId">>;

export function medicineListQuery({ search, beforeId }: MedicineListFilters) {
  const query = new URLSearchParams();
  const term = typeof search === "string" ? search.trim() : "";
  if (term && term.length <= MEDICINE_SEARCH_MAX_LENGTH) query.set("search", term);
  if (isResourceId(beforeId)) query.set("beforeId", beforeId);
  return query;
}

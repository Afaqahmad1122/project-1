export { cn } from "cn"

export function isResourceId(value: unknown): value is string {
  return typeof value === "string" && /^[1-9]\d{0,9}$/.test(value) && Number(value) <= 4_294_967_295;
}

import type { PaginationStatus } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import type { api } from "../../convex/_generated/api";

export const STOREFRONT_PAGE_SIZE = 20;

export type PublicProductCard = FunctionReturnType<
  typeof api.products.listLatest
>["page"][number];

export type PaginationViewState =
  | "unavailable"
  | "error"
  | "loading-initial"
  | "empty"
  | "empty-batch"
  | "items";

export function isInvalidCursorError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  if ("data" in error) {
    const data = (error as { data?: unknown }).data;
    if (data && typeof data === "object") {
      const record = data as { code?: unknown; paginationError?: unknown };
      if (
        record.code === "INVALID_CURSOR" ||
        record.paginationError === "InvalidCursor"
      ) {
        return true;
      }
    }
  }
  if (
    "message" in error &&
    typeof (error as { message?: unknown }).message === "string"
  ) {
    return /INVALID_CURSOR|InvalidCursor/i.test(
      (error as { message: string }).message,
    );
  }
  return false;
}

export function classifyPaginationView({
  backendAvailable,
  hasError,
  status,
  resultsCount,
}: {
  backendAvailable: boolean;
  hasError: boolean;
  status: PaginationStatus;
  resultsCount: number;
}): PaginationViewState {
  if (!backendAvailable) return "unavailable";
  if (hasError) return "error";
  if (status === "LoadingFirstPage") return "loading-initial";
  if (resultsCount > 0) return "items";
  if (status === "Exhausted") return "empty";
  return "empty-batch";
}

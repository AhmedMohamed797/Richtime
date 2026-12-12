import { ConvexProvider, type ConvexReactClient } from "convex/react";
import { getFunctionName, type FunctionReference } from "convex/server";
import type { ReactNode } from "react";

const listeners = new Set<() => void>();
let rows: { slug: string; name: string }[] | undefined;
window.addEventListener("fixture:categories", (event) => {
  rows = (event as CustomEvent).detail;
  listeners.forEach((notify) => notify());
});

const client = {
  watchQuery(query: FunctionReference<"query">) {
    if (getFunctionName(query) !== "categories:listPublic") {
      throw new Error("Unexpected public query");
    }
    return {
      localQueryResult: () => rows,
      onUpdate(listener: () => void) {
        listeners.add(listener);
        return () => listeners.delete(listener);
      },
    };
  },
};

export function useBackendAvailability() {
  return true;
}

export function BackendProvider({ children }: { children: ReactNode }) {
  return (
    <ConvexProvider client={client as unknown as ConvexReactClient}>
      {children}
    </ConvexProvider>
  );
}

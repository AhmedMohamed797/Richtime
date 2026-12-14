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
  watchQuery(
    query: FunctionReference<"query">,
    rawArgs?: Record<string, unknown>,
  ) {
    const name = getFunctionName(query);
    if (name === "settings:getPublic") {
      return {
        localQueryResult: () => null,
        onUpdate(listener: () => void) {
          listeners.add(listener);
          return () => listeners.delete(listener);
        },
      };
    }
    if (name === "categories:getBySlug") {
      const slug = (rawArgs as { slug?: string } | undefined)?.slug;
      return {
        localQueryResult: () => {
          const found = rows?.find((row) => row.slug === slug);
          return found
            ? {
                id: `category-${found.slug}`,
                name: found.name,
                slug: found.slug,
                sortOrder: 0,
                description: undefined,
                imageUrl: undefined,
              }
            : null;
        },
        onUpdate(listener: () => void) {
          listeners.add(listener);
          return () => listeners.delete(listener);
        },
      };
    }
    if (name === "categories:listPublic") {
      return {
        localQueryResult: () => rows,
        onUpdate(listener: () => void) {
          listeners.add(listener);
          return () => listeners.delete(listener);
        },
      };
    }
    if (
      name === "products:listLatest" ||
      name === "products:listOffers" ||
      name === "products:listByCategory"
    ) {
      return {
        localQueryResult: () => ({
          page: [],
          isDone: true,
          continueCursor: "",
        }),
        onUpdate(listener: () => void) {
          listeners.add(listener);
          return () => listeners.delete(listener);
        },
      };
    }
    if (name === "products:getBySlug") {
      return {
        localQueryResult: () => null,
        onUpdate(listener: () => void) {
          listeners.add(listener);
          return () => listeners.delete(listener);
        },
      };
    }
    throw new Error(`Unexpected public query: ${name}`);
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

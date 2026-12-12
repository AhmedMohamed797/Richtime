import { ConvexProvider, type ConvexReactClient } from "convex/react";
import { getFunctionName, type FunctionReference } from "convex/server";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Route, Routes } from "react-router";
import { adminSectionRoutes } from "@/app/admin-routes";

// Exercise the real hooks and routes without opening a Convex connection.
let rows = [
  {
    id: "fixture",
    name: "قسم تجريبي",
    slug: "fixture",
    isActive: true,
    sortOrder: 1,
  },
];
const listeners = new Set<() => void>();
const client = {
  watchQuery(query: FunctionReference<"query">) {
    if (getFunctionName(query) !== "categories:listAdmin") throw Error();
    return {
      localQueryResult: () => rows,
      onUpdate(listener: () => void) {
        listeners.add(listener);
        return () => listeners.delete(listener);
      },
    };
  },
  async mutation(
    fn: FunctionReference<"mutation">,
    { data }: { data: Partial<(typeof rows)[number]> },
  ) {
    if (getFunctionName(fn) !== "categories:saveAdmin") throw Error();
    rows = [{ ...rows[0], ...data }];
    listeners.forEach((notify) => notify());
  },
};

createRoot(document.getElementById("root")!).render(
  <ConvexProvider client={client as unknown as ConvexReactClient}>
    <BrowserRouter>
      <Routes>
        <Route path="admin">{adminSectionRoutes()}</Route>
      </Routes>
    </BrowserRouter>
  </ConvexProvider>,
);

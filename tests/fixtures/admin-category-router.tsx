import { ConvexProvider, type ConvexReactClient } from "convex/react";
import { getFunctionName, type FunctionReference } from "convex/server";
import { createRoot } from "react-dom/client";
import {
  createBrowserRouter,
  createRoutesFromElements,
  Link,
  Outlet,
  Route,
  RouterProvider,
} from "react-router";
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

const router = createBrowserRouter(
  createRoutesFromElements(
    <>
      <Route
        path="admin"
        element={
          <>
            <Link to="/admin/done">fixture leave</Link>
            <Outlet />
          </>
        }
      >
        {adminSectionRoutes()}
      </Route>
      <Route path="admin/done" element={<p>تمت المغادرة</p>} />
    </>,
  ),
);

createRoot(document.getElementById("root")!).render(
  <ConvexProvider client={client as unknown as ConvexReactClient}>
    <RouterProvider router={router} />
  </ConvexProvider>,
);

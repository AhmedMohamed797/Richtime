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
function dashboardMetrics() {
  const counts = { totalProducts: 0, publishedProducts: 0 };
  return {
    status: "ready",
    metrics: { ...counts, outOfStockProducts: 0, activeOffers: 0 },
    categories: rows.map((row) => ({
      ...row,
      ...counts,
      visible: row.isActive,
      syncPending: false,
    })),
  };
}
let dashboard = dashboardMetrics();
const client = {
  watchQuery(query: FunctionReference<"query">) {
    const name = getFunctionName(query);
    if (name !== "categories:listAdmin" && name !== "products:dashboardMetrics")
      throw Error("Unexpected category fixture query");
    return {
      localQueryResult: () =>
        name === "categories:listAdmin" ? rows : dashboard,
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
    dashboard = dashboardMetrics();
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

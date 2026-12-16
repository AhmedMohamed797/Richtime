import { ConvexProvider, type ConvexReactClient } from "convex/react";
import { getFunctionName, type FunctionReference } from "convex/server";
import { createRoot } from "react-dom/client";
import {
  createBrowserRouter,
  createRoutesFromElements,
  Route,
  RouterProvider,
} from "react-router";
import { adminSectionRoutes } from "@/app/admin-routes";
import { AdminShell } from "@/components/admin/admin-shell";
import { DirectionProvider } from "@/components/ui/direction";
import { ThemeProvider } from "@/providers/theme-provider";
import "@/styles/globals.css";

// Exercise the real dashboard route and hooks without a backend connection.
const scenario = new URLSearchParams(window.location.search).get("fixture");

const readyResult = {
  status: "ready",
  metrics: {
    totalProducts: 5,
    publishedProducts: 4,
    outOfStockProducts: 0,
    activeOffers: 2,
  },
  categories: [
    {
      id: "fixture-perfumes",
      name: "عطور",
      slug: "perfumes",
      isActive: true,
      visible: true,
      syncPending: false,
      totalProducts: 5,
      publishedProducts: 4,
    },
    {
      id: "fixture-accessories",
      name: "إكسسوارات",
      slug: "accessories",
      isActive: false,
      visible: false,
      syncPending: false,
      totalProducts: 0,
      publishedProducts: 0,
    },
  ],
};

const zeroResult = {
  status: "ready",
  metrics: {
    totalProducts: 0,
    publishedProducts: 0,
    outOfStockProducts: 0,
    activeOffers: 0,
  },
  categories: [
    {
      id: "fixture-perfumes",
      name: "عطور",
      slug: "perfumes",
      isActive: true,
      visible: true,
      syncPending: false,
      totalProducts: 0,
      publishedProducts: 0,
    },
    {
      id: "fixture-accessories",
      name: "إكسسوارات",
      slug: "accessories",
      isActive: false,
      visible: false,
      syncPending: false,
      totalProducts: 0,
      publishedProducts: 0,
    },
  ],
};

const client = {
  watchQuery(query: FunctionReference<"query">) {
    if (getFunctionName(query) !== "products:dashboardMetrics")
      throw Error("unexpected query");
    return {
      localQueryResult: () => {
        if (scenario === "loading") return undefined;
        if (scenario === "stale") return { status: "stale" };
        if (scenario === "zero") return zeroResult;
        return readyResult;
      },
      onUpdate() {
        return () => {};
      },
    };
  },
};

const router = createBrowserRouter(
  createRoutesFromElements(
    <Route
      path="admin"
      element={
        <AdminShell
          onLogout={() => {
            document.body.dataset.logout = "yes";
          }}
        />
      }
    >
      {adminSectionRoutes()}
    </Route>,
  ),
);

createRoot(document.getElementById("root")!).render(
  <DirectionProvider dir="rtl">
    <ThemeProvider>
      <ConvexProvider client={client as unknown as ConvexReactClient}>
        <RouterProvider router={router} />
      </ConvexProvider>
    </ThemeProvider>
  </DirectionProvider>,
);

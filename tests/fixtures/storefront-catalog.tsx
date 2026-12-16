import { ConvexProvider, type ConvexReactClient } from "convex/react";
import { getFunctionName, type FunctionReference } from "convex/server";
import { useState } from "react";
import { createRoot } from "react-dom/client";
import {
  createBrowserRouter,
  createRoutesFromElements,
  Route,
  RouterProvider,
} from "react-router";

import type { Id } from "../../convex/_generated/dataModel";
import { PublicLayout } from "@/components/layout/public-layout";
import { DirectionProvider } from "@/components/ui/direction";
import { HomePage } from "@/pages/home-page";
import { ProductDetailsPage } from "@/pages/product-details-page";
import { CategoryPage, OffersPage } from "@/pages/placeholder-pages";
import { BackendAvailabilityProvider } from "@/providers/backend-provider";
import { ThemeProvider } from "@/providers/theme-provider";
import "@/styles/globals.css";

type Scenario =
  | "ready"
  | "empty"
  | "missing"
  | "error"
  | "loading"
  | "sparse"
  | "latest-pending";
let scenario: Scenario = location.search === "?loading" ? "loading" : "ready";
const listeners = new Set<() => void>();

const category = {
  id: "category-1" as Id<"categories">,
  name: "العطور",
  slug: "perfumes",
  icon: "perfume",
  sortOrder: 0,
  description: "مجموعة عطور مختارة بعناية.",
  imageUrl:
    "https://res.cloudinary.com/demo/image/upload/v1/richtime/dev/category.webp",
};

function makeCard(index: number) {
  return {
    id: `product-${index}` as Id<"products">,
    name: index === 1 ? "عطر تجريبي" : `منتج تجريبي ${index}`,
    slug: `product-${index}`,
    price: 19900,
    oldPrice: index % 2 ? 25000 : undefined,
    isOffer: index % 2 === 1,
    available: true,
    thumbnailUrl:
      "https://res.cloudinary.com/demo/image/upload/v1/richtime/dev/sample.webp",
    imageAlt: `صورة المنتج ${index}`,
  };
}

function notify(next: Scenario) {
  scenario = next;
  listeners.forEach((listener) => listener());
}

const client = {
  logger: console,
  watchQuery(
    query: FunctionReference<"query">,
    rawArgs: Record<string, unknown>,
  ) {
    const name = getFunctionName(query);
    if (name === "categories:listPublic") {
      return {
        localQueryResult: () =>
          scenario === "error"
            ? []
            : [
                {
                  id: category.id,
                  name: category.name,
                  slug: category.slug,
                  icon: category.icon,
                  sortOrder: 0,
                },
              ],
        onUpdate(listener: () => void) {
          listeners.add(listener);
          return () => listeners.delete(listener);
        },
      };
    }
    if (name === "categories:getBySlug") {
      return {
        localQueryResult: () => (scenario === "missing" ? null : category),
        onUpdate(listener: () => void) {
          listeners.add(listener);
          return () => listeners.delete(listener);
        },
      };
    }
    if (name === "settings:getPublic") {
      return {
        localQueryResult: () =>
          scenario === "loading"
            ? undefined
            : scenario === "ready" || scenario === "empty"
              ? {
                  whatsappNumber: "01001234567",
                  phone: "+20 100 123 4567",
                  email: "hello@example.com",
                }
              : null,
        onUpdate(listener: () => void) {
          listeners.add(listener);
          return () => listeners.delete(listener);
        },
      };
    }
    if (name === "products:listRelated") {
      return { localQueryResult: () => [], onUpdate: () => () => undefined };
    }
    if (name === "products:getBySlug") {
      return {
        localQueryResult() {
          if (scenario === "error") throw new Error("Product unavailable");
          if (scenario === "missing") return null;
          const outOfStock = scenario === "empty";
          return {
            id: "product-1",
            name: "عطر تجريبي",
            slug: "product-1",
            price: 19900,
            oldPrice: 25000,
            isOffer: true,
            available: !outOfStock,
            category: {
              id: category.id,
              name: category.name,
              slug: category.slug,
              icon: category.icon,
              sortOrder: 0,
            },
            description: "عطر فاخر للوصول اليومي.",
            stock: outOfStock ? 0 : 8,
            colors: ["ذهبي", "أسود"],
            images: [
              {
                url: "https://res.cloudinary.com/demo/image/upload/v1/richtime/dev/product-1.webp",
                alt: "العطر التجريبي الأمامي",
                isPrimary: true,
              },
              {
                url: "https://res.cloudinary.com/demo/image/upload/v1/richtime/dev/product-2.webp",
                alt: "العطر التجريبي الجانبي",
                isPrimary: false,
              },
            ],
            amazonUrl: outOfStock ? undefined : "https://www.amazon.eg/dp/test",
            jumiaUrl: outOfStock ? undefined : "https://www.jumia.com.eg/test",
          };
        },
        onUpdate(listener: () => void) {
          listeners.add(listener);
          return () => listeners.delete(listener);
        },
      };
    }
    if (
      name !== "products:listLatest" &&
      name !== "products:listOffers" &&
      name !== "products:listByCategory"
    ) {
      throw new Error(`Unexpected query: ${name}`);
    }
    const args = rawArgs as {
      paginationOpts?: { cursor?: string | null; numItems?: number };
    };
    const cursor = args.paginationOpts?.cursor ?? null;
    return {
      localQueryResult() {
        if (scenario === "error") throw new Error("Catalog unavailable");
        if (scenario === "loading") return undefined;
        if (scenario === "latest-pending" && name === "products:listLatest")
          return undefined;
        if (scenario === "sparse" || scenario === "latest-pending") {
          return {
            page: name === "products:listLatest" ? [makeCard(2)] : [],
            isDone: true,
            continueCursor: "",
          };
        }
        if (scenario === "empty") {
          return { page: [], isDone: true, continueCursor: "" };
        }
        const page =
          name === "products:listOffers"
            ? [makeCard(1), makeCard(2)]
            : cursor
              ? [makeCard(22)]
              : [makeCard(1), makeCard(2), makeCard(3), makeCard(4)];
        return {
          page,
          isDone: name === "products:listOffers" || cursor !== null,
          continueCursor: cursor ? "" : "page-2",
        };
      },
      onUpdate(listener: () => void) {
        listeners.add(listener);
        return () => listeners.delete(listener);
      },
    };
  },
};

function ScenarioControls() {
  const [, rerender] = useState(0);
  function change(next: Scenario) {
    notify(next);
    rerender((value) => value + 1);
  }
  return (
    <div className="mx-auto flex max-w-6xl flex-wrap gap-2 px-4 pt-4" dir="rtl">
      {(
        [
          "ready",
          "empty",
          "missing",
          "error",
          "latest-pending",
          "sparse",
        ] as const
      ).map((item) => (
        <button
          key={item}
          type="button"
          className="min-h-11 rounded-lg border border-input bg-card px-3 text-sm font-bold"
          onClick={() => change(item)}
        >
          {item}
        </button>
      ))}
    </div>
  );
}

const unavailable =
  new URL(window.location.href).searchParams.get("unavailable") === "1";

const router = createBrowserRouter(
  createRoutesFromElements(
    <Route
      element={
        <BackendAvailabilityProvider available={!unavailable}>
          <PublicLayout />
        </BackendAvailabilityProvider>
      }
    >
      <Route
        index
        element={
          <>
            <ScenarioControls />
            <HomePage />
          </>
        }
      />
      <Route
        path="offers"
        element={
          <>
            <ScenarioControls />
            <OffersPage />
          </>
        }
      />
      <Route
        path="categories/:slug"
        element={
          <>
            <ScenarioControls />
            <CategoryPage />
          </>
        }
      />
      <Route
        path="products/:slug"
        element={
          <>
            <ScenarioControls />
            <ProductDetailsPage />
          </>
        }
      />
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

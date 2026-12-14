import { ConvexProvider, type ConvexReactClient } from "convex/react";
import { getFunctionName, type FunctionReference } from "convex/server";
import { createRoot } from "react-dom/client";
import {
  createBrowserRouter,
  createRoutesFromElements,
  Route,
  RouterProvider,
} from "react-router";

import type { Id } from "../../convex/_generated/dataModel";
import { FavoritesPage } from "@/pages/favorites-page";
import { PublicLayout } from "@/components/layout/public-layout";
import { ProductCard } from "@/components/storefront/product-card";
import { ProductDetailsPage } from "@/pages/product-details-page";
import { DirectionProvider } from "@/components/ui/direction";
import type { PublicProductCard } from "@/lib/pagination";
import { BackendAvailabilityProvider } from "@/providers/backend-provider";
import { ThemeProvider } from "@/providers/theme-provider";
import "@/styles/globals.css";

const IMG_URL =
  "https://res.cloudinary.com/demo/image/upload/v1/richtime/dev/sample.webp";

const category = {
  id: "category-1" as Id<"categories">,
  name: "العطور",
  slug: "perfumes",
  icon: "perfume",
  sortOrder: 0,
};

function makeCard(index: number): PublicProductCard {
  return {
    id: `product-${index}` as Id<"products">,
    name: `منتج تجريبي ${index}`,
    slug: `product-${index}`,
    price: 19900,
    oldPrice: index % 2 ? 25000 : undefined,
    isOffer: index % 2 === 1,
    available: true,
    thumbnailUrl: IMG_URL,
    imageAlt: `صورة المنتج ${index}`,
  };
}

function FavoritesGrid() {
  return (
    <div className="mx-auto grid max-w-6xl grid-cols-2 gap-4 px-4 py-6 sm:grid-cols-3 lg:grid-cols-4">
      {[1, 2, 3, 4].map((index) => (
        <ProductCard
          key={index}
          product={makeCard(index)}
          headingLevel="h2"
          priority={index === 1}
        />
      ))}
    </div>
  );
}

const scenario = new URLSearchParams(location.search).get("scenario");
const requests: string[][] = [];
let relatedReady = false;
Object.assign(window, { requests });
const client = {
  logger: console,
  watchQuery(
    query: FunctionReference<"query">,
    rawArgs: Record<string, unknown>,
  ) {
    const name = getFunctionName(query);
    if (name === "categories:listPublic") {
      return {
        localQueryResult: () => [category],
        onUpdate() {
          return () => undefined;
        },
      };
    }
    if (name === "settings:getPublic") {
      return {
        localQueryResult: () => ({
          whatsappNumber: "01001234567",
          phone: "+20 100 123 4567",
          email: "hello@example.com",
        }),
        onUpdate() {
          return () => undefined;
        },
      };
    }
    if (name === "products:getByIds") {
      const ids = rawArgs.ids as string[];
      const products = [1, 2, 3, 4]
        .map(makeCard)
        .filter((product) => ids.includes(product.id));
      return {
        localQueryResult() {
          if (scenario === "error" && !sessionStorage.getItem("retry"))
            throw new Error("Fixture failure");
          return scenario === "loading" ? undefined : products;
        },
        onUpdate() {
          requests.push(ids);
          return () => undefined;
        },
      };
    }
    if (name === "products:listRelated") {
      const { id } = rawArgs as { id: string };
      const peers = [1, 2, 3, 4, 5]
        .map(makeCard)
        .filter((card) => card.id !== id);

      return {
        localQueryResult() {
          if (scenario === "related-error") throw new Error("Related failure");
          if (scenario === "related" && id === "product-2" && !relatedReady)
            return undefined;
          return scenario === "related" ? peers : [];
        },
        onUpdate(listener: () => void) {
          requests.push([id]);
          function resolve() {
            relatedReady = true;
            listener();
          }
          window.addEventListener("resolve-related", resolve);
          return () => window.removeEventListener("resolve-related", resolve);
        },
      };
    }
    if (name === "products:getBySlug") {
      const { slug } = rawArgs as { slug: string };
      const match = /^product-(\d+)$/.exec(slug);
      return {
        localQueryResult() {
          if (!match) return null;
          const index = Number(match[1]);
          return {
            id: `product-${index}` as Id<"products">,
            name: `منتج تجريبي ${index}`,
            slug,
            price: 19900,
            oldPrice: 25000,
            isOffer: true,
            available: true,
            category,
            description: "وصف المنتج التجريبي.",
            stock: 8,
            colors: ["ذهبي", "أسود"],
            images: [
              { url: IMG_URL, alt: `صورة المنتج ${index}`, isPrimary: true },
            ],
            amazonUrl: "https://www.amazon.eg/dp/test",
          };
        },
        onUpdate() {
          return () => undefined;
        },
      };
    }
    throw new Error(`Unexpected query: ${name}`);
  },
};

const router = createBrowserRouter(
  createRoutesFromElements(
    <Route
      element={
        <BackendAvailabilityProvider available={scenario !== "offline"}>
          <PublicLayout />
        </BackendAvailabilityProvider>
      }
    >
      <Route path="favorites" element={<FavoritesPage />} />
      <Route index element={<FavoritesGrid />} />
      <Route path="products/:slug" element={<ProductDetailsPage />} />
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

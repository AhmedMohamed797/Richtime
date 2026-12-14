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
import { ThemeProvider } from "@/providers/theme-provider";
import { DirectionProvider } from "@/components/ui/direction";
import type { AdminProduct } from "@/lib/product-form";
import "@/styles/globals.css";

// In-memory subscriptions only. No Convex client or sign-in.
const categories = [
  {
    id: "fixture",
    name: "قسم تجريبي",
    isActive: true,
    slug: "fixture",
    sortOrder: 1,
  },
];
let product: AdminProduct | null = null;
// The listing row and its quick commerce editor share one reactive record.
let listing: AdminProduct = {
  id: "listing-1" as AdminProduct["id"],
  slug: "listing-1",
  data: {
    categoryId: "fixture" as AdminProduct["data"]["categoryId"],
    name: "منتج تجريبي",
    description: "منتج تجريبي",
    price: 1234,
    oldPrice: 1500,
    stock: 3,
    colors: [],
    amazonUrl: "https://www.amazon.eg/listing-1",
    jumiaUrl: "https://jumia.com.eg/listing-1",
    isOffer: true,
  },
  hasMedia: true,
  updatedAt: 10,
  gallery: null,
  previews: [],
  isActive: true,
  isPublished: true,
};
const listeners = new Set<() => void>();
// Single settings row for the settings page fixture.
let settingsRow: {
  id: string;
  bannerTitle?: string;
  bannerImage?: {
    publicId: string;
    secureUrl: string;
    width: number;
    height: number;
    alt?: string;
    isPrimary: boolean;
    sortOrder: number;
  };
  bannerAssetId?: string;
  phone?: string;
  whatsappNumber?: string;
  email?: string;
  socialLinks?: Array<{ label: string; url: string }>;
  updatedAt: number;
} = {
  id: "settings-1",
  bannerTitle: "بنر تجريبي",
  bannerImage: {
    publicId: "fixture/banner-old",
    secureUrl:
      "https://res.cloudinary.com/fixture/image/upload/v1/banner-old.png",
    width: 1200,
    height: 400,
    alt: "بنر المتجر",
    isPrimary: true,
    sortOrder: 0,
  },
  bannerAssetId: "banner-old-asset",
  phone: "+20 100 000 0000",
  whatsappNumber: "01000000000",
  email: "shop@richtime.example",
  socialLinks: [{ label: "فيسبوك", url: "https://facebook.com/richtime" }],
  updatedAt: 7,
};
let saves = 0;
let tickets = 0;
window.addEventListener("fixture:change", () => {
  if (product)
    product = {
      ...product,
      updatedAt: product.updatedAt + 1,
      data: { ...product.data, name: "تعديل آخر" },
    };
  listeners.forEach((notify) => notify());
});
const client = {
  async action(
    fn: FunctionReference<"action">,
    args: { ticketId: string; publicId: string },
  ) {
    if (
      getFunctionName(fn) !== "mediaNode:finalizeUpload" ||
      args.publicId !== "fixture/" + args.ticketId
    )
      throw Error("Unexpected finalization");
    document.body.dataset.verified = args.ticketId;
    return { status: "verified", assetId: args.ticketId };
  },
  watchQuery(
    query: FunctionReference<"query">,
    args?: Record<string, unknown>,
  ) {
    const fn = getFunctionName(query);
    if (
      ![
        "products:getAdmin",
        "products:listAdmin",
        "settings:getAdmin",
        "categories:listAdmin",
      ].includes(fn)
    )
      throw Error("Unexpected query");
    return {
      localQueryResult: () => {
        if (fn === "settings:getAdmin") return settingsRow;
        if (fn === "products:getAdmin")
          return args?.id === listing.id ? listing : product;
        if (fn === "categories:listAdmin") return categories;
        const rows = [
          {
            id: listing.id,
            name: listing.data.name,
            slug: listing.slug,
            price: listing.data.price,
            oldPrice: listing.data.oldPrice,
            stock: listing.data.stock,
            isPublished: listing.isPublished,
            isActive: listing.isActive,
            status: listing.isPublished ? "published" : "draft",
            isOffer: listing.data.isOffer,
            available: listing.data.stock > 0,
            category: {
              id: "fixture",
              name: "قسم تجريبي",
              slug: "fixture",
            },
            primaryImage: {
              url: "https://res.cloudinary.com/fixture/image/upload/v1/fixture/listing.png",
              alt: "منتج تجريبي",
              width: 24,
              height: 24,
            },
          },
        ];
        const search =
          typeof args?.search === "string" ? args.search.trim() : "";
        const publication =
          typeof args?.publication === "string" ? args.publication : "all";
        const stock = typeof args?.stock === "string" ? args.stock : "all";
        const offers = typeof args?.offers === "string" ? args.offers : "all";
        const filtered = rows.filter(
          (row) =>
            (!search || row.name.includes(search)) &&
            (publication === "all" ||
              (publication === "published"
                ? row.isPublished
                : !row.isPublished)) &&
            (stock === "all" ||
              (stock === "in_stock" ? row.stock > 0 : row.stock === 0)) &&
            (offers === "all" ||
              (offers === "offers" ? row.isOffer : !row.isOffer)),
        );
        return {
          page: filtered,
          isDone: true,
          continueCursor: "end",
        };
      },
      onUpdate(listener: () => void) {
        listeners.add(listener);
        return () => listeners.delete(listener);
      },
    };
  },
  async mutation(
    fn: FunctionReference<"mutation">,
    args: Pick<AdminProduct, "data" | "slug"> & {
      id?: string;
      expectedUpdatedAt?: number;
      gallery?: AdminProduct["gallery"];
      assetId?: string;
      price?: number;
      oldPrice?: number | null;
      stock?: number;
      isOffer?: boolean;
      amazonUrl?: string | null;
      jumiaUrl?: string | null;
      bannerAssetId?: string | null;
      bannerAlt?: string;
      referenceType?: string;
      referenceId?: string;
    },
  ) {
    const name = getFunctionName(fn);
    if (name === "media:keepProductUploads") {
      document.body.dataset.renewed = JSON.stringify(args);
      return;
    }
    if (name === "media:reserveAttachment") {
      document.body.dataset.reserved = String(args.assetId);
      return { assetId: args.assetId, duplicate: false };
    }
    if (name === "media:releaseAttachment") {
      document.body.dataset.released = String(args.assetId);
      return;
    }
    if (name === "settings:saveAdmin") {
      const expected = args.expectedUpdatedAt ?? null;
      if (document.body.dataset.staleSettings === "1") {
        document.body.dataset.staleSettings = "";
        settingsRow = { ...settingsRow, updatedAt: settingsRow.updatedAt + 1 };
        listeners.forEach((notify) => notify());
        throw { data: { code: "STALE_SETTINGS" } };
      }
      if (expected !== settingsRow.updatedAt)
        throw { data: { code: "STALE_SETTINGS" } };
      document.body.dataset.settings = JSON.stringify(args);
      document.body.dataset.settingsCalls = String(
        Number(document.body.dataset.settingsCalls ?? 0) + 1,
      );
      await new Promise((resolve) => setTimeout(resolve, 200));
      const data = (args as { data?: Record<string, unknown> }).data ?? {};
      const bannerImage =
        args.bannerAssetId === null
          ? undefined
          : typeof args.bannerAssetId === "string"
            ? {
                publicId: "fixture/" + args.bannerAssetId,
                secureUrl:
                  "https://res.cloudinary.com/fixture/image/upload/v1/" +
                  args.bannerAssetId +
                  ".png",
                width: 1600,
                height: 500,
                alt: args.bannerAlt || undefined,
                isPrimary: true,
                sortOrder: 0,
              }
            : (data.bannerImage as typeof settingsRow.bannerImage);
      settingsRow = {
        ...settingsRow,
        bannerTitle: data.bannerTitle as string | undefined,
        bannerImage,
        bannerAssetId:
          args.bannerAssetId === null
            ? undefined
            : typeof args.bannerAssetId === "string"
              ? args.bannerAssetId
              : settingsRow.bannerAssetId,
        phone: data.phone as string | undefined,
        whatsappNumber: data.whatsappNumber as string | undefined,
        email: data.email as string | undefined,
        socialLinks: data.socialLinks as
          Array<{ label: string; url: string }> | undefined,
        updatedAt: settingsRow.updatedAt + 1,
      };
      listeners.forEach((notify) => notify());
      return { id: settingsRow.id, updatedAt: settingsRow.updatedAt };
    }
    if (name === "products:updateCommerceAdmin") {
      if (
        args.id !== listing.id ||
        args.expectedUpdatedAt !== listing.updatedAt
      )
        throw { data: { code: "STALE_PRODUCT" } };
      if (document.body.dataset.staleCommerce === "1") {
        document.body.dataset.staleCommerce = "";
        listing = { ...listing, updatedAt: listing.updatedAt + 1 };
        listeners.forEach((notify) => notify());
        throw { data: { code: "STALE_PRODUCT" } };
      }
      const reject = document.body.dataset.rejectCommerce;
      if (reject)
        throw {
          data: {
            code: reject,
            field: document.body.dataset.rejectCommerceField,
          },
        };
      document.body.dataset.commerce = JSON.stringify(args);
      document.body.dataset.commerceCalls = String(
        Number(document.body.dataset.commerceCalls ?? 0) + 1,
      );
      await new Promise((resolve) => setTimeout(resolve, 200));
      const current = listing.data;
      const next = {
        price: args.price ?? current.price,
        oldPrice:
          args.oldPrice === null
            ? undefined
            : (args.oldPrice ?? current.oldPrice),
        stock: args.stock ?? current.stock,
        isOffer: args.isOffer ?? current.isOffer,
        amazonUrl:
          args.amazonUrl === null
            ? undefined
            : (args.amazonUrl ?? current.amazonUrl),
        jumiaUrl:
          args.jumiaUrl === null
            ? undefined
            : (args.jumiaUrl ?? current.jumiaUrl),
      };
      listing = {
        ...listing,
        updatedAt: listing.updatedAt + 1,
        data: { ...current, ...next },
      };
      listeners.forEach((notify) => notify());
      return {
        id: listing.id,
        updatedAt: listing.updatedAt,
        price: next.price,
        oldPrice: next.oldPrice,
        stock: next.stock,
        available: next.stock > 0,
        isOffer: next.isOffer,
      };
    }
    if (
      [
        "products:publishAdmin",
        "products:unpublishAdmin",
        "products:deleteAdmin",
      ].includes(name)
    ) {
      if (
        !product ||
        args.id !== product.id ||
        args.expectedUpdatedAt !== product.updatedAt
      )
        throw { data: { code: "STALE_PRODUCT" } };
      if (document.body.dataset.reject === name)
        throw { data: { code: "MEDIA_ASSET_NOT_ATTACHABLE" } };
      document.body.dataset.operation = name;
      const active = name === "products:publishAdmin";
      product =
        name === "products:deleteAdmin"
          ? null
          : {
              ...product,
              isActive: active,
              isPublished: active,
              updatedAt: ++saves,
            };
      listeners.forEach((notify) => notify());
      return;
    }
    if (name === "media:authorizeUpload") {
      const ticketId = "image-" + ++tickets;
      document.body.dataset.ticket = JSON.stringify(args);
      return {
        ticketId,
        publicId: "fixture/" + ticketId,
        folder: "fixture",
        endpoint: "/fixture-upload/" + ticketId,
        signature: "unused",
        timestamp: 1,
        apiKey: "unused",
      };
    }
    if (name === "media:abandonUpload") {
      document.body.dataset.abandoned = args.assetId;
      return;
    }
    document.body.dataset.saves = String(++saves);
    document.body.dataset.payload = JSON.stringify(args);
    await new Promise((resolve) => setTimeout(resolve, 150));
    if (args.slug === "taken")
      throw { data: { code: "SLUG_TAKEN", field: "slug" } };
    if (
      name !== (product ? "products:updateAdmin" : "products:createAdmin") ||
      args.expectedUpdatedAt !== product?.updatedAt ||
      args.id !== product?.id
    )
      throw Error("Unexpected write");
    const gallery = args.gallery ?? product?.gallery ?? [];
    product = {
      id: "synthetic" as AdminProduct["id"],
      data: args.data,
      slug: args.slug || "generated",
      updatedAt: saves,
      hasMedia: gallery.length > 0,
      gallery,
      previews: gallery.map(({ assetId }) => ({
        assetId,
        src:
          "https://res.cloudinary.com/fixture/image/upload/v1/fixture/" +
          assetId +
          ".png",
        width: 24,
        height: 24,
      })),
      isActive: product?.isActive ?? false,
      isPublished: product?.isPublished ?? false,
    };
    listeners.forEach((notify) => notify());
    return product.id;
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

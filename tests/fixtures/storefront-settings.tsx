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

import { PublicLayout } from "@/components/layout/public-layout";
import { DirectionProvider } from "@/components/ui/direction";
import { BackendAvailabilityProvider } from "@/providers/backend-provider";
import { ThemeProvider } from "@/providers/theme-provider";
import "@/styles/globals.css";

const scenarios = [
  "loading",
  "empty",
  "ready",
  "title",
  "image",
  "error",
] as const;
type SettingsScenario = (typeof scenarios)[number];

const readySettings = {
  bannerTitle: "بانر Richtime التجريبي",
  bannerImageUrl:
    "https://res.cloudinary.com/demo/image/upload/v1/richtime/dev/banner.webp",
  bannerAlt: "صورة بانر تجريبية",
  phone: "+20 100 123 4567",
  whatsappNumber: "+20 100 123 4567",
  email: "hello@example.com",
  socialLinks: [
    { label: "إنستغرام", url: "https://example.com/instagram" },
    { label: "فيسبوك", url: "https://example.com/facebook" },
  ],
};

let scenario: SettingsScenario = "loading";
const settingsListeners = new Set<() => void>();

function setScenario(next: SettingsScenario) {
  scenario = next;
  settingsListeners.forEach((notify) => notify());
}

const client = {
  logger: console,
  watchQuery(query: FunctionReference<"query">) {
    const name = getFunctionName(query);
    if (name === "categories:listPublic") {
      return {
        localQueryResult: () => [],
        onUpdate(listener: () => void) {
          return () => listener();
        },
      };
    }
    if (name !== "settings:getPublic") {
      throw new Error(`Unexpected query: ${name}`);
    }
    return {
      localQueryResult() {
        if (scenario === "loading") return undefined;
        if (scenario === "empty") return null;
        if (scenario === "title") return { bannerTitle: "عنوان تجريبي" };
        if (scenario === "image")
          return { bannerImageUrl: readySettings.bannerImageUrl };
        if (scenario === "error") throw new Error("Settings unavailable");
        return readySettings;
      },
      onUpdate(listener: () => void) {
        settingsListeners.add(listener);
        return () => settingsListeners.delete(listener);
      },
    };
  },
};

function SettingsProbe() {
  const [, rerender] = useState(0);
  function change(next: SettingsScenario) {
    setScenario(next);
    rerender((value) => value + 1);
  }

  return (
    <div className="mx-auto flex max-w-6xl flex-wrap gap-2 px-4 py-6" dir="rtl">
      {scenarios.map((item) => (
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

const router = createBrowserRouter(
  createRoutesFromElements(
    <>
      <Route
        element={
          <BackendAvailabilityProvider
            available={
              new URL(window.location.href).searchParams.get("unavailable") !==
              "1"
            }
          >
            <PublicLayout />
          </BackendAvailabilityProvider>
        }
      >
        <Route index element={<SettingsProbe />} />
      </Route>
    </>,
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

import { BackendProvider } from "@/providers/backend-provider";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import { App } from "@/app/app";
import { DirectionProvider } from "@/components/ui/direction";
import { ThemeProvider } from "@/providers/theme-provider";
import "@/styles/globals.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <DirectionProvider dir="rtl">
      <ThemeProvider>
        <BackendProvider>
          <App />
        </BackendProvider>
      </ThemeProvider>
    </DirectionProvider>
  </StrictMode>,
);

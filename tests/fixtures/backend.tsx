import { createRoot } from "react-dom/client";
import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { BackendProvider } from "../../src/providers/backend-provider";

function Probe() {
  const status = useQuery(api.health.ping);
  return <output>{status}</output>;
}

const url = new URL(import.meta.env.VITE_CONVEX_URL);
if (!["127.0.0.1", "localhost", "[::1]"].includes(url.hostname)) {
  throw new Error("The integration fixture requires a loopback backend.");
}
document.documentElement.dataset.backendOrigin = url.origin;
createRoot(document.getElementById("root")!).render(
  <BackendProvider>
    <Probe />
  </BackendProvider>,
);

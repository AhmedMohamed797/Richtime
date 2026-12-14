import { ConvexAuthProvider } from "@convex-dev/auth/react";
import { ConvexReactClient } from "convex/react";
import { createContext, useContext, type ReactNode } from "react";
import { api } from "../../convex/_generated/api";

const url = import.meta.env.VITE_CONVEX_URL;
const client = url ? new ConvexReactClient(url) : undefined;
const BackendAvailabilityContext = createContext(!!client);

export function useBackendAvailability() {
  return useContext(BackendAvailabilityContext);
}

export function BackendAvailabilityProvider({
  available,
  children,
}: {
  available: boolean;
  children: ReactNode;
}) {
  return (
    <BackendAvailabilityContext.Provider value={available}>
      {children}
    </BackendAvailabilityContext.Provider>
  );
}

export function BackendProvider({ children }: { children: ReactNode }) {
  if (!client) {
    return (
      <BackendAvailabilityContext.Provider value={false}>
        {children}
      </BackendAvailabilityContext.Provider>
    );
  }
  return (
    <BackendAvailabilityContext.Provider value={true}>
      <ConvexAuthProvider
        client={client}
        api={{
          refreshSession: api.auth.refreshSession,
          signOut: api.auth.signOut,
          isAuthenticated: api.auth.isAuthenticated,
        }}
      >
        {children}
      </ConvexAuthProvider>
    </BackendAvailabilityContext.Provider>
  );
}

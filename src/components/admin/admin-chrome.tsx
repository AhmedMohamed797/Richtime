import { createContext, useContext, type ReactNode } from "react";

const AdminChromeContext = createContext({ basePath: "/admin" });

export function AdminChromeProvider({
  basePath,
  children,
}: {
  basePath: string;
  children: ReactNode;
}) {
  return (
    <AdminChromeContext.Provider value={{ basePath }}>
      {children}
    </AdminChromeContext.Provider>
  );
}

export function useAdminChrome() {
  return useContext(AdminChromeContext);
}

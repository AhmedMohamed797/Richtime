import {
  createContext,
  useContext,
  type ReactNode,
  type RefObject,
} from "react";

type Chrome = {
  basePath: string;
  confirmLogout?: RefObject<(() => boolean) | null>;
};
const AdminChromeContext = createContext<Chrome>({ basePath: "/admin" });

export function AdminChromeProvider({
  basePath,
  confirmLogout,
  children,
}: Chrome & {
  children: ReactNode;
}) {
  return (
    <AdminChromeContext.Provider value={{ basePath, confirmLogout }}>
      {children}
    </AdminChromeContext.Provider>
  );
}

export function useAdminChrome() {
  return useContext(AdminChromeContext);
}

import { useState } from "react";

import { AdminShell } from "@/components/admin/admin-shell";

export function DevAdminLayout() {
  const [logoutNotice, setLogoutNotice] = useState<string | null>(null);

  return (
    <AdminShell
      basePath="/dev/admin-layout"
      onLogout={() => setLogoutNotice("تم طلب تسجيل الخروج")}
      logoutNotice={logoutNotice}
    />
  );
}

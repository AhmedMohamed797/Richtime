import type { ReactNode } from "react";
import { Dialog as DialogPrimitive } from "radix-ui";
import { X } from "lucide-react";

import { BrandLogo } from "@/components/shared/brand-logo";

const compactLogo = "h-10 max-w-36 sm:h-10 lg:h-10";

export function AdminDrawer({
  open,
  onOpenChange,
  onCloseAutoFocus,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCloseAutoFocus: (event: Event) => void;
  children: ReactNode;
}) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-40 bg-foreground/40" />
        <DialogPrimitive.Content
          id="admin-drawer"
          aria-describedby="admin-drawer-description"
          onCloseAutoFocus={onCloseAutoFocus}
          className="fixed inset-y-0 start-0 z-50 flex w-[min(100%,18rem)] flex-col gap-4 bg-primary p-4 text-primary-foreground shadow-menu outline-none dark:bg-shell dark:text-foreground"
        >
          <div className="flex items-center justify-between gap-3">
            <BrandLogo className={compactLogo} />
            <DialogPrimitive.Close className="inline-flex size-11 items-center justify-center rounded-xl border border-input bg-card text-card-foreground">
              <X className="size-5" aria-hidden="true" />
              <span className="sr-only">إغلاق قائمة الإدارة</span>
            </DialogPrimitive.Close>
          </div>
          <DialogPrimitive.Title className="text-base font-bold">
            قائمة الإدارة
          </DialogPrimitive.Title>
          <DialogPrimitive.Description
            id="admin-drawer-description"
            className="text-sm text-muted-foreground"
          >
            روابط أقسام لوحة الإدارة. الصفحات ما زالت قيد التجهيز.
          </DialogPrimitive.Description>
          {children}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

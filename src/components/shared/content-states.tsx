import { CircleAlert, PackageOpen, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

type StateProps = {
  title: string;
  description: string;
  icon?: LucideIcon;
};

export function EmptyState({
  title,
  description,
  icon: Icon = PackageOpen,
}: StateProps) {
  return (
    <Card data-state-kind="empty">
      <CardContent className="flex items-start gap-4 sm:items-center">
        <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-secondary text-secondary-foreground">
          <Icon className="size-5" aria-hidden="true" />
        </span>
        <div className="space-y-1">
          <p className="font-bold">{title}</p>
          <p className="text-sm leading-relaxed text-muted-foreground">
            {description}
          </p>
        </div>
      </CardContent>
    </Card>
  );
}

export function LoadingState({ label = "جاري التحميل" }: { label?: string }) {
  return (
    <div
      role="status"
      data-state-kind="loading"
      className="space-y-3 rounded-xl border border-border p-5"
    >
      <span className="sr-only">{label}</span>
      <Skeleton
        aria-hidden="true"
        className="h-4 w-1/3 motion-reduce:animate-none"
      />
      <Skeleton
        aria-hidden="true"
        className="h-4 w-2/3 motion-reduce:animate-none"
      />
    </div>
  );
}

export function ErrorState({
  title,
  description,
  action,
}: Omit<StateProps, "icon"> & { action?: ReactNode }) {
  return (
    <div
      data-state-kind="error"
      className="space-y-4 rounded-xl border border-border bg-card p-5"
    >
      <div className="flex items-start gap-3">
        <CircleAlert
          className="mt-0.5 size-5 shrink-0 text-destructive"
          aria-hidden="true"
        />
        <div className="space-y-1">
          <h2 className="font-bold">{title}</h2>
          <p className="text-sm leading-relaxed text-muted-foreground">
            {description}
          </p>
        </div>
      </div>
      {action}
    </div>
  );
}

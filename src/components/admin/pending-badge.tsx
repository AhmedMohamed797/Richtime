export function PendingBadge({ children }: { children: string }) {
  return (
    <span className="inline-flex min-h-6 items-center rounded-full bg-warning/15 px-2.5 text-xs font-bold text-warning">
      {children}
    </span>
  );
}

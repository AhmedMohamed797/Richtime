export function PageHeading({
  title,
  description,
}: {
  title: string;
  description?: string;
}) {
  return (
    <header className="space-y-2">
      <h1 className="text-3xl font-extrabold leading-tight sm:text-4xl">
        {title}
      </h1>
      {description && <p className="text-muted-foreground">{description}</p>}
    </header>
  );
}

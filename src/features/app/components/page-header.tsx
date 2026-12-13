export function PageHeader({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="mb-6 flex items-start justify-between gap-4">
      <div className="flex min-w-0 flex-col gap-1">
        <h1 className="text-h1">{title}</h1>
        {description ? <p className="text-body">{description}</p> : null}
      </div>
      {action}
    </div>
  );
}

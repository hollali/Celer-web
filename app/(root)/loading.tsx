export default function RootLoading() {
  return (
    <div className="mx-auto max-w-4xl space-y-4 p-4 md:p-8" role="status" aria-label="Loading">
      <div className="h-8 w-48 animate-pulse rounded-full bg-general-300" />
      <div className="h-24 w-full animate-pulse rounded-2xl bg-general-300" />
      <div className="h-24 w-full animate-pulse rounded-2xl bg-general-300" />
    </div>
  );
}

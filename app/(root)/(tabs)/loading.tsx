export default function TabsLoading() {
  return (
    <div className="mx-auto max-w-4xl space-y-4 p-4 md:p-8" role="status" aria-label="Loading">
      <div className="h-8 w-40 animate-pulse rounded-full bg-general-300" />
      <div className="h-12 w-full animate-pulse rounded-full bg-general-300" />
      {[0, 1, 2].map((index) => (
        <div
          key={index}
          className="h-28 w-full animate-pulse rounded-2xl bg-general-300"
        />
      ))}
    </div>
  );
}

export function WorkspaceSkeleton() {
  return (
    <div className="min-h-screen bg-background p-4 lg:p-8">
      <div className="mx-auto max-w-7xl animate-pulse space-y-6">
        <div className="h-24 rounded-card border border-border bg-card" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div className="h-28 rounded-card border border-border bg-card" />
          <div className="h-28 rounded-card border border-border bg-card" />
          <div className="h-28 rounded-card border border-border bg-card" />
          <div className="h-28 rounded-card border border-border bg-card" />
        </div>
        <div className="h-72 rounded-card border border-border bg-card" />
      </div>
    </div>
  );
}

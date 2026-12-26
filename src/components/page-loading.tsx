/** Shown at once after a click, while the server prepares the page. */
export function PageLoading() {
  return (
    <div className="min-h-screen" aria-busy="true">
      <div className="h-14 border-b border-line bg-white" />
      <div className="h-36 animate-pulse bg-blue/70" />
      <div className="mx-auto max-w-7xl space-y-3 px-4 py-4">
        <div className="h-8 w-1/3 animate-pulse rounded-md bg-weekend" />
        <div className="h-64 animate-pulse rounded-lg bg-weekend" />
      </div>
    </div>
  );
}

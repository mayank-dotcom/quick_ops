export default function NotFound() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas p-6">
      <div className="rounded-card border border-line bg-surface px-6 py-5 text-center">
        <h1 className="text-[0.9375rem] font-semibold text-ink">Page not found</h1>
        <p className="mt-1 text-[0.78125rem] text-ink-2">The requested route does not exist.</p>
      </div>
    </div>
  );
}

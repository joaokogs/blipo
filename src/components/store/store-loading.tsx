export function StoreLoadingNotice({ label }: { label: string }) {
  return (
    <div className="flex max-w-2xl items-center gap-3 border border-line bg-surface-2 px-5 py-4">
      <span
        aria-hidden="true"
        className="size-2 animate-pulse rounded-full bg-ink-3"
      />
      <p role="status" className="text-[12px] text-ink-2">
        {label}
      </p>
    </div>
  );
}

export function StorePageLoading({ label }: { label: string }) {
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-8">
      <StoreLoadingNotice label={label} />
    </main>
  );
}

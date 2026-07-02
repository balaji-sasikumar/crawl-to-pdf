export function Loading({ message = "Working..." }: { message?: string }) {
  return (
    <div className="flex items-center gap-3 text-sm text-muted-foreground" role="status" aria-live="polite">
      <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
      <span>{message}</span>
    </div>
  );
}

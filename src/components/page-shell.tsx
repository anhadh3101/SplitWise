export function PageShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-full min-h-0 w-full flex-col bg-zinc-50">
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        <div className="flex min-h-0 w-full min-w-0 flex-1 flex-col gap-4 px-4 py-4">
          {children}
        </div>
      </div>
    </div>
  );
}

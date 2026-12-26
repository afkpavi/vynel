import Link from "next/link";
import { Film } from "lucide-react";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-background px-4 py-12">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 -top-40 mx-auto h-96 max-w-2xl rounded-full bg-primary/10 blur-3xl"
      />
      <div className="relative z-10 w-full max-w-md space-y-6">
        <div className="flex flex-col items-center gap-2 text-center">
          <Link
            href="/"
            className="inline-flex items-center gap-2.5 text-foreground transition-opacity hover:opacity-90"
          >
            <span className="flex size-10 items-center justify-center rounded-xl bg-primary/15 text-primary ring-1 ring-primary/30">
              <Film className="size-5" />
            </span>
            <span className="font-serif text-3xl tracking-tight">Vynel</span>
          </Link>
          <p className="text-sm text-muted-foreground">
            Your film diary and cinephile social feed.
          </p>
        </div>
        {children}
      </div>
    </div>
  );
}

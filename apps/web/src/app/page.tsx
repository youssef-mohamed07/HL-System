import Link from 'next/link';
import { Button } from '@hl/ui';

export default function HomePage() {
  return (
    <main className="relative mx-auto flex min-h-screen max-w-5xl flex-col justify-center px-6 py-16">
      <div className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute left-0 top-0 h-72 w-72 rounded-full bg-[#60A5FA]/25 blur-3xl" />
        <div className="absolute bottom-10 right-0 h-80 w-80 rounded-full bg-[#2563EB]/20 blur-3xl" />
      </div>
      <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-primary">
        Internal company system
      </p>
      <h1 className="mt-4 max-w-3xl text-5xl font-semibold tracking-tight text-foreground md:text-6xl">
        High Level
      </h1>
      <p className="mt-4 max-w-2xl text-lg text-muted-foreground md:text-xl">
        Run the company — clients, people, projects, and delivery — in one place.
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Button asChild size="lg">
          <Link href="/login">Sign in</Link>
        </Button>
        <Button variant="outline" asChild size="lg">
          <Link href="/app">Open High Level</Link>
        </Button>
      </div>
    </main>
  );
}

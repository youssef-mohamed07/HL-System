'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { motion } from 'framer-motion';
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Label,
} from '@hl/ui';
import { apiFetch } from '@/lib/api';
import { defaultHomePathForUser } from '@/lib/navigation';
import { useAuthStore } from '@/stores/auth-store';

const schema = z.object({
  email: z.string().email(),
  password: z.string().min(4),
});

type FormValues = z.infer<typeof schema>;

const DEMO = [
  { label: 'Owner', email: 'owner@highlevel.local', password: 'password' },
  { label: 'Staff', email: 'staff@highlevel.local', password: 'password' },
  { label: 'Client', email: 'client@highlevel.local', password: 'password' },
] as const;

export default function LoginPage() {
  const router = useRouter();
  const setSession = useAuthStore((s) => s.setSession);
  const [error, setError] = useState<string | null>(null);
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      email: 'owner@highlevel.local',
      password: 'password',
    },
  });

  const onSubmit = form.handleSubmit(async (values) => {
    setError(null);
    try {
      const data = await apiFetch<{
        tokens: { accessToken: string; refreshToken: string };
        user: {
          id: string;
          email: string;
          firstName: string;
          lastName: string;
          tenantId: string | null;
          tenantSlug: string | null;
          roleScope: string;
          audience?: 'INTERNAL' | 'CLIENT';
          roles: string[];
          permissions: string[];
        };
      }>('/auth/tenant/login', {
        method: 'POST',
        body: JSON.stringify(values),
      });
      const sessionUser = {
        ...data.user,
        roles: data.user.roles ?? [],
        audience: data.user.audience ?? 'INTERNAL',
      };
      setSession({
        accessToken: data.tokens.accessToken,
        refreshToken: data.tokens.refreshToken,
        user: sessionUser,
      });
      router.push(defaultHomePathForUser(sessionUser));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Login failed');
    }
  });

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden px-4 py-10">
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_#dbeafe_0%,_transparent_55%),radial-gradient(ellipse_at_bottom_right,_#bfdbfe_0%,_transparent_45%)]" />
        <div className="absolute -left-16 top-16 h-72 w-72 rounded-full bg-sky-300/25 blur-3xl" />
        <div className="absolute bottom-0 right-0 h-96 w-96 rounded-full bg-blue-500/15 blur-3xl" />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 18, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        className="relative w-full max-w-[420px]"
      >
        <Card className="border-border/60 shadow-xl shadow-sky-900/5">
          <CardHeader className="space-y-4 pb-2 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl gradient-brand text-sm font-bold tracking-tight text-white shadow-md">
              HL
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-primary">
                High Level
              </p>
              <CardTitle className="mt-2 text-3xl tracking-tight">Sign in</CardTitle>
              <CardDescription className="mt-1.5">
                Email and password — that&apos;s it.
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent className="pt-2">
            <form className="space-y-4" onSubmit={onSubmit}>
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  autoComplete="username"
                  placeholder="you@highlevel.local"
                  className="h-11"
                  {...form.register('email')}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="password">Password</Label>
                <Input
                  id="password"
                  type="password"
                  autoComplete="current-password"
                  placeholder="password"
                  className="h-11"
                  {...form.register('password')}
                />
              </div>
              {error ? <p className="text-sm text-destructive">{error}</p> : null}
              <Button
                className="h-11 w-full text-base"
                type="submit"
                disabled={form.formState.isSubmitting}
              >
                {form.formState.isSubmitting ? 'Signing in…' : 'Sign in'}
              </Button>
            </form>

            <div className="mt-5 space-y-2">
              <p className="text-center text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                Quick demo
              </p>
              <div className="grid gap-2">
                {DEMO.map((account) => (
                  <button
                    key={account.email}
                    type="button"
                    onClick={() => {
                      form.setValue('email', account.email);
                      form.setValue('password', account.password);
                      setError(null);
                    }}
                    className="flex items-center justify-between rounded-xl border bg-muted/25 px-3 py-2.5 text-left transition hover:border-primary/30 hover:bg-primary/5"
                  >
                    <span>
                      <span className="block text-sm font-medium text-foreground">
                        {account.label}
                      </span>
                      <span className="block text-[11px] text-muted-foreground">
                        {account.email}
                      </span>
                    </span>
                    <span className="rounded-md bg-background px-2 py-1 font-mono text-[11px] text-muted-foreground">
                      password
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>
      </motion.div>
    </main>
  );
}

import { z } from 'zod';

export const adminEnvSchema = z.object({
  NEXT_PUBLIC_ADMIN_API_URL: z.string().url().default('http://localhost:4000/api/v1'),
  NEXT_PUBLIC_ADMIN_APP_NAME: z.string().default('HighLevel Platform'),
});

export type AdminEnv = z.infer<typeof adminEnvSchema>;

export function loadAdminEnv(env: Record<string, string | undefined> = process.env): AdminEnv {
  const parsed = adminEnvSchema.safeParse(env);
  if (!parsed.success) {
    const details = parsed.error.flatten().fieldErrors;
    throw new Error(`Invalid Admin environment configuration: ${JSON.stringify(details)}`);
  }
  return parsed.data;
}

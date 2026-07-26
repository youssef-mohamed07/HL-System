import { z } from 'zod';

export const webEnvSchema = z.object({
  NEXT_PUBLIC_API_URL: z.string().url().default('http://localhost:4000/api/v1'),
  NEXT_PUBLIC_APP_NAME: z.string().default('HighLevel'),
});

export type WebEnv = z.infer<typeof webEnvSchema>;

export function loadWebEnv(env: Record<string, string | undefined> = process.env): WebEnv {
  const parsed = webEnvSchema.safeParse(env);
  if (!parsed.success) {
    const details = parsed.error.flatten().fieldErrors;
    throw new Error(`Invalid Web environment configuration: ${JSON.stringify(details)}`);
  }
  return parsed.data;
}

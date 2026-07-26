'use client';

import { Avatar, AvatarFallback, cn } from '@hl/ui';

export function AvatarGroup({
  people,
  max = 4,
}: {
  people: Array<{ name: string; initials?: string }>;
  max?: number;
}) {
  const shown = people.slice(0, max);
  const rest = people.length - shown.length;

  return (
    <div className="flex -space-x-2">
      {shown.map((p) => (
        <Avatar key={p.name} className="h-8 w-8 border-2 border-background">
          <AvatarFallback className="bg-primary/10 text-[10px] font-semibold text-primary">
            {p.initials ?? p.name.slice(0, 2).toUpperCase()}
          </AvatarFallback>
        </Avatar>
      ))}
      {rest > 0 ? (
        <div
          className={cn(
            'flex h-8 w-8 items-center justify-center rounded-full border-2 border-background bg-muted text-[10px] font-semibold text-muted-foreground',
          )}
        >
          +{rest}
        </div>
      ) : null}
    </div>
  );
}

'use client';

import { ChevronsUpDown, Building2, Check } from 'lucide-react';
import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@hl/ui';
import { useAuthStore } from '@/stores/auth-store';

export function WorkspaceSwitcher() {
  const user = useAuthStore((s) => s.user);
  const slug = user?.tenantSlug ?? 'workspace';

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className="hidden h-9 max-w-[200px] gap-2 rounded-2xl md:inline-flex"
        >
          <span className="flex h-5 w-5 items-center justify-center rounded-md gradient-brand text-[10px] font-bold text-white">
            {slug.slice(0, 1).toUpperCase()}
          </span>
          <span className="truncate text-sm font-medium">{slug}</span>
          <ChevronsUpDown className="h-3.5 w-3.5 text-muted-foreground" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-64">
        <DropdownMenuLabel>Workspaces</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem className="gap-2">
          <Building2 className="h-4 w-4 text-primary" />
          <div className="min-w-0 flex-1">
            <p className="truncate font-medium">{slug}</p>
            <p className="truncate text-xs text-muted-foreground">Current agency</p>
          </div>
          <Check className="h-4 w-4 text-primary" />
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem disabled className="text-xs text-muted-foreground">
          Multi-workspace switching comes with org plans
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

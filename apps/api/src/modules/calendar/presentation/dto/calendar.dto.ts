import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsDateString,
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';

export const CALENDAR_VIEWS = ['personal', 'team', 'project', 'milestones'] as const;
export type CalendarView = (typeof CALENDAR_VIEWS)[number];

export const CALENDAR_EVENT_TYPES = [
  'TASK_DUE',
  'MEETING',
  'CONTENT',
  'LEAVE',
  'MILESTONE',
  'DELIVERABLE',
  'DEADLINE',
  'CUSTOM',
] as const;

export class CalendarListQueryDto {
  @ApiPropertyOptional({ enum: CALENDAR_VIEWS })
  @IsOptional()
  @IsEnum(CALENDAR_VIEWS)
  view?: CalendarView;

  /** @deprecated Prefer `view`. Kept for backward compatibility. */
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  scope?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  from?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  to?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  clientId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  projectId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  teamId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  userId?: string;

  /** Comma-separated event types filter */
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  types?: string;
}

export class CreateLeaveDto {
  @IsDateString()
  startsAt!: string;

  @IsDateString()
  endsAt!: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  reason?: string;
}

export class ReviewLeaveDto {
  @IsEnum(['APPROVED', 'REJECTED'] as const)
  status!: 'APPROVED' | 'REJECTED';
}

export class CreateCalendarEventDto {
  @IsString()
  @MaxLength(200)
  title!: string;

  @IsDateString()
  startsAt!: string;

  @IsOptional()
  @IsDateString()
  endsAt?: string;

  @IsOptional()
  @IsUUID()
  clientId?: string;

  @IsOptional()
  @IsUUID()
  projectId?: string;

  @IsOptional()
  @IsUUID()
  teamId?: string;

  @IsOptional()
  @IsBoolean()
  allDay?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  description?: string;

  @IsOptional()
  @IsEnum(['CUSTOM', 'MILESTONE', 'DEADLINE'] as const)
  type?: 'CUSTOM' | 'MILESTONE' | 'DEADLINE';
}

export class UpdateCalendarEventDto {
  @IsOptional()
  @IsString()
  @MaxLength(200)
  title?: string;

  @IsOptional()
  @IsDateString()
  startsAt?: string;

  @IsOptional()
  @IsDateString()
  endsAt?: string | null;

  @IsOptional()
  @IsUUID()
  clientId?: string | null;

  @IsOptional()
  @IsUUID()
  projectId?: string | null;

  @IsOptional()
  @IsUUID()
  teamId?: string | null;

  @IsOptional()
  @IsBoolean()
  allDay?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  description?: string | null;

  @IsOptional()
  @IsEnum(['CUSTOM', 'MILESTONE', 'DEADLINE'] as const)
  type?: 'CUSTOM' | 'MILESTONE' | 'DEADLINE';
}

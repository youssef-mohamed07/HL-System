import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsDateString, IsInt, IsOptional, IsString, IsUUID, Max, Min } from 'class-validator';
import { Permissions, type AuthenticatedUser } from '@hl/auth';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { RequireAnyPermission } from '../../../common/decorators/permissions.decorator';
import { PermissionsGuard } from '../../auth/presentation/guards/permissions.guard';
import { ActivityService } from '../application/activity.service';

class TimelineQueryDto {
  @IsOptional()
  @IsUUID()
  clientId?: string;

  /** Comma-separated: crm,approval,ticket,audit */
  @IsOptional()
  @IsString()
  sources?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @IsOptional()
  @IsDateString()
  from?: string;

  @IsOptional()
  @IsDateString()
  to?: string;

  /** Include noisy auth/session audit events */
  @IsOptional()
  @IsString()
  includeNoise?: string;
}

@ApiTags('activity')
@ApiBearerAuth()
@UseGuards(PermissionsGuard)
@Controller('activity')
export class ActivityController {
  constructor(private readonly service: ActivityService) {}

  @Get('meta')
  @RequireAnyPermission(Permissions.PROJECT_READ, Permissions.CRM_READ, Permissions.FILE_READ)
  meta(@CurrentUser() user: AuthenticatedUser) {
    return this.service.meta(user);
  }

  @Get('summary')
  @RequireAnyPermission(Permissions.PROJECT_READ, Permissions.CRM_READ, Permissions.FILE_READ)
  summary(
    @CurrentUser() user: AuthenticatedUser,
    @Query('clientId') clientId?: string,
    @Query('sources') sources?: string,
    @Query('includeNoise') includeNoise?: string,
  ) {
    return this.service.summary(user, { clientId, sources, includeNoise });
  }

  @Get('timeline')
  @RequireAnyPermission(Permissions.PROJECT_READ, Permissions.CRM_READ, Permissions.FILE_READ)
  timeline(@CurrentUser() user: AuthenticatedUser, @Query() query: TimelineQueryDto) {
    return this.service.timeline(user, query);
  }
}

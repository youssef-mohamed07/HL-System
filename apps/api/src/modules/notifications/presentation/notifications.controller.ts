import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Permissions, type AuthenticatedUser } from '@hl/auth';
import { IsBoolean, IsEnum, IsObject, IsOptional } from 'class-validator';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../../common/decorators/permissions.decorator';
import { PermissionsGuard } from '../../auth/presentation/guards/permissions.guard';
import { NotificationsService } from '../application/notifications.service';

class PreferenceDto {
  @IsEnum(['IN_APP', 'EMAIL', 'SLACK', 'WHATSAPP'] as const)
  channel!: 'IN_APP' | 'EMAIL' | 'SLACK' | 'WHATSAPP';

  @IsEnum(['REALTIME', 'DAILY', 'WEEKLY'] as const)
  cadence!: 'REALTIME' | 'DAILY' | 'WEEKLY';

  @IsBoolean()
  enabled!: boolean;

  @IsOptional()
  @IsObject()
  topics?: Record<string, boolean>;
}

@ApiTags('notifications')
@ApiBearerAuth()
@UseGuards(PermissionsGuard)
@Controller('notifications')
export class NotificationsController {
  constructor(private readonly service: NotificationsService) {}

  @Get('meta')
  @RequirePermissions(Permissions.NOTIFICATION_READ)
  meta() {
    return this.service.meta();
  }

  @Get('unread-count')
  @RequirePermissions(Permissions.NOTIFICATION_READ)
  unreadCount(@CurrentUser() user: AuthenticatedUser) {
    return this.service.unreadCount(user);
  }

  @Get()
  @RequirePermissions(Permissions.NOTIFICATION_READ)
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query('unreadOnly') unreadOnly?: string,
    @Query('type') type?: string,
    @Query('channel') channel?: string,
  ) {
    return this.service.list(user, {
      unreadOnly: unreadOnly === 'true' || unreadOnly === '1',
      type,
      channel,
    });
  }

  @Get('preferences')
  @RequirePermissions(Permissions.NOTIFICATION_READ)
  preferences(@CurrentUser() user: AuthenticatedUser) {
    return this.service.getPreferences(user);
  }

  @Patch('preferences')
  @RequirePermissions(Permissions.NOTIFICATION_WRITE)
  upsertPreference(@CurrentUser() user: AuthenticatedUser, @Body() dto: PreferenceDto) {
    return this.service.upsertPreference(user, dto);
  }

  @Get('digests')
  @RequirePermissions(Permissions.NOTIFICATION_READ)
  digests(@CurrentUser() user: AuthenticatedUser) {
    return this.service.listDigests(user);
  }

  @Post('digests/run')
  @RequirePermissions(Permissions.NOTIFICATION_WRITE)
  runDigest(@CurrentUser() user: AuthenticatedUser, @Body() body: { cadence: 'DAILY' | 'WEEKLY' }) {
    return this.service.runDigest(user, body.cadence);
  }

  @Post('demo/seed')
  @RequirePermissions(Permissions.NOTIFICATION_WRITE)
  seedDemo(@CurrentUser() user: AuthenticatedUser) {
    return this.service.seedDemo(user);
  }

  @Post('read-all')
  @RequirePermissions(Permissions.NOTIFICATION_READ)
  markAll(@CurrentUser() user: AuthenticatedUser) {
    return this.service.markAllRead(user);
  }

  @Post(':id/read')
  @RequirePermissions(Permissions.NOTIFICATION_READ)
  markOne(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.markRead(user, id);
  }
}

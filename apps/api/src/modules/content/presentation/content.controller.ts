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
import { IsDateString, IsOptional, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../../common/decorators/permissions.decorator';
import { PermissionsGuard } from '../../auth/presentation/guards/permissions.guard';
import { ContentService } from '../application/content.service';

class StudioPostDto {
  @IsOptional()
  @IsUUID()
  id?: string;

  @IsUUID()
  projectId!: string;

  @IsString()
  @MinLength(2)
  @MaxLength(200)
  title!: string;

  @IsOptional()
  @IsString()
  platform?: string;

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  caption?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  hashtags?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  campaign?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  mediaUrl?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  canvaUrl?: string;

  @IsOptional()
  @IsString()
  status?: string;

  @IsOptional()
  @IsDateString()
  scheduledAt?: string | null;

  @IsOptional()
  @IsUUID()
  assigneeId?: string;
}

@ApiTags('content')
@ApiBearerAuth()
@UseGuards(PermissionsGuard)
@Controller('content')
export class ContentController {
  constructor(private readonly service: ContentService) {}

  @Get('studio/meta')
  @RequirePermissions(Permissions.CONTENT_READ)
  studioMeta(@CurrentUser() user: AuthenticatedUser) {
    return this.service.meta(user);
  }

  @Post('studio/accounts/:provider/connect')
  @RequirePermissions(Permissions.CONTENT_WRITE)
  connectSocial(@CurrentUser() user: AuthenticatedUser, @Param('provider') provider: string) {
    return this.service.connectSocialAccount(user, provider);
  }

  @Post('studio/accounts/:provider/disconnect')
  @RequirePermissions(Permissions.CONTENT_WRITE)
  disconnectSocial(@CurrentUser() user: AuthenticatedUser, @Param('provider') provider: string) {
    return this.service.disconnectSocialAccount(user, provider);
  }

  @Get('calendar')
  @RequirePermissions(Permissions.CONTENT_READ)
  calendar(
    @CurrentUser() user: AuthenticatedUser,
    @Query('clientId') clientId?: string,
    @Query('platform') platform?: string,
    @Query('campaign') campaign?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    return this.service.calendar(user, { clientId, platform, campaign, from, to });
  }

  @Get('pipeline')
  @RequirePermissions(Permissions.CONTENT_READ)
  pipeline(
    @CurrentUser() user: AuthenticatedUser,
    @Query('clientId') clientId?: string,
    @Query('platform') platform?: string,
    @Query('campaign') campaign?: string,
  ) {
    return this.service.pipeline(user, { clientId, platform, campaign });
  }

  @Post('studio/posts')
  @RequirePermissions(Permissions.CONTENT_WRITE)
  upsert(@CurrentUser() user: AuthenticatedUser, @Body() body: StudioPostDto) {
    return this.service.upsertStudioPost(user, body);
  }

  @Patch(':id/status')
  @RequirePermissions(Permissions.CONTENT_WRITE)
  moveStatus(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: { status: string },
  ) {
    return this.service.moveStatus(user, id, body.status);
  }

  @Patch(':id/schedule')
  @RequirePermissions(Permissions.CONTENT_WRITE)
  schedule(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: { scheduledAt: string },
  ) {
    return this.service.reschedule(user, id, body.scheduledAt);
  }

  @Get('export')
  @RequirePermissions(Permissions.CONTENT_EXPORT)
  export(
    @CurrentUser() user: AuthenticatedUser,
    @Query('clientId') clientId?: string,
    @Query('format') format?: string,
  ) {
    return this.service.exportRows(user, { clientId, format });
  }
}

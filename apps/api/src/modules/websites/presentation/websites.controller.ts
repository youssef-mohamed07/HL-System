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
import {
  IsArray,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../../common/decorators/permissions.decorator';
import { PermissionsGuard } from '../../auth/presentation/guards/permissions.guard';
import { WebsitesService } from '../application/websites.service';

class UpsertWorkspaceDto {
  @IsOptional()
  @IsUUID()
  clientId?: string;

  @IsOptional()
  @IsUUID()
  projectId?: string;

  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(160)
  name?: string;

  @IsOptional()
  @IsString()
  status?: string;

  @IsOptional()
  @IsArray()
  pages?: unknown[];

  @IsOptional()
  @IsArray()
  sitemap?: unknown[];

  @IsOptional()
  @IsArray()
  wireframes?: unknown[];

  @IsOptional()
  @IsObject()
  ui?: Record<string, unknown>;

  @IsOptional()
  @IsObject()
  development?: Record<string, unknown>;

  @IsOptional()
  @IsObject()
  qa?: Record<string, unknown>;

  @IsOptional()
  @IsObject()
  deployment?: Record<string, unknown>;

  @IsOptional()
  @IsObject()
  hosting?: Record<string, unknown>;

  @IsOptional()
  @IsObject()
  domain?: Record<string, unknown>;

  @IsOptional()
  @IsObject()
  cms?: Record<string, unknown>;

  @IsOptional()
  @IsObject()
  seo?: Record<string, unknown>;

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  notes?: string;
}

@ApiTags('websites')
@ApiBearerAuth()
@UseGuards(PermissionsGuard)
@Controller('websites')
export class WebsitesController {
  constructor(private readonly service: WebsitesService) {}

  @Get('meta')
  @RequirePermissions(Permissions.PROJECT_READ)
  meta() {
    return this.service.meta();
  }

  @Get('summary')
  @RequirePermissions(Permissions.PROJECT_READ)
  summary(@CurrentUser() user: AuthenticatedUser, @Query('clientId') clientId?: string) {
    return this.service.summary(user, clientId);
  }

  @Get('workspaces')
  @RequirePermissions(Permissions.PROJECT_READ)
  list(@CurrentUser() user: AuthenticatedUser, @Query('clientId') clientId?: string) {
    return this.service.list(user, clientId);
  }

  @Get('workspaces/:id')
  @RequirePermissions(Permissions.PROJECT_READ)
  get(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.get(user, id);
  }

  @Post('workspaces')
  @RequirePermissions(Permissions.PROJECT_WRITE)
  upsert(@CurrentUser() user: AuthenticatedUser, @Body() dto: UpsertWorkspaceDto) {
    return this.service.upsert(user, dto);
  }

  @Patch('workspaces/:id')
  @RequirePermissions(Permissions.PROJECT_WRITE)
  patch(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpsertWorkspaceDto,
  ) {
    return this.service.patch(user, id, dto);
  }

  @Get('bugs')
  @RequirePermissions(Permissions.PROJECT_READ)
  bugs(@CurrentUser() user: AuthenticatedUser, @Query('clientId') clientId?: string) {
    return this.service.bugs(user, clientId);
  }
}

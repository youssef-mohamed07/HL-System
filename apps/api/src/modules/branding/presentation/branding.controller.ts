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
  IsBoolean,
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
import { BrandingService } from '../application/branding.service';

class UpsertKitDto {
  @IsOptional()
  @IsUUID()
  clientId?: string;

  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name?: string;

  @IsOptional()
  @IsArray()
  colors?: unknown[];

  @IsOptional()
  @IsArray()
  typography?: unknown[];

  @IsOptional()
  @IsObject()
  guidelines?: Record<string, unknown>;

  @IsOptional()
  @IsArray()
  checklist?: unknown[];

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  notes?: string;

  @IsOptional()
  @IsString()
  status?: string;
}

class ChecklistToggleDto {
  @IsString()
  @MinLength(1)
  itemId!: string;

  @IsOptional()
  @IsBoolean()
  done?: boolean;
}

@ApiTags('branding')
@ApiBearerAuth()
@UseGuards(PermissionsGuard)
@Controller('branding')
export class BrandingController {
  constructor(private readonly service: BrandingService) {}

  @Get('meta')
  @RequirePermissions(Permissions.FILE_READ)
  meta() {
    return this.service.meta();
  }

  @Get('summary')
  @RequirePermissions(Permissions.FILE_READ)
  summary(@CurrentUser() user: AuthenticatedUser, @Query('clientId') clientId?: string) {
    return this.service.summary(user, clientId);
  }

  @Get('kits')
  @RequirePermissions(Permissions.FILE_READ)
  listKits(@CurrentUser() user: AuthenticatedUser, @Query('clientId') clientId?: string) {
    return this.service.listKits(user, clientId);
  }

  @Get('kits/:id')
  @RequirePermissions(Permissions.FILE_READ)
  getKit(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.getKit(user, id);
  }

  @Post('kits')
  @RequirePermissions(Permissions.FILE_WRITE)
  upsertKit(@CurrentUser() user: AuthenticatedUser, @Body() dto: UpsertKitDto) {
    return this.service.upsertKit(user, dto);
  }

  @Patch('kits/:id')
  @RequirePermissions(Permissions.FILE_WRITE)
  patchKit(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpsertKitDto,
  ) {
    return this.service.patchKit(user, id, dto);
  }

  @Post('kits/:id/checklist')
  @RequirePermissions(Permissions.FILE_WRITE)
  toggleChecklist(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ChecklistToggleDto,
  ) {
    return this.service.toggleChecklist(user, id, dto.itemId, dto.done);
  }

  @Post('kits/:id/submit-review')
  @RequirePermissions(Permissions.FILE_WRITE)
  submitReview(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.submitReview(user, id);
  }

  @Get('assets')
  @RequirePermissions(Permissions.FILE_READ)
  assets(
    @CurrentUser() user: AuthenticatedUser,
    @Query('clientId') clientId?: string,
    @Query('folderKey') folderKey?: string,
  ) {
    return this.service.assets(user, clientId, folderKey);
  }

  @Get('approvals')
  @RequirePermissions(Permissions.FILE_READ)
  approvals(@CurrentUser() user: AuthenticatedUser, @Query('clientId') clientId?: string) {
    return this.service.approvals(user, clientId);
  }

  @Get('annotations')
  @RequirePermissions(Permissions.FILE_READ)
  annotations(@CurrentUser() user: AuthenticatedUser, @Query('clientId') clientId?: string) {
    return this.service.annotations(user, clientId);
  }
}

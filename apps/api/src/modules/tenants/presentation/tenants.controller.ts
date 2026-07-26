import { Body, Controller, Get, Patch, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Permissions, type AuthenticatedUser } from '@hl/auth';
import type { Prisma } from '@hl/database';
import { IsObject } from 'class-validator';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../../common/decorators/permissions.decorator';
import { PermissionsGuard } from '../../auth/presentation/guards/permissions.guard';
import { TenantsService } from '../application/tenants.service';

class UpdateBrandingDto {
  @IsObject()
  branding!: Prisma.InputJsonObject;
}

@ApiTags('tenants')
@ApiBearerAuth()
@UseGuards(PermissionsGuard)
@Controller('tenants')
export class TenantsController {
  constructor(private readonly tenants: TenantsService) {}

  @Get('current')
  @RequirePermissions(Permissions.TENANT_SETTINGS_READ)
  current(@CurrentUser() user: AuthenticatedUser) {
    return this.tenants.getCurrent(user);
  }

  @Patch('current/branding')
  @RequirePermissions(Permissions.TENANT_BRANDING_WRITE)
  updateBranding(@CurrentUser() user: AuthenticatedUser, @Body() dto: UpdateBrandingDto) {
    return this.tenants.updateBranding(user, dto.branding);
  }
}

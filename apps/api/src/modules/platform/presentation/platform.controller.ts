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
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../../common/decorators/permissions.decorator';
import { PermissionsGuard } from '../../auth/presentation/guards/permissions.guard';
import { PlatformService } from '../application/platform.service';
import {
  CreatePlanDto,
  CreateTenantDto,
  UpdatePlanDto,
  UpdateSubscriptionDto,
  UpdateTenantDto,
  UpdateTenantStatusDto,
  UpdateUserStatusDto,
} from './dto/platform.dto';

@ApiTags('platform')
@ApiBearerAuth()
@UseGuards(PermissionsGuard)
@Controller('platform')
export class PlatformController {
  constructor(private readonly platform: PlatformService) {}

  @Get('overview')
  @RequirePermissions(Permissions.PLATFORM_ANALYTICS_READ)
  overview(@CurrentUser() user: AuthenticatedUser) {
    return this.platform.getOverview(user);
  }

  @Get('tenants')
  @RequirePermissions(Permissions.PLATFORM_TENANT_READ)
  listTenants(
    @CurrentUser() user: AuthenticatedUser,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('search') search?: string,
  ) {
    return this.platform.listTenants(user, Number(page) || 1, Number(limit) || 20, search);
  }

  @Get('tenants/:id')
  @RequirePermissions(Permissions.PLATFORM_TENANT_READ)
  getTenant(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.platform.getTenant(user, id);
  }

  @Post('tenants')
  @RequirePermissions(Permissions.PLATFORM_TENANT_WRITE)
  createTenant(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateTenantDto) {
    return this.platform.createTenant(user, dto);
  }

  @Patch('tenants/:id')
  @RequirePermissions(Permissions.PLATFORM_TENANT_WRITE)
  updateTenant(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateTenantDto,
  ) {
    return this.platform.updateTenant(user, id, dto);
  }

  @Patch('tenants/:id/status')
  @RequirePermissions(Permissions.PLATFORM_TENANT_WRITE)
  updateStatus(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateTenantStatusDto,
  ) {
    return this.platform.setTenantStatus(user, id, dto.status);
  }

  @Get('plans')
  @RequirePermissions(Permissions.PLATFORM_PLAN_READ)
  listPlans(@CurrentUser() user: AuthenticatedUser) {
    return this.platform.listPlans(user);
  }

  @Post('plans')
  @RequirePermissions(Permissions.PLATFORM_PLAN_WRITE)
  createPlan(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreatePlanDto) {
    return this.platform.createPlan(user, dto);
  }

  @Patch('plans/:id')
  @RequirePermissions(Permissions.PLATFORM_PLAN_WRITE)
  updatePlan(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdatePlanDto,
  ) {
    return this.platform.updatePlan(user, id, dto);
  }

  @Get('subscriptions')
  @RequirePermissions(Permissions.PLATFORM_TENANT_READ)
  listSubscriptions(
    @CurrentUser() user: AuthenticatedUser,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.platform.listSubscriptions(user, Number(page) || 1, Number(limit) || 50);
  }

  @Patch('subscriptions/:id')
  @RequirePermissions(Permissions.PLATFORM_TENANT_WRITE)
  updateSubscription(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateSubscriptionDto,
  ) {
    return this.platform.updateSubscription(user, id, dto);
  }

  @Get('users/platform')
  @RequirePermissions(Permissions.PLATFORM_TENANT_READ)
  listPlatformUsers(@CurrentUser() user: AuthenticatedUser) {
    return this.platform.listPlatformUsers(user);
  }

  @Patch('users/platform/:id/status')
  @RequirePermissions(Permissions.PLATFORM_TENANT_WRITE)
  setPlatformUserStatus(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateUserStatusDto,
  ) {
    return this.platform.setPlatformUserActive(user, id, dto.isActive);
  }

  @Get('users')
  @RequirePermissions(Permissions.PLATFORM_TENANT_READ)
  listTenantUsers(
    @CurrentUser() user: AuthenticatedUser,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('tenantId') tenantId?: string,
  ) {
    return this.platform.listTenantUsers(user, Number(page) || 1, Number(limit) || 50, tenantId);
  }

  @Patch('users/:id/status')
  @RequirePermissions(Permissions.PLATFORM_TENANT_WRITE)
  setTenantUserStatus(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateUserStatusDto,
  ) {
    return this.platform.setTenantUserActive(user, id, dto.isActive);
  }

  @Get('audit')
  @RequirePermissions(Permissions.PLATFORM_AUDIT_READ)
  listAudit(
    @CurrentUser() user: AuthenticatedUser,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('tenantId') tenantId?: string,
    @Query('action') action?: string,
  ) {
    return this.platform.listAudit(user, Number(page) || 1, Number(limit) || 50, {
      tenantId,
      action,
    });
  }
}

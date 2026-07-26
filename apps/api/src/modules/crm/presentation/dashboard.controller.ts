import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Permissions, type AuthenticatedUser } from '@hl/auth';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../../common/decorators/permissions.decorator';
import { PermissionsGuard } from '../../auth/presentation/guards/permissions.guard';
import { CrmService } from '../application/crm.service';

@ApiTags('crm-dashboard')
@ApiBearerAuth()
@UseGuards(PermissionsGuard)
@Controller('crm/dashboard')
export class CrmDashboardController {
  constructor(private readonly service: CrmService) {}

  @Get()
  @RequirePermissions(Permissions.CRM_READ)
  get(@CurrentUser() user: AuthenticatedUser) {
    return this.service.dashboard(user);
  }
}

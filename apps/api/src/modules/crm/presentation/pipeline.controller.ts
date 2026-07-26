import { Controller, Get, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Permissions, type AuthenticatedUser } from '@hl/auth';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../../common/decorators/permissions.decorator';
import { PermissionsGuard } from '../../auth/presentation/guards/permissions.guard';
import { CrmService } from '../application/crm.service';

@ApiTags('crm-pipeline')
@ApiBearerAuth()
@UseGuards(PermissionsGuard)
@Controller('crm/pipeline')
export class CrmPipelineController {
  constructor(private readonly service: CrmService) {}

  @Get('stages')
  @RequirePermissions(Permissions.CRM_READ)
  stages(@CurrentUser() user: AuthenticatedUser) {
    return this.service.listStages(user);
  }

  @Post('stages/ensure-defaults')
  @RequirePermissions(Permissions.CRM_WRITE)
  ensure(@CurrentUser() user: AuthenticatedUser) {
    return this.service.ensureStages(user);
  }
}

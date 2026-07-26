import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Permissions, type AuthenticatedUser } from '@hl/auth';
import { IsOptional, IsUUID } from 'class-validator';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../../common/decorators/permissions.decorator';
import { PermissionsGuard } from '../../auth/presentation/guards/permissions.guard';
import { PortalService } from '../application/portal.service';

class PortalSummaryQuery {
  @IsOptional()
  @IsUUID()
  clientId?: string;
}

@ApiTags('portal')
@ApiBearerAuth()
@UseGuards(PermissionsGuard)
@Controller('portal')
export class PortalController {
  constructor(private readonly service: PortalService) {}

  @Get('summary')
  @RequirePermissions(Permissions.DELIVERABLE_READ)
  summary(@CurrentUser() user: AuthenticatedUser, @Query() query: PortalSummaryQuery) {
    return this.service.summary(user, query.clientId);
  }
}

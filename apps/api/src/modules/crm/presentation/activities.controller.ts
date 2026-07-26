import { Body, Controller, Get, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Permissions, type AuthenticatedUser } from '@hl/auth';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../../common/decorators/permissions.decorator';
import { PermissionsGuard } from '../../auth/presentation/guards/permissions.guard';
import { CrmService } from '../application/crm.service';
import { ActivityListQueryDto, CreateActivityDto, CursorQueryDto } from './dto/crm.dto';

@ApiTags('crm-activities')
@ApiBearerAuth()
@UseGuards(PermissionsGuard)
@Controller('crm/activities')
export class CrmActivitiesController {
  constructor(private readonly service: CrmService) {}

  @Get()
  @RequirePermissions(Permissions.CRM_READ)
  list(@CurrentUser() user: AuthenticatedUser, @Query() query: ActivityListQueryDto) {
    return this.service.listActivities(user, query);
  }

  @Get('cursor')
  @RequirePermissions(Permissions.CRM_READ)
  listCursor(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: CursorQueryDto & { clientId?: string },
  ) {
    return this.service.listActivitiesCursor(user, query);
  }

  @Post()
  @RequirePermissions(Permissions.CRM_WRITE)
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateActivityDto) {
    return this.service.createActivity(user, dto);
  }
}

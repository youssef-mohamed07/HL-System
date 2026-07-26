import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Permissions, type AuthenticatedUser } from '@hl/auth';
import { IsObject, IsOptional, IsString } from 'class-validator';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../../common/decorators/permissions.decorator';
import { PermissionsGuard } from '../../auth/presentation/guards/permissions.guard';
import { IntegrationsService } from '../application/integrations.service';

@ApiTags('integrations')
@ApiBearerAuth()
@UseGuards(PermissionsGuard)
@Controller('integrations')
export class IntegrationsController {
  constructor(private readonly service: IntegrationsService) {}

  @Get()
  @RequirePermissions(Permissions.INTEGRATION_READ)
  list(@CurrentUser() user: AuthenticatedUser) {
    return this.service.list(user);
  }

  @Post(':provider/connect')
  @RequirePermissions(Permissions.INTEGRATION_WRITE)
  connect(
    @CurrentUser() user: AuthenticatedUser,
    @Param('provider') provider: string,
    @Body() body: { credentials?: object },
  ) {
    return this.service.connect(user, provider.toUpperCase(), body.credentials ?? {});
  }

  @Post(':provider/disconnect')
  @RequirePermissions(Permissions.INTEGRATION_WRITE)
  disconnect(@CurrentUser() user: AuthenticatedUser, @Param('provider') provider: string) {
    return this.service.disconnect(user, provider.toUpperCase());
  }

  @Post(':provider/sync')
  @RequirePermissions(Permissions.INTEGRATION_WRITE)
  sync(@CurrentUser() user: AuthenticatedUser, @Param('provider') provider: string) {
    return this.service.sync(user, provider.toUpperCase());
  }
}

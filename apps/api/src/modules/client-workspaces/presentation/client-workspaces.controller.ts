import {
  Body,
  Controller,
  Delete,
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
import { ClientWorkspacesService } from '../application/client-workspaces.service';
import {
  BulkClientWorkspaceIdsDto,
  ClientWorkspaceListQueryDto,
  CreateClientWorkspaceDto,
  UpdateClientWorkspaceDto,
} from './dto/client-workspaces.dto';

@ApiTags('client-workspaces')
@ApiBearerAuth()
@UseGuards(PermissionsGuard)
@Controller('client-workspaces')
export class ClientWorkspacesController {
  constructor(private readonly service: ClientWorkspacesService) {}

  @Get()
  @RequirePermissions(Permissions.CLIENT_WORKSPACE_READ)
  list(@CurrentUser() user: AuthenticatedUser, @Query() query: ClientWorkspaceListQueryDto) {
    return this.service.list(user, query);
  }

  @Get(':id')
  @RequirePermissions(Permissions.CLIENT_WORKSPACE_READ)
  get(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.get(user, id);
  }

  @Post()
  @RequirePermissions(Permissions.CLIENT_WORKSPACE_WRITE)
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateClientWorkspaceDto) {
    return this.service.create(user, dto);
  }

  @Patch(':id')
  @RequirePermissions(Permissions.CLIENT_WORKSPACE_WRITE)
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateClientWorkspaceDto,
  ) {
    return this.service.update(user, id, dto);
  }

  @Delete('bulk')
  @RequirePermissions(Permissions.CLIENT_WORKSPACE_WRITE)
  bulkDelete(@CurrentUser() user: AuthenticatedUser, @Body() dto: BulkClientWorkspaceIdsDto) {
    return this.service.bulkDelete(user, dto.ids);
  }

  @Delete(':id')
  @RequirePermissions(Permissions.CLIENT_WORKSPACE_WRITE)
  remove(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.bulkDelete(user, [id]);
  }
}

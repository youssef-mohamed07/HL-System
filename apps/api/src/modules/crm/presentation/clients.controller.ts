import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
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
import { BulkIdsDto, ListQueryDto } from '../../../common/dto/list-query.dto';
import { CrmService } from '../application/crm.service';
import {
  ClientListQueryDto,
  CreateClientDto,
  CursorQueryDto,
  RestoreIdsDto,
  UpdateClientDto,
} from './dto/crm.dto';

@ApiTags('crm-clients')
@ApiBearerAuth()
@UseGuards(PermissionsGuard)
@Controller('crm/clients')
export class CrmClientsController {
  constructor(private readonly service: CrmService) {}

  @Get()
  @RequirePermissions(Permissions.CRM_READ)
  list(@CurrentUser() user: AuthenticatedUser, @Query() query: ClientListQueryDto) {
    return this.service.listClients(user, query);
  }

  @Get('cursor')
  @RequirePermissions(Permissions.CRM_READ)
  listCursor(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: CursorQueryDto & { search?: string },
  ) {
    return this.service.listClientsCursor(user, query);
  }

  @Get('export')
  @RequirePermissions(Permissions.CRM_READ)
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @Header('Content-Disposition', 'attachment; filename="clients.csv"')
  exportCsv(@CurrentUser() user: AuthenticatedUser) {
    return this.service.exportClientsCsv(user);
  }

  @Get('trash')
  @RequirePermissions(Permissions.CRM_READ)
  trash(@CurrentUser() user: AuthenticatedUser, @Query() query: ListQueryDto) {
    return this.service.listTrashClients(user, query);
  }

  @Get(':id')
  @RequirePermissions(Permissions.CRM_READ)
  get(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.getClient(user, id);
  }

  @Post()
  @RequirePermissions(Permissions.CRM_WRITE)
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateClientDto) {
    return this.service.createClient(user, dto);
  }

  @Patch(':id')
  @RequirePermissions(Permissions.CRM_WRITE)
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateClientDto,
  ) {
    return this.service.updateClient(user, id, dto);
  }

  @Post('restore')
  @RequirePermissions(Permissions.CRM_WRITE)
  restore(@CurrentUser() user: AuthenticatedUser, @Body() dto: RestoreIdsDto) {
    return this.service.restoreClients(user, dto.ids);
  }

  @Delete('bulk')
  @RequirePermissions(Permissions.CRM_WRITE)
  bulkDelete(@CurrentUser() user: AuthenticatedUser, @Body() dto: BulkIdsDto) {
    return this.service.bulkDeleteClients(user, dto.ids);
  }

  @Delete(':id')
  @RequirePermissions(Permissions.CRM_WRITE)
  remove(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.bulkDeleteClients(user, [id]);
  }
}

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
import { BulkIdsDto, ListQueryDto } from '../../../common/dto/list-query.dto';
import { CrmService } from '../application/crm.service';
import { CreateCompanyDto, RestoreIdsDto, UpdateCompanyDto } from './dto/crm.dto';

@ApiTags('crm-companies')
@ApiBearerAuth()
@UseGuards(PermissionsGuard)
@Controller('crm/companies')
export class CrmCompaniesController {
  constructor(private readonly service: CrmService) {}

  @Get()
  @RequirePermissions(Permissions.CRM_READ)
  list(@CurrentUser() user: AuthenticatedUser, @Query() query: ListQueryDto) {
    return this.service.listCompanies(user, query);
  }

  @Get(':id')
  @RequirePermissions(Permissions.CRM_READ)
  get(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.getCompany(user, id);
  }

  @Post()
  @RequirePermissions(Permissions.CRM_WRITE)
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateCompanyDto) {
    return this.service.createCompany(user, dto);
  }

  @Patch(':id')
  @RequirePermissions(Permissions.CRM_WRITE)
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCompanyDto,
  ) {
    return this.service.updateCompany(user, id, dto);
  }

  @Post('restore')
  @RequirePermissions(Permissions.CRM_WRITE)
  restore(@CurrentUser() user: AuthenticatedUser, @Body() dto: RestoreIdsDto) {
    return this.service.restoreCompanies(user, dto.ids);
  }

  @Delete('bulk')
  @RequirePermissions(Permissions.CRM_WRITE)
  bulkDelete(@CurrentUser() user: AuthenticatedUser, @Body() dto: BulkIdsDto) {
    return this.service.bulkDeleteCompanies(user, dto.ids);
  }

  @Delete(':id')
  @RequirePermissions(Permissions.CRM_WRITE)
  remove(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.bulkDeleteCompanies(user, [id]);
  }
}

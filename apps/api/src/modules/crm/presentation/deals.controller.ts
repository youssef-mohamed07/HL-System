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
import { BulkIdsDto } from '../../../common/dto/list-query.dto';
import { CrmService } from '../application/crm.service';
import {
  CreateDealDto,
  DealListQueryDto,
  MoveDealDto,
  RestoreIdsDto,
  UpdateDealDto,
} from './dto/crm.dto';

@ApiTags('crm-deals')
@ApiBearerAuth()
@UseGuards(PermissionsGuard)
@Controller('crm/deals')
export class CrmDealsController {
  constructor(private readonly service: CrmService) {}

  @Get()
  @RequirePermissions(Permissions.CRM_READ)
  list(@CurrentUser() user: AuthenticatedUser, @Query() query: DealListQueryDto) {
    return this.service.listDeals(user, query);
  }

  @Get('board')
  @RequirePermissions(Permissions.CRM_READ)
  board(@CurrentUser() user: AuthenticatedUser) {
    return this.service.board(user);
  }

  @Get(':id')
  @RequirePermissions(Permissions.CRM_READ)
  get(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.getDeal(user, id);
  }

  @Post()
  @RequirePermissions(Permissions.CRM_WRITE)
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateDealDto) {
    return this.service.createDeal(user, dto);
  }

  @Patch(':id')
  @RequirePermissions(Permissions.CRM_WRITE)
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateDealDto,
  ) {
    return this.service.updateDeal(user, id, dto);
  }

  @Patch(':id/move')
  @RequirePermissions(Permissions.CRM_WRITE)
  move(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: MoveDealDto,
  ) {
    return this.service.moveDeal(user, id, dto);
  }

  @Post('restore')
  @RequirePermissions(Permissions.CRM_WRITE)
  restore(@CurrentUser() user: AuthenticatedUser, @Body() dto: RestoreIdsDto) {
    return this.service.restoreDeals(user, dto.ids);
  }

  @Delete('bulk')
  @RequirePermissions(Permissions.CRM_WRITE)
  bulkDelete(@CurrentUser() user: AuthenticatedUser, @Body() dto: BulkIdsDto) {
    return this.service.bulkDeleteDeals(user, dto.ids);
  }

  @Delete(':id')
  @RequirePermissions(Permissions.CRM_WRITE)
  remove(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.bulkDeleteDeals(user, [id]);
  }
}

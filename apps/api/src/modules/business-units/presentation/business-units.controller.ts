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
import { BusinessUnitsService } from '../application/business-units.service';
import {
  BulkBusinessUnitIdsDto,
  BusinessUnitListQueryDto,
  CreateBusinessUnitDto,
  UpdateBusinessUnitDto,
} from './dto/business-units.dto';

@ApiTags('business-units')
@ApiBearerAuth()
@UseGuards(PermissionsGuard)
@Controller('business-units')
export class BusinessUnitsController {
  constructor(private readonly service: BusinessUnitsService) {}

  @Get()
  @RequirePermissions(Permissions.BUSINESS_UNIT_READ)
  list(@CurrentUser() user: AuthenticatedUser, @Query() query: BusinessUnitListQueryDto) {
    return this.service.list(user, query);
  }

  @Get(':id')
  @RequirePermissions(Permissions.BUSINESS_UNIT_READ)
  get(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.get(user, id);
  }

  @Post()
  @RequirePermissions(Permissions.BUSINESS_UNIT_WRITE)
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateBusinessUnitDto) {
    return this.service.create(user, dto);
  }

  @Patch(':id')
  @RequirePermissions(Permissions.BUSINESS_UNIT_WRITE)
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateBusinessUnitDto,
  ) {
    return this.service.update(user, id, dto);
  }

  @Delete('bulk')
  @RequirePermissions(Permissions.BUSINESS_UNIT_WRITE)
  bulkDelete(@CurrentUser() user: AuthenticatedUser, @Body() dto: BulkBusinessUnitIdsDto) {
    return this.service.bulkDelete(user, dto.ids);
  }

  @Delete(':id')
  @RequirePermissions(Permissions.BUSINESS_UNIT_WRITE)
  remove(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.bulkDelete(user, [id]);
  }
}

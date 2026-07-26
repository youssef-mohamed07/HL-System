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
import { LabelsService } from '../application/labels.service';
import {
  AssignLabelDto,
  BulkLabelIdsDto,
  CreateLabelDto,
  LabelListQueryDto,
  UpdateLabelDto,
} from './dto/labels.dto';

@ApiTags('labels')
@ApiBearerAuth()
@UseGuards(PermissionsGuard)
@Controller('labels')
export class LabelsController {
  constructor(private readonly service: LabelsService) {}

  @Get()
  @RequirePermissions(Permissions.LABEL_READ)
  list(@CurrentUser() user: AuthenticatedUser, @Query() query: LabelListQueryDto) {
    return this.service.list(user, query);
  }

  @Get('entity/:entityType/:entityId')
  @RequirePermissions(Permissions.LABEL_READ)
  listForEntity(
    @CurrentUser() user: AuthenticatedUser,
    @Param('entityType') entityType: string,
    @Param('entityId', ParseUUIDPipe) entityId: string,
  ) {
    return this.service.listForEntity(user, entityType, entityId);
  }

  @Get(':id')
  @RequirePermissions(Permissions.LABEL_READ)
  get(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.get(user, id);
  }

  @Post()
  @RequirePermissions(Permissions.LABEL_WRITE)
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateLabelDto) {
    return this.service.create(user, dto);
  }

  @Post('assign')
  @RequirePermissions(Permissions.LABEL_WRITE)
  assign(@CurrentUser() user: AuthenticatedUser, @Body() dto: AssignLabelDto) {
    return this.service.assign(user, dto);
  }

  @Patch(':id')
  @RequirePermissions(Permissions.LABEL_WRITE)
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateLabelDto,
  ) {
    return this.service.update(user, id, dto);
  }

  @Delete('assignments/:id')
  @RequirePermissions(Permissions.LABEL_WRITE)
  unassign(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.unassign(user, id);
  }

  @Delete('bulk')
  @RequirePermissions(Permissions.LABEL_WRITE)
  bulkDelete(@CurrentUser() user: AuthenticatedUser, @Body() dto: BulkLabelIdsDto) {
    return this.service.bulkDelete(user, dto.ids);
  }

  @Delete(':id')
  @RequirePermissions(Permissions.LABEL_WRITE)
  remove(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.bulkDelete(user, [id]);
  }
}

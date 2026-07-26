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
import { CustomFieldsService } from '../application/custom-fields.service';
import {
  BulkCustomFieldIdsDto,
  CreateCustomFieldDto,
  CustomFieldListQueryDto,
  SetCustomFieldValueDto,
  UpdateCustomFieldDto,
} from './dto/custom-fields.dto';

@ApiTags('custom-fields')
@ApiBearerAuth()
@UseGuards(PermissionsGuard)
@Controller('custom-fields')
export class CustomFieldsController {
  constructor(private readonly service: CustomFieldsService) {}

  @Get()
  @RequirePermissions(Permissions.CUSTOM_FIELD_READ)
  list(@CurrentUser() user: AuthenticatedUser, @Query() query: CustomFieldListQueryDto) {
    return this.service.list(user, query);
  }

  @Get('values/:entityType/:entityId')
  @RequirePermissions(Permissions.CUSTOM_FIELD_READ)
  listValues(
    @CurrentUser() user: AuthenticatedUser,
    @Param('entityType') entityType: string,
    @Param('entityId', ParseUUIDPipe) entityId: string,
  ) {
    return this.service.listValues(user, entityType, entityId);
  }

  @Get(':id')
  @RequirePermissions(Permissions.CUSTOM_FIELD_READ)
  get(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.get(user, id);
  }

  @Post()
  @RequirePermissions(Permissions.CUSTOM_FIELD_WRITE)
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateCustomFieldDto) {
    return this.service.create(user, dto);
  }

  @Post('values')
  @RequirePermissions(Permissions.CUSTOM_FIELD_WRITE)
  setValue(@CurrentUser() user: AuthenticatedUser, @Body() dto: SetCustomFieldValueDto) {
    return this.service.setValue(user, dto);
  }

  @Patch(':id')
  @RequirePermissions(Permissions.CUSTOM_FIELD_WRITE)
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCustomFieldDto,
  ) {
    return this.service.update(user, id, dto);
  }

  @Delete('bulk')
  @RequirePermissions(Permissions.CUSTOM_FIELD_WRITE)
  bulkDelete(@CurrentUser() user: AuthenticatedUser, @Body() dto: BulkCustomFieldIdsDto) {
    return this.service.bulkDelete(user, dto.ids);
  }

  @Delete(':id')
  @RequirePermissions(Permissions.CUSTOM_FIELD_WRITE)
  remove(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.bulkDelete(user, [id]);
  }
}

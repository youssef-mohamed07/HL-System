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
import { TagsService } from '../application/tags.service';
import {
  AssignTagDto,
  BulkTagIdsDto,
  CreateTagDto,
  TagListQueryDto,
  UpdateTagDto,
} from './dto/tags.dto';

@ApiTags('tags')
@ApiBearerAuth()
@UseGuards(PermissionsGuard)
@Controller('tags')
export class TagsController {
  constructor(private readonly service: TagsService) {}

  @Get()
  @RequirePermissions(Permissions.TAG_READ)
  list(@CurrentUser() user: AuthenticatedUser, @Query() query: TagListQueryDto) {
    return this.service.list(user, query);
  }

  @Get('entity/:entityType/:entityId')
  @RequirePermissions(Permissions.TAG_READ)
  listForEntity(
    @CurrentUser() user: AuthenticatedUser,
    @Param('entityType') entityType: string,
    @Param('entityId', ParseUUIDPipe) entityId: string,
  ) {
    return this.service.listForEntity(user, entityType, entityId);
  }

  @Get(':id')
  @RequirePermissions(Permissions.TAG_READ)
  get(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.get(user, id);
  }

  @Post()
  @RequirePermissions(Permissions.TAG_WRITE)
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateTagDto) {
    return this.service.create(user, dto);
  }

  @Post('assign')
  @RequirePermissions(Permissions.TAG_WRITE)
  assign(@CurrentUser() user: AuthenticatedUser, @Body() dto: AssignTagDto) {
    return this.service.assign(user, dto);
  }

  @Patch(':id')
  @RequirePermissions(Permissions.TAG_WRITE)
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateTagDto,
  ) {
    return this.service.update(user, id, dto);
  }

  @Delete('assignments/:id')
  @RequirePermissions(Permissions.TAG_WRITE)
  unassign(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.unassign(user, id);
  }

  @Delete('bulk')
  @RequirePermissions(Permissions.TAG_WRITE)
  bulkDelete(@CurrentUser() user: AuthenticatedUser, @Body() dto: BulkTagIdsDto) {
    return this.service.bulkDelete(user, dto.ids);
  }

  @Delete(':id')
  @RequirePermissions(Permissions.TAG_WRITE)
  remove(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.bulkDelete(user, [id]);
  }
}

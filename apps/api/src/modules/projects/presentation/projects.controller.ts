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
import { ProjectsService } from '../application/projects.service';
import {
  AddProjectMemberDto,
  BulkIdsDto,
  CreateProjectDto,
  ProjectListQueryDto,
  UpdateProjectDto,
} from './dto/projects.dto';

@ApiTags('projects')
@ApiBearerAuth()
@UseGuards(PermissionsGuard)
@Controller('projects')
export class ProjectsController {
  constructor(private readonly service: ProjectsService) {}

  @Get()
  @RequirePermissions(Permissions.PROJECT_READ)
  list(@CurrentUser() user: AuthenticatedUser, @Query() query: ProjectListQueryDto) {
    return this.service.list(user, query);
  }

  @Get(':id')
  @RequirePermissions(Permissions.PROJECT_READ)
  get(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.get(user, id);
  }

  @Post()
  @RequirePermissions(Permissions.PROJECT_WRITE)
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateProjectDto) {
    return this.service.create(user, dto);
  }

  @Patch(':id')
  @RequirePermissions(Permissions.PROJECT_WRITE)
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateProjectDto,
  ) {
    return this.service.update(user, id, dto);
  }

  @Post(':id/members')
  @RequirePermissions(Permissions.PROJECT_WRITE)
  addMember(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AddProjectMemberDto,
  ) {
    return this.service.addMember(user, id, dto);
  }

  @Delete(':id/members/:userId')
  @RequirePermissions(Permissions.PROJECT_WRITE)
  removeMember(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('userId', ParseUUIDPipe) userId: string,
  ) {
    return this.service.removeMember(user, id, userId);
  }

  @Delete('bulk')
  @RequirePermissions(Permissions.PROJECT_WRITE)
  bulkDelete(@CurrentUser() user: AuthenticatedUser, @Body() dto: BulkIdsDto) {
    return this.service.bulkDelete(user, dto.ids);
  }

  @Delete(':id')
  @RequirePermissions(Permissions.PROJECT_WRITE)
  remove(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.bulkDelete(user, [id]);
  }
}

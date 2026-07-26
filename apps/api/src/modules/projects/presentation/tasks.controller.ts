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
import { IsEnum, IsInt, IsOptional, IsString, IsUUID, MaxLength, Min } from 'class-validator';
import { Type } from 'class-transformer';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../../common/decorators/permissions.decorator';
import { PermissionsGuard } from '../../auth/presentation/guards/permissions.guard';
import { ProjectsService } from '../application/projects.service';
import {
  BulkArchiveTasksDto,
  BulkDuplicateTasksDto,
  BulkIdsDto,
  BulkMoveTasksDto,
  CreateTaskDto,
  SubmitTaskDto,
  TaskListQueryDto,
  UpdateTaskDto,
} from './dto/projects.dto';

class PostCommentDto {
  @IsString()
  @MaxLength(4000)
  body!: string;
}

class TimeEntryDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  minutes!: number;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  note?: string;
}

class WatcherDto {
  @IsUUID()
  userId!: string;

  @IsOptional()
  @IsEnum(['FOLLOWER', 'WATCHER'] as const)
  kind?: 'FOLLOWER' | 'WATCHER';
}

class AttachmentDto {
  @IsString()
  @MaxLength(300)
  fileName!: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  fileUrl?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  mimeType?: string;

  @IsOptional()
  @IsUUID()
  fileId?: string;
}

@ApiTags('tasks')
@ApiBearerAuth()
@UseGuards(PermissionsGuard)
@Controller('tasks')
export class TasksController {
  constructor(private readonly service: ProjectsService) {}

  @Get()
  @RequirePermissions(Permissions.TASK_READ)
  list(@CurrentUser() user: AuthenticatedUser, @Query() query: TaskListQueryDto) {
    return this.service.listTasks(user, query);
  }

  @Get('mine')
  @RequirePermissions(Permissions.TASK_READ)
  mine(@CurrentUser() user: AuthenticatedUser, @Query() query: TaskListQueryDto) {
    return this.service.listTasks(user, { ...query, scope: 'mine' });
  }

  @Get(':id')
  @RequirePermissions(Permissions.TASK_READ)
  get(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.getTask(user, id);
  }

  @Post()
  @RequirePermissions(Permissions.TASK_WRITE)
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateTaskDto) {
    return this.service.createTask(user, dto);
  }

  @Patch(':id')
  @RequirePermissions(Permissions.TASK_WRITE)
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateTaskDto,
  ) {
    return this.service.updateTask(user, id, dto);
  }

  @Post(':id/submit')
  @RequirePermissions(Permissions.TASK_WRITE)
  submit(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SubmitTaskDto,
  ) {
    return this.service.submitTask(user, id, dto);
  }

  @Post(':id/complete')
  @RequirePermissions(Permissions.TASK_WRITE)
  complete(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.completeTask(user, id);
  }

  @Get(':id/comments')
  @RequirePermissions(Permissions.TASK_READ)
  listComments(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.listTaskComments(user, id);
  }

  @Post(':id/comments')
  @RequirePermissions(Permissions.TASK_READ)
  postComment(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: PostCommentDto,
  ) {
    return this.service.postTaskComment(user, id, dto.body);
  }

  @Delete('bulk')
  @RequirePermissions(Permissions.TASK_WRITE)
  bulkDelete(@CurrentUser() user: AuthenticatedUser, @Body() dto: BulkIdsDto) {
    return this.service.deleteTasks(user, dto.ids);
  }

  @Post('bulk/reassign')
  @RequirePermissions(Permissions.TASK_ASSIGN)
  bulkReassign(
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: { ids: string[]; assigneeId: string | null },
  ) {
    return this.service.bulkReassignTasks(user, body.ids, body.assigneeId);
  }

  @Post('bulk/reschedule')
  @RequirePermissions(Permissions.TASK_ASSIGN)
  bulkReschedule(
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: { ids: string[]; dueDate: string },
  ) {
    return this.service.bulkRescheduleTasks(user, body.ids, body.dueDate);
  }

  @Post('bulk/move')
  @RequirePermissions(Permissions.TASK_ASSIGN)
  bulkMove(@CurrentUser() user: AuthenticatedUser, @Body() dto: BulkMoveTasksDto) {
    return this.service.bulkMoveTasks(user, dto.ids, dto.projectId);
  }

  @Post('bulk/duplicate')
  @RequirePermissions(Permissions.TASK_WRITE)
  bulkDuplicate(@CurrentUser() user: AuthenticatedUser, @Body() dto: BulkDuplicateTasksDto) {
    return this.service.bulkDuplicateTasks(user, dto.ids);
  }

  @Post('bulk/archive')
  @RequirePermissions(Permissions.TASK_WRITE)
  bulkArchive(@CurrentUser() user: AuthenticatedUser, @Body() dto: BulkArchiveTasksDto) {
    return this.service.bulkArchiveTasks(user, dto.ids, dto.archived !== false);
  }

  @Post(':id/checklist')
  @RequirePermissions(Permissions.TASK_WRITE)
  checklist(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: { title: string },
  ) {
    return this.service.addChecklistItem(user, id, body.title);
  }

  @Post('checklist/:itemId/toggle')
  @RequirePermissions(Permissions.TASK_WRITE)
  toggleChecklist(
    @CurrentUser() user: AuthenticatedUser,
    @Param('itemId', ParseUUIDPipe) itemId: string,
    @Body() body: { done: boolean },
  ) {
    return this.service.toggleChecklistItem(user, itemId, body.done);
  }

  @Delete('checklist/:itemId')
  @RequirePermissions(Permissions.TASK_WRITE)
  deleteChecklist(
    @CurrentUser() user: AuthenticatedUser,
    @Param('itemId', ParseUUIDPipe) itemId: string,
  ) {
    return this.service.deleteChecklistItem(user, itemId);
  }

  @Post(':id/dependencies')
  @RequirePermissions(Permissions.TASK_WRITE)
  dependency(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: { dependsOnTaskId: string },
  ) {
    return this.service.addDependency(user, body.dependsOnTaskId, id);
  }

  @Delete('dependencies/:id')
  @RequirePermissions(Permissions.TASK_WRITE)
  deleteDependency(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.deleteDependency(user, id);
  }

  @Post(':id/time-entries')
  @RequirePermissions(Permissions.TASK_WRITE)
  timeEntry(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: TimeEntryDto,
  ) {
    return this.service.addTimeEntry(user, id, body.minutes, body.note);
  }

  @Post(':id/watchers')
  @RequirePermissions(Permissions.TASK_WRITE)
  addWatcher(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: WatcherDto,
  ) {
    return this.service.addWatcher(user, id, body.userId, body.kind ?? 'WATCHER');
  }

  @Delete(':id/watchers/:userId')
  @RequirePermissions(Permissions.TASK_WRITE)
  removeWatcher(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('userId', ParseUUIDPipe) userId: string,
    @Query('kind') kind?: 'FOLLOWER' | 'WATCHER',
  ) {
    return this.service.removeWatcher(user, id, userId, kind);
  }

  @Post(':id/attachments')
  @RequirePermissions(Permissions.TASK_WRITE)
  addAttachment(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: AttachmentDto,
  ) {
    return this.service.addAttachment(user, id, body);
  }

  @Delete('attachments/:id')
  @RequirePermissions(Permissions.TASK_WRITE)
  deleteAttachment(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.deleteAttachment(user, id);
  }

  @Delete(':id')
  @RequirePermissions(Permissions.TASK_WRITE)
  remove(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.deleteTasks(user, [id]);
  }
}

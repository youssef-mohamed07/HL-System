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
import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../../common/decorators/permissions.decorator';
import { PermissionsGuard } from '../../auth/presentation/guards/permissions.guard';
import { ProjectsService } from '../application/projects.service';
import {
  AttachDeliverableWorkDto,
  BulkIdsDto,
  CreateDeliverableDto,
  DeliverableListQueryDto,
  SubmitDeliverableDto,
  UpdateDeliverableDto,
} from './dto/projects.dto';

class ReviewDeliverableDto {
  @IsEnum(['APPROVED', 'CHANGES_REQUESTED', 'IN_REVIEW'] as const)
  status!: 'APPROVED' | 'CHANGES_REQUESTED' | 'IN_REVIEW';

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  reviewNote?: string;
}

class PostCommentDto {
  @IsString()
  @MaxLength(4000)
  body!: string;
}

@ApiTags('deliverables')
@ApiBearerAuth()
@UseGuards(PermissionsGuard)
@Controller('deliverables')
export class DeliverablesController {
  constructor(private readonly service: ProjectsService) {}

  @Get()
  @RequirePermissions(Permissions.PROJECT_READ)
  list(@CurrentUser() user: AuthenticatedUser, @Query() query: DeliverableListQueryDto) {
    return this.service.listDeliverables(user, query);
  }

  @Get(':id')
  @RequirePermissions(Permissions.PROJECT_READ)
  get(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.getDeliverable(user, id);
  }

  @Post()
  @RequirePermissions(Permissions.PROJECT_WRITE)
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateDeliverableDto) {
    return this.service.createDeliverable(user, dto);
  }

  @Patch(':id')
  @RequirePermissions(Permissions.PROJECT_WRITE)
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateDeliverableDto,
  ) {
    return this.service.updateDeliverable(user, id, dto);
  }

  @Patch(':id/work')
  @RequirePermissions(Permissions.TASK_WRITE)
  attachWork(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AttachDeliverableWorkDto,
  ) {
    return this.service.attachDeliverableWork(user, id, dto);
  }

  @Post(':id/submit')
  @RequirePermissions(Permissions.TASK_WRITE)
  submit(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SubmitDeliverableDto,
  ) {
    return this.service.submitDeliverable(user, id, dto);
  }

  @Post(':id/review')
  @RequirePermissions(Permissions.PROJECT_WRITE)
  review(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReviewDeliverableDto,
  ) {
    return this.service.reviewDeliverable(user, id, dto.status, dto.reviewNote);
  }

  @Get(':id/comments')
  @RequirePermissions(Permissions.PROJECT_READ)
  listComments(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.listDeliverableComments(user, id);
  }

  @Post(':id/comments')
  @RequirePermissions(Permissions.PROJECT_READ)
  postComment(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: PostCommentDto,
  ) {
    return this.service.postDeliverableComment(user, id, dto.body);
  }

  @Delete('bulk')
  @RequirePermissions(Permissions.PROJECT_WRITE)
  bulkDelete(@CurrentUser() user: AuthenticatedUser, @Body() dto: BulkIdsDto) {
    return this.service.deleteDeliverables(user, dto.ids);
  }

  @Delete(':id')
  @RequirePermissions(Permissions.PROJECT_WRITE)
  remove(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.deleteDeliverables(user, [id]);
  }
}

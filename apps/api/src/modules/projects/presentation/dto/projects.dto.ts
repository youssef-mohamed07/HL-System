import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsArray,
  IsBoolean,
  IsDateString,
  IsEnum,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
  ArrayMinSize,
  ArrayUnique,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ListQueryDto } from '../../../../common/dto/list-query.dto';

export enum ProjectStatusDto {
  DRAFT = 'DRAFT',
  ACTIVE = 'ACTIVE',
  ON_HOLD = 'ON_HOLD',
  COMPLETED = 'COMPLETED',
  CANCELLED = 'CANCELLED',
}

export enum ProjectMemberRoleDto {
  LEAD = 'LEAD',
  MEMBER = 'MEMBER',
}

export enum TaskStatusDto {
  TODO = 'TODO',
  IN_PROGRESS = 'IN_PROGRESS',
  IN_REVIEW = 'IN_REVIEW',
  BLOCKED = 'BLOCKED',
  DONE = 'DONE',
}

export enum TaskPriorityDto {
  LOW = 'LOW',
  MEDIUM = 'MEDIUM',
  HIGH = 'HIGH',
  URGENT = 'URGENT',
}

export enum DeliverableStatusDto {
  DRAFT = 'DRAFT',
  IN_PROGRESS = 'IN_PROGRESS',
  SUBMITTED = 'SUBMITTED',
  IN_REVIEW = 'IN_REVIEW',
  APPROVED = 'APPROVED',
  CHANGES_REQUESTED = 'CHANGES_REQUESTED',
  PUBLISHED = 'PUBLISHED',
  ARCHIVED = 'ARCHIVED',
}

export class ProjectListQueryDto extends ListQueryDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  clientId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  teamId?: string;
}

export class CreateProjectDto {
  @IsString()
  @MinLength(2)
  @MaxLength(160)
  name!: string;

  @IsUUID()
  clientId!: string;

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  description?: string;

  @IsOptional()
  @IsEnum(ProjectStatusDto)
  status?: ProjectStatusDto;

  @IsOptional()
  @IsUUID()
  teamId?: string;

  @IsOptional()
  @IsUUID()
  ownerId?: string;

  @IsOptional()
  @IsDateString()
  startDate?: string;

  @IsOptional()
  @IsDateString()
  dueDate?: string;

  @IsOptional()
  @IsArray()
  @IsUUID('4', { each: true })
  memberIds?: string[];
}

export class UpdateProjectDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(160)
  name?: string;

  @IsOptional()
  @IsUUID()
  clientId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  description?: string;

  @IsOptional()
  @IsEnum(ProjectStatusDto)
  status?: ProjectStatusDto;

  @IsOptional()
  @IsUUID()
  teamId?: string | null;

  @IsOptional()
  @IsUUID()
  ownerId?: string | null;

  @IsOptional()
  @IsDateString()
  startDate?: string | null;

  @IsOptional()
  @IsDateString()
  dueDate?: string | null;
}

export enum ProjectCraftDto {
  ACCOUNT = 'ACCOUNT',
  DESIGN = 'DESIGN',
  COPYWRITING = 'COPYWRITING',
  VIDEO = 'VIDEO',
  SOCIAL = 'SOCIAL',
  ADS = 'ADS',
  DEVELOPMENT = 'DEVELOPMENT',
  OTHER = 'OTHER',
}

export enum TaskKindDto {
  GENERAL = 'GENERAL',
  DESIGN = 'DESIGN',
  COPY = 'COPY',
  SOCIAL = 'SOCIAL',
  ADS = 'ADS',
  VIDEO = 'VIDEO',
}

export enum DeliverableKindDto {
  DESIGN = 'DESIGN',
  IMAGE = 'IMAGE',
  COPY = 'COPY',
  VIDEO = 'VIDEO',
  DOCUMENT = 'DOCUMENT',
  CAROUSEL = 'CAROUSEL',
  OTHER = 'OTHER',
}

export enum ProjectLinkTypeDto {
  CANVA = 'CANVA',
  FIGMA = 'FIGMA',
  DRIVE = 'DRIVE',
  DROPBOX = 'DROPBOX',
  NOTION = 'NOTION',
  FRAME_IO = 'FRAME_IO',
  OTHER = 'OTHER',
}

export enum SocialPlatformDto {
  INSTAGRAM = 'INSTAGRAM',
  FACEBOOK = 'FACEBOOK',
  TIKTOK = 'TIKTOK',
  LINKEDIN = 'LINKEDIN',
  X = 'X',
  THREADS = 'THREADS',
  YOUTUBE = 'YOUTUBE',
  SNAPCHAT = 'SNAPCHAT',
  PINTEREST = 'PINTEREST',
  OTHER = 'OTHER',
}

export enum SocialPostStatusDto {
  IDEA = 'IDEA',
  DRAFT = 'DRAFT',
  IN_REVIEW = 'IN_REVIEW',
  APPROVED = 'APPROVED',
  SCHEDULED = 'SCHEDULED',
  PUBLISHED = 'PUBLISHED',
  FAILED = 'FAILED',
  ARCHIVED = 'ARCHIVED',
}

export enum ProjectAdStatusDto {
  DRAFT = 'DRAFT',
  IN_REVIEW = 'IN_REVIEW',
  APPROVED = 'APPROVED',
  SCHEDULED = 'SCHEDULED',
  ACTIVE = 'ACTIVE',
  PAUSED = 'PAUSED',
  COMPLETED = 'COMPLETED',
}

export class AddProjectMemberDto {
  @IsUUID()
  userId!: string;

  @IsOptional()
  @IsEnum(ProjectMemberRoleDto)
  role?: ProjectMemberRoleDto;

  @IsOptional()
  @IsEnum(ProjectCraftDto)
  craft?: ProjectCraftDto;
}

export class TaskListQueryDto extends ListQueryDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  projectId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  assigneeId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  parentTaskId?: string;

  @ApiPropertyOptional({ enum: ['mine'] })
  @IsOptional()
  @IsString()
  scope?: 'mine';

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  @Type(() => Boolean)
  includeArchived?: boolean;
}

export class CreateTaskDto {
  @IsUUID()
  projectId!: string;

  @IsString()
  @MinLength(2)
  @MaxLength(200)
  name!: string;

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  description?: string;

  @IsOptional()
  @IsEnum(TaskStatusDto)
  status?: TaskStatusDto;

  @IsOptional()
  @IsEnum(TaskPriorityDto)
  priority?: TaskPriorityDto;

  @IsOptional()
  @IsEnum(TaskKindDto)
  kind?: TaskKindDto;

  @IsOptional()
  @IsUUID()
  assigneeId?: string;

  @IsOptional()
  @IsUUID()
  parentTaskId?: string;

  @IsOptional()
  @IsDateString()
  dueDate?: string;

  @IsOptional()
  @IsNumber()
  @Type(() => Number)
  estimatedHours?: number;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  recurrenceRule?: string;
}

export class UpdateTaskDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(200)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  description?: string;

  @IsOptional()
  @IsEnum(TaskStatusDto)
  status?: TaskStatusDto;

  @IsOptional()
  @IsEnum(TaskPriorityDto)
  priority?: TaskPriorityDto;

  @IsOptional()
  @IsEnum(TaskKindDto)
  kind?: TaskKindDto;

  @IsOptional()
  @IsUUID()
  assigneeId?: string | null;

  @IsOptional()
  @IsUUID()
  projectId?: string;

  @IsOptional()
  @IsUUID()
  parentTaskId?: string | null;

  @IsOptional()
  @IsDateString()
  dueDate?: string | null;

  @IsOptional()
  @IsNumber()
  @Type(() => Number)
  estimatedHours?: number | null;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  recurrenceRule?: string | null;
}

export class BulkMoveTasksDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayUnique()
  @IsUUID('4', { each: true })
  ids!: string[];

  @IsUUID()
  projectId!: string;
}

export class BulkDuplicateTasksDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayUnique()
  @IsUUID('4', { each: true })
  ids!: string[];
}

export class BulkArchiveTasksDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayUnique()
  @IsUUID('4', { each: true })
  ids!: string[];

  @IsOptional()
  @IsBoolean()
  archived?: boolean;
}

export class SubmitTaskDto {
  @IsOptional()
  @IsString()
  @MaxLength(4000)
  submissionNote?: string;
}

export class DeliverableListQueryDto extends ListQueryDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  projectId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  taskId?: string;
}

export class CreateDeliverableDto {
  @IsUUID()
  projectId!: string;

  @IsOptional()
  @IsUUID()
  taskId?: string;

  @IsString()
  @MinLength(2)
  @MaxLength(200)
  name!: string;

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  description?: string;

  @IsOptional()
  @IsEnum(DeliverableKindDto)
  kind?: DeliverableKindDto;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  assetUrl?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  canvaUrl?: string;

  @IsOptional()
  @IsString()
  @MaxLength(8000)
  copyText?: string;

  @IsOptional()
  @IsUUID()
  assigneeId?: string;
}

export class UpdateDeliverableDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(200)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  description?: string;

  @IsOptional()
  @IsEnum(DeliverableStatusDto)
  status?: DeliverableStatusDto;

  @IsOptional()
  @IsEnum(DeliverableKindDto)
  kind?: DeliverableKindDto;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  assetUrl?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  canvaUrl?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(8000)
  copyText?: string | null;

  @IsOptional()
  @IsUUID()
  assigneeId?: string | null;

  @IsOptional()
  @IsUUID()
  taskId?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  reviewNote?: string;
}

export class SubmitDeliverableDto {
  @IsOptional()
  @IsString()
  @MaxLength(4000)
  submissionNote?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  assetUrl?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  canvaUrl?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(8000)
  copyText?: string | null;
}

/** Staff can attach work without needing project:write. */
export class AttachDeliverableWorkDto {
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  assetUrl?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  canvaUrl?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(8000)
  copyText?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  submissionNote?: string | null;
}

export class CreateProjectLinkDto {
  @IsUUID()
  projectId!: string;

  @IsString()
  @MinLength(2)
  @MaxLength(160)
  title!: string;

  @IsString()
  @MinLength(4)
  @MaxLength(2000)
  url!: string;

  @IsOptional()
  @IsEnum(ProjectLinkTypeDto)
  type?: ProjectLinkTypeDto;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;
}

export class UpdateProjectLinkDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(160)
  title?: string;

  @IsOptional()
  @IsString()
  @MinLength(4)
  @MaxLength(2000)
  url?: string;

  @IsOptional()
  @IsEnum(ProjectLinkTypeDto)
  type?: ProjectLinkTypeDto;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string | null;
}

export class CreateSocialPostDto {
  @IsUUID()
  projectId!: string;

  @IsString()
  @MinLength(2)
  @MaxLength(200)
  title!: string;

  @IsOptional()
  @IsEnum(SocialPlatformDto)
  platform?: SocialPlatformDto;

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  caption?: string;

  @IsOptional()
  @IsString()
  @MaxLength(8000)
  copyText?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  hashtags?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  campaign?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  mediaUrl?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  canvaUrl?: string;

  @IsOptional()
  @IsEnum(SocialPostStatusDto)
  status?: SocialPostStatusDto;

  @IsOptional()
  @IsDateString()
  scheduledAt?: string;

  @IsOptional()
  @IsUUID()
  assigneeId?: string;

  @IsOptional()
  @IsUUID()
  deliverableId?: string;
}

export class UpdateSocialPostDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(200)
  title?: string;

  @IsOptional()
  @IsEnum(SocialPlatformDto)
  platform?: SocialPlatformDto;

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  caption?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(8000)
  copyText?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  hashtags?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  campaign?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  mediaUrl?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  canvaUrl?: string | null;

  @IsOptional()
  @IsEnum(SocialPostStatusDto)
  status?: SocialPostStatusDto;

  @IsOptional()
  @IsDateString()
  scheduledAt?: string | null;

  @IsOptional()
  @IsUUID()
  assigneeId?: string | null;

  @IsOptional()
  @IsUUID()
  deliverableId?: string | null;
}

export class CreateProjectAdDto {
  @IsUUID()
  projectId!: string;

  @IsString()
  @MinLength(2)
  @MaxLength(200)
  name!: string;

  @IsOptional()
  @IsEnum(SocialPlatformDto)
  platform?: SocialPlatformDto;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  objective?: string;

  @IsOptional()
  budget?: number;

  @IsOptional()
  @IsEnum(ProjectAdStatusDto)
  status?: ProjectAdStatusDto;

  @IsOptional()
  @IsDateString()
  startAt?: string;

  @IsOptional()
  @IsDateString()
  endAt?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  creativeUrl?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  canvaUrl?: string;

  @IsOptional()
  @IsString()
  @MaxLength(8000)
  copyText?: string;

  @IsOptional()
  @IsUUID()
  assigneeId?: string;
}

export class UpdateProjectAdDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(200)
  name?: string;

  @IsOptional()
  @IsEnum(SocialPlatformDto)
  platform?: SocialPlatformDto;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  objective?: string | null;

  @IsOptional()
  budget?: number;

  @IsOptional()
  @IsEnum(ProjectAdStatusDto)
  status?: ProjectAdStatusDto;

  @IsOptional()
  @IsDateString()
  startAt?: string | null;

  @IsOptional()
  @IsDateString()
  endAt?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  creativeUrl?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  canvaUrl?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(8000)
  copyText?: string | null;

  @IsOptional()
  @IsUUID()
  assigneeId?: string | null;
}

export class BulkIdsDto {
  @IsArray()
  @ArrayMinSize(1)
  @IsUUID('4', { each: true })
  ids!: string[];
}

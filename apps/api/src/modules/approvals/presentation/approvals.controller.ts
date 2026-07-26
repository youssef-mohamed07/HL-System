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
import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../../common/decorators/permissions.decorator';
import { PermissionsGuard } from '../../auth/presentation/guards/permissions.guard';
import { ApprovalsService } from '../application/approvals.service';

const DECISIONS = [
  'APPROVED',
  'CHANGES_REQUESTED',
  'REJECTED',
  'SUBMITTED',
  'ADVANCED',
  'PUBLISHED',
  'ARCHIVED',
] as const;

const ANNOTATION_KINDS = ['PIN', 'DRAW', 'TIMESTAMP', 'PAGE'] as const;

class DecideDto {
  @IsEnum(DECISIONS)
  decision!: (typeof DECISIONS)[number];

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  note?: string;
}

class PathPointDto {
  @IsNumber()
  @Min(0)
  @Max(1)
  x!: number;

  @IsNumber()
  @Min(0)
  @Max(1)
  y!: number;
}

class CreateAnnotationDto {
  @IsUUID()
  deliverableId!: string;

  @IsString()
  @MaxLength(4000)
  body!: string;

  @IsOptional()
  @IsEnum(ANNOTATION_KINDS)
  kind?: (typeof ANNOTATION_KINDS)[number];

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(1)
  x?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(1)
  y?: number;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PathPointDto)
  pathJson?: PathPointDto[];

  @IsOptional()
  @IsInt()
  @Min(1)
  pageNumber?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  timestampSec?: number;

  @IsOptional()
  @IsUUID()
  versionId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(32)
  color?: string;
}

class UpdateAnnotationDto {
  @IsOptional()
  @IsString()
  @MaxLength(4000)
  body?: string;

  @IsOptional()
  @IsBoolean()
  resolved?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(32)
  color?: string;
}

@ApiTags('approvals')
@ApiBearerAuth()
@UseGuards(PermissionsGuard)
@Controller('approvals')
export class ApprovalsController {
  constructor(private readonly service: ApprovalsService) {}

  @Get('workflow')
  @RequirePermissions(Permissions.APPROVAL_READ)
  workflow() {
    return this.service.workflowMeta();
  }

  @Get('inbox')
  @RequirePermissions(Permissions.APPROVAL_READ)
  inbox(@CurrentUser() user: AuthenticatedUser) {
    return this.service.inbox(user);
  }

  @Get('history')
  @RequirePermissions(Permissions.APPROVAL_READ)
  history(
    @CurrentUser() user: AuthenticatedUser,
    @Query('deliverableId') deliverableId?: string,
    @Query('socialPostId') socialPostId?: string,
  ) {
    return this.service.history(user, { deliverableId, socialPostId });
  }

  @Post('deliverables/:id/submit')
  @RequirePermissions(Permissions.DELIVERABLE_WRITE)
  submitDeliverable(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: { note?: string },
  ) {
    return this.service.submitDeliverable(user, id, body?.note);
  }

  @Post('deliverables/:id/decide')
  @RequirePermissions(Permissions.APPROVAL_APPROVE)
  decideDeliverable(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: DecideDto,
  ) {
    return this.service.decideDeliverable(user, id, body.decision, body.note);
  }

  @Post('social-posts/:id/decide')
  @RequirePermissions(Permissions.CONTENT_APPROVE)
  decidePost(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: DecideDto,
  ) {
    return this.service.decidePost(user, id, body.decision, body.note);
  }

  @Get('deliverables/:id/versions')
  @RequirePermissions(Permissions.DELIVERABLE_READ)
  listVersions(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.listVersions(user, id);
  }

  @Get('deliverables/:id/versions/compare')
  @RequirePermissions(Permissions.DELIVERABLE_READ)
  compareVersions(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Query('leftId') leftId: string,
    @Query('rightId') rightId: string,
  ) {
    return this.service.compareVersions(user, id, leftId, rightId);
  }

  @Post('deliverables/:id/versions')
  @RequirePermissions(Permissions.DELIVERABLE_WRITE)
  version(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: { assetUrl: string; changeNotes?: string },
  ) {
    return this.service.addVersion(user, id, body.assetUrl, body.changeNotes);
  }

  @Get('annotations')
  @RequirePermissions(Permissions.COMMENT_READ)
  listAnnotations(
    @CurrentUser() user: AuthenticatedUser,
    @Query('deliverableId') deliverableId: string,
    @Query('versionId') versionId?: string,
  ) {
    return this.service.listAnnotations(user, deliverableId, versionId);
  }

  @Post('annotations')
  @RequirePermissions(Permissions.COMMENT_WRITE)
  annotate(@CurrentUser() user: AuthenticatedUser, @Body() body: CreateAnnotationDto) {
    return this.service.addAnnotation(user, body);
  }

  @Patch('annotations/:id')
  @RequirePermissions(Permissions.COMMENT_WRITE)
  updateAnnotation(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: UpdateAnnotationDto,
  ) {
    return this.service.updateAnnotation(user, id, body);
  }

  @Delete('annotations/:id')
  @RequirePermissions(Permissions.COMMENT_WRITE)
  deleteAnnotation(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.deleteAnnotation(user, id);
  }
}

import {
  Body,
  Controller,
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
import {
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../../common/decorators/permissions.decorator';
import { PermissionsGuard } from '../../auth/presentation/guards/permissions.guard';
import { BriefsService } from '../application/briefs.service';

class CreateBriefDto {
  @IsString() @MaxLength(200) title!: string;
  @IsOptional() @IsUUID() clientId?: string;
  @IsString() serviceKey!: string;
  @IsOptional() @IsObject() payload?: object;
  @IsOptional() @IsUUID() templateId?: string;
  @IsOptional() @IsUUID() projectId?: string;
}

class UpdateBriefDto {
  @IsOptional() @IsString() @MaxLength(200) title?: string;
  @IsOptional() @IsObject() payload?: object;
  @IsOptional() @IsString() serviceKey?: string;
  @IsOptional() @IsUUID() templateId?: string;
}

class AcceptBriefDto {
  @IsOptional() @IsBoolean() spawnTasks?: boolean;
  @IsOptional() @IsUUID() teamId?: string;
  @IsOptional() @IsUUID() assigneeId?: string;
  @IsOptional() @IsArray() @ArrayUnique() @IsUUID('4', { each: true }) memberIds?: string[];
}

class RejectBriefDto {
  @IsOptional() @IsString() @MaxLength(4000) reviewNote?: string;
}

class AssignBriefDto {
  @IsOptional() @IsUUID() assigneeId?: string;
  @IsOptional() @IsUUID() teamId?: string;
  @IsOptional() @IsArray() @ArrayUnique() @IsUUID('4', { each: true }) memberIds?: string[];
}

@ApiTags('briefs')
@ApiBearerAuth()
@UseGuards(PermissionsGuard)
@Controller('briefs')
export class BriefsController {
  constructor(private readonly service: BriefsService) {}

  @Get()
  @RequirePermissions(Permissions.BRIEF_READ)
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query('clientId') clientId?: string,
    @Query('status') status?: string,
  ) {
    return this.service.list(user, { clientId, status });
  }

  @Get('templates')
  @RequirePermissions(Permissions.BRIEF_READ)
  templates(@CurrentUser() user: AuthenticatedUser) {
    return this.service.templates(user);
  }

  @Get(':id')
  @RequirePermissions(Permissions.BRIEF_READ)
  get(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.get(user, id);
  }

  @Post()
  @RequirePermissions(Permissions.BRIEF_WRITE)
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateBriefDto) {
    return this.service.create(user, dto);
  }

  @Patch(':id')
  @RequirePermissions(Permissions.BRIEF_WRITE)
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateBriefDto,
  ) {
    return this.service.update(user, id, dto);
  }

  @Post(':id/submit')
  @RequirePermissions(Permissions.BRIEF_WRITE)
  submit(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.submit(user, id);
  }

  @Post(':id/review')
  @RequirePermissions(Permissions.BRIEF_APPROVE)
  startReview(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.startReview(user, id);
  }

  @Post(':id/reject')
  @RequirePermissions(Permissions.BRIEF_APPROVE)
  reject(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: RejectBriefDto,
  ) {
    return this.service.reject(user, id, body.reviewNote);
  }

  @Post(':id/accept')
  @RequirePermissions(Permissions.BRIEF_APPROVE)
  accept(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: AcceptBriefDto,
  ) {
    return this.service.accept(user, id, body ?? {});
  }

  @Post(':id/assign')
  @RequirePermissions(Permissions.BRIEF_APPROVE)
  assign(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: AssignBriefDto,
  ) {
    return this.service.assign(user, id, body ?? {});
  }
}

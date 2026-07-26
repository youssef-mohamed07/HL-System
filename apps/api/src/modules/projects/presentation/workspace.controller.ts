import {
  Body,
  Controller,
  Delete,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Permissions, type AuthenticatedUser } from '@hl/auth';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../../common/decorators/permissions.decorator';
import { PermissionsGuard } from '../../auth/presentation/guards/permissions.guard';
import { ProjectsService } from '../application/projects.service';
import {
  CreateProjectAdDto,
  CreateProjectLinkDto,
  CreateSocialPostDto,
  UpdateProjectAdDto,
  UpdateProjectLinkDto,
  UpdateSocialPostDto,
} from './dto/projects.dto';

@ApiTags('project-workspace')
@ApiBearerAuth()
@UseGuards(PermissionsGuard)
@Controller()
export class ProjectWorkspaceController {
  constructor(private readonly service: ProjectsService) {}

  @Post('project-links')
  @RequirePermissions(Permissions.PROJECT_WRITE)
  createLink(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateProjectLinkDto) {
    return this.service.createLink(user, dto);
  }

  @Patch('project-links/:id')
  @RequirePermissions(Permissions.PROJECT_WRITE)
  updateLink(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateProjectLinkDto,
  ) {
    return this.service.updateLink(user, id, dto);
  }

  @Delete('project-links/:id')
  @RequirePermissions(Permissions.PROJECT_WRITE)
  deleteLink(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.deleteLink(user, id);
  }

  @Post('social-posts')
  @RequirePermissions(Permissions.PROJECT_WRITE)
  createPost(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateSocialPostDto) {
    return this.service.createSocialPost(user, dto);
  }

  @Patch('social-posts/:id')
  @RequirePermissions(Permissions.PROJECT_WRITE)
  updatePost(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateSocialPostDto,
  ) {
    return this.service.updateSocialPost(user, id, dto);
  }

  @Delete('social-posts/:id')
  @RequirePermissions(Permissions.PROJECT_WRITE)
  deletePost(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.deleteSocialPost(user, id);
  }

  @Post('project-ads')
  @RequirePermissions(Permissions.PROJECT_WRITE)
  createAd(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateProjectAdDto) {
    return this.service.createAd(user, dto);
  }

  @Patch('project-ads/:id')
  @RequirePermissions(Permissions.PROJECT_WRITE)
  updateAd(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateProjectAdDto,
  ) {
    return this.service.updateAd(user, id, dto);
  }

  @Delete('project-ads/:id')
  @RequirePermissions(Permissions.PROJECT_WRITE)
  deleteAd(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.deleteAd(user, id);
  }
}

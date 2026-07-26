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
import { TeamMembersService } from '../application/team-members.service';
import {
  BulkTeamMemberIdsDto,
  CreateTeamMemberDto,
  TeamMemberListQueryDto,
  UpdateTeamMemberDto,
} from './dto/teams.dto';

@ApiTags('team-members')
@ApiBearerAuth()
@UseGuards(PermissionsGuard)
@Controller('team-members')
export class TeamMembersController {
  constructor(private readonly service: TeamMembersService) {}

  @Get()
  @RequirePermissions(Permissions.TEAM_READ)
  list(@CurrentUser() user: AuthenticatedUser, @Query() query: TeamMemberListQueryDto) {
    return this.service.list(user, query);
  }

  @Get(':id')
  @RequirePermissions(Permissions.TEAM_READ)
  get(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.get(user, id);
  }

  @Post()
  @RequirePermissions(Permissions.TEAM_WRITE)
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateTeamMemberDto) {
    return this.service.create(user, dto);
  }

  @Patch(':id')
  @RequirePermissions(Permissions.TEAM_WRITE)
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateTeamMemberDto,
  ) {
    return this.service.update(user, id, dto);
  }

  @Delete('bulk')
  @RequirePermissions(Permissions.TEAM_WRITE)
  bulkDelete(@CurrentUser() user: AuthenticatedUser, @Body() dto: BulkTeamMemberIdsDto) {
    return this.service.bulkDelete(user, dto.ids);
  }

  @Delete(':id')
  @RequirePermissions(Permissions.TEAM_WRITE)
  remove(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.bulkDelete(user, [id]);
  }
}

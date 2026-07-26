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
import { TeamsService } from '../application/teams.service';
import { BulkTeamIdsDto, CreateTeamDto, TeamListQueryDto, UpdateTeamDto } from './dto/teams.dto';

@ApiTags('teams')
@ApiBearerAuth()
@UseGuards(PermissionsGuard)
@Controller('teams')
export class TeamsController {
  constructor(private readonly service: TeamsService) {}

  @Get()
  @RequirePermissions(Permissions.TEAM_READ)
  list(@CurrentUser() user: AuthenticatedUser, @Query() query: TeamListQueryDto) {
    return this.service.list(user, query);
  }

  @Get(':id')
  @RequirePermissions(Permissions.TEAM_READ)
  get(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.get(user, id);
  }

  @Post()
  @RequirePermissions(Permissions.TEAM_WRITE)
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateTeamDto) {
    return this.service.create(user, dto);
  }

  @Patch(':id')
  @RequirePermissions(Permissions.TEAM_WRITE)
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateTeamDto,
  ) {
    return this.service.update(user, id, dto);
  }

  @Delete('bulk')
  @RequirePermissions(Permissions.TEAM_WRITE)
  bulkDelete(@CurrentUser() user: AuthenticatedUser, @Body() dto: BulkTeamIdsDto) {
    return this.service.bulkDelete(user, dto.ids);
  }

  @Delete(':id')
  @RequirePermissions(Permissions.TEAM_WRITE)
  remove(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.bulkDelete(user, [id]);
  }
}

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
import { BulkIdsDto } from '../../../common/dto/list-query.dto';
import { CrmService } from '../application/crm.service';
import { CreateMeetingDto, MeetingListQueryDto, UpdateMeetingDto } from './dto/crm.dto';

@ApiTags('crm-meetings')
@ApiBearerAuth()
@UseGuards(PermissionsGuard)
@Controller('crm/meetings')
export class CrmMeetingsController {
  constructor(private readonly service: CrmService) {}

  @Get()
  @RequirePermissions(Permissions.CRM_READ)
  list(@CurrentUser() user: AuthenticatedUser, @Query() query: MeetingListQueryDto) {
    return this.service.listMeetings(user, query);
  }

  @Get(':id')
  @RequirePermissions(Permissions.CRM_READ)
  get(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.getMeeting(user, id);
  }

  @Post()
  @RequirePermissions(Permissions.CRM_WRITE)
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateMeetingDto) {
    return this.service.createMeeting(user, dto);
  }

  @Patch(':id')
  @RequirePermissions(Permissions.CRM_WRITE)
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateMeetingDto,
  ) {
    return this.service.updateMeeting(user, id, dto);
  }

  @Delete('bulk')
  @RequirePermissions(Permissions.CRM_WRITE)
  bulkDelete(@CurrentUser() user: AuthenticatedUser, @Body() dto: BulkIdsDto) {
    return this.service.bulkDeleteMeetings(user, dto.ids);
  }

  @Delete(':id')
  @RequirePermissions(Permissions.CRM_WRITE)
  remove(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.bulkDeleteMeetings(user, [id]);
  }
}

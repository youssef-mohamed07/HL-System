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
import { IsDateString, IsOptional, IsUUID } from 'class-validator';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../../common/decorators/permissions.decorator';
import { PermissionsGuard } from '../../auth/presentation/guards/permissions.guard';
import { CalendarService } from '../application/calendar.service';
import {
  CalendarListQueryDto,
  CreateCalendarEventDto,
  CreateLeaveDto,
  ReviewLeaveDto,
  UpdateCalendarEventDto,
} from './dto/calendar.dto';

class CapacityQueryDto {
  @IsOptional() @IsDateString() from?: string;
  @IsOptional() @IsDateString() to?: string;
  @IsOptional() @IsUUID() teamId?: string;
}

@ApiTags('calendar')
@ApiBearerAuth()
@UseGuards(PermissionsGuard)
@Controller('calendar')
export class CalendarController {
  constructor(private readonly service: CalendarService) {}

  @Get()
  @RequirePermissions(Permissions.CALENDAR_READ)
  list(@CurrentUser() user: AuthenticatedUser, @Query() query: CalendarListQueryDto) {
    return this.service.list(user, query);
  }

  @Get('capacity')
  @RequirePermissions(Permissions.CALENDAR_READ)
  capacity(@CurrentUser() user: AuthenticatedUser, @Query() query: CapacityQueryDto) {
    return this.service.capacity(user, query);
  }

  @Get('availability')
  @RequirePermissions(Permissions.CALENDAR_READ)
  availability(@CurrentUser() user: AuthenticatedUser, @Query() query: CapacityQueryDto) {
    return this.service.availability(user, query);
  }

  @Get('conflicts')
  @RequirePermissions(Permissions.CALENDAR_READ)
  conflicts(@CurrentUser() user: AuthenticatedUser, @Query() query: CalendarListQueryDto) {
    return this.service.conflicts(user, query);
  }

  @Get('integrations')
  @RequirePermissions(Permissions.CALENDAR_READ)
  integrations(@CurrentUser() user: AuthenticatedUser) {
    return this.service.integrationStatus(user);
  }

  @Get('leave')
  @RequirePermissions(Permissions.LEAVE_READ)
  listLeave(@CurrentUser() user: AuthenticatedUser, @Query('status') status?: string) {
    return this.service.listLeave(user, { status });
  }

  @Post('leave')
  @RequirePermissions(Permissions.LEAVE_WRITE)
  leave(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateLeaveDto) {
    return this.service.createLeave(user, dto);
  }

  @Post('leave/:id/review')
  @RequirePermissions(Permissions.LEAVE_APPROVE)
  review(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: ReviewLeaveDto,
  ) {
    return this.service.reviewLeave(user, id, body.status);
  }

  @Post('events')
  @RequirePermissions(Permissions.CALENDAR_WRITE)
  createEvent(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateCalendarEventDto) {
    return this.service.createCustomEvent(user, dto);
  }

  @Patch('events/:id')
  @RequirePermissions(Permissions.CALENDAR_WRITE)
  updateEvent(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCalendarEventDto,
  ) {
    return this.service.updateCustomEvent(user, id, dto);
  }

  @Delete('events/:id')
  @RequirePermissions(Permissions.CALENDAR_WRITE)
  deleteEvent(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.deleteCustomEvent(user, id);
  }
}

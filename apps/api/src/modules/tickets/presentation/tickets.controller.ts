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
import { IsEnum, IsOptional, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../../common/decorators/permissions.decorator';
import { PermissionsGuard } from '../../auth/presentation/guards/permissions.guard';
import { TicketsService } from '../application/tickets.service';

const CATEGORIES = ['BUG', 'REVISION', 'BILLING', 'URGENT', 'GENERAL'] as const;
const PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'URGENT', 'CRITICAL'] as const;
const STATUSES = [
  'OPEN',
  'ASSIGNED',
  'IN_PROGRESS',
  'WAITING_ON_CLIENT',
  'RESOLVED',
  'CLOSED',
] as const;

class CreateTicketDto {
  @IsOptional()
  @IsUUID()
  clientId?: string;

  @IsString()
  @MinLength(2)
  @MaxLength(200)
  subject!: string;

  @IsOptional()
  @IsString()
  @MaxLength(8000)
  description?: string;

  @IsOptional()
  @IsEnum(CATEGORIES)
  category?: (typeof CATEGORIES)[number];

  @IsOptional()
  @IsEnum(PRIORITIES)
  priority?: (typeof PRIORITIES)[number];

  @IsOptional()
  @IsUUID()
  projectId?: string;

  @IsOptional()
  @IsUUID()
  assigneeId?: string;
}

class StatusDto {
  @IsEnum(STATUSES)
  status!: (typeof STATUSES)[number];

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  note?: string;
}

@ApiTags('tickets')
@ApiBearerAuth()
@UseGuards(PermissionsGuard)
@Controller('tickets')
export class TicketsController {
  constructor(private readonly service: TicketsService) {}

  @Get('meta')
  @RequirePermissions(Permissions.TICKET_READ)
  meta() {
    return this.service.meta();
  }

  @Get()
  @RequirePermissions(Permissions.TICKET_READ)
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query('status') status?: string,
    @Query('priority') priority?: string,
    @Query('category') category?: string,
    @Query('assigneeId') assigneeId?: string,
    @Query('overdue') overdue?: string,
  ) {
    return this.service.list(user, {
      status,
      priority,
      category,
      assigneeId,
      overdue: overdue === '1' || overdue === 'true',
    });
  }

  @Get(':id')
  @RequirePermissions(Permissions.TICKET_READ)
  get(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.get(user, id);
  }

  @Post()
  @RequirePermissions(Permissions.TICKET_WRITE)
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateTicketDto) {
    return this.service.create(user, dto);
  }

  @Post('ops/escalate-overdue')
  @RequirePermissions(Permissions.TICKET_ASSIGN)
  escalateOverdue(@CurrentUser() user: AuthenticatedUser) {
    return this.service.escalateOverdue(user);
  }

  @Post(':id/assign')
  @RequirePermissions(Permissions.TICKET_ASSIGN)
  assign(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: { assigneeId: string },
  ) {
    return this.service.assign(user, id, body.assigneeId);
  }

  @Post(':id/escalate')
  @RequirePermissions(Permissions.TICKET_ASSIGN)
  escalate(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body?: { note?: string },
  ) {
    return this.service.escalate(user, id, body?.note);
  }

  @Post(':id/convert-task')
  @RequirePermissions(Permissions.TICKET_WRITE)
  convert(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: { projectId: string },
  ) {
    return this.service.convertToTask(user, id, body.projectId);
  }

  @Patch(':id/status')
  @RequirePermissions(Permissions.TICKET_WRITE)
  status(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: StatusDto,
  ) {
    return this.service.updateStatus(user, id, body.status, body.note);
  }
}

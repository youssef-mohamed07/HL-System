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
import {
  IsArray,
  IsBoolean,
  IsDateString,
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import {
  RequireAnyPermission,
  RequirePermissions,
} from '../../../common/decorators/permissions.decorator';
import { PermissionsGuard } from '../../auth/presentation/guards/permissions.guard';
import { ReportsService } from '../application/reports.service';

class GenerateReportDto {
  @IsOptional()
  @IsUUID()
  clientId?: string;

  @IsOptional()
  @IsString()
  reportType?: string;

  @IsOptional()
  @IsEnum(['JSON', 'PPTX', 'CSV'] as const)
  format?: 'JSON' | 'PPTX' | 'CSV';

  @IsOptional()
  @IsDateString()
  from?: string;

  @IsOptional()
  @IsDateString()
  to?: string;
}

class CreateScheduleDto {
  @IsString()
  @MaxLength(160)
  name!: string;

  @IsString()
  reportType!: string;

  @IsOptional()
  @IsUUID()
  clientId?: string;

  @IsOptional()
  @IsEnum(['daily', 'weekly', 'monthly'] as const)
  cadence?: 'daily' | 'weekly' | 'monthly';

  @IsOptional()
  @IsString()
  cron?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  recipients?: string[];

  @IsOptional()
  @IsBoolean()
  enabled?: boolean;
}

class UpdateScheduleDto {
  @IsOptional()
  @IsString()
  @MaxLength(160)
  name?: string;

  @IsOptional()
  @IsString()
  reportType?: string;

  @IsOptional()
  @IsUUID()
  clientId?: string | null;

  @IsOptional()
  @IsEnum(['daily', 'weekly', 'monthly'] as const)
  cadence?: 'daily' | 'weekly' | 'monthly';

  @IsOptional()
  @IsString()
  cron?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  recipients?: string[];

  @IsOptional()
  @IsBoolean()
  enabled?: boolean;
}

@ApiTags('reports')
@ApiBearerAuth()
@UseGuards(PermissionsGuard)
@Controller('reports')
export class ReportsController {
  constructor(private readonly service: ReportsService) {}

  @Get('meta')
  @RequirePermissions(Permissions.REPORT_READ)
  meta(@CurrentUser() user: AuthenticatedUser) {
    return this.service.meta(user);
  }

  @Get('summary')
  @RequirePermissions(Permissions.REPORT_READ)
  summary(
    @CurrentUser() user: AuthenticatedUser,
    @Query('clientId') clientId?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    return this.service.summary(user, { clientId, from, to });
  }

  @Get('schedules')
  @RequirePermissions(Permissions.REPORT_WRITE)
  listSchedules(@CurrentUser() user: AuthenticatedUser) {
    return this.service.listSchedules(user);
  }

  @Post('schedules')
  @RequirePermissions(Permissions.REPORT_WRITE)
  createSchedule(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateScheduleDto) {
    return this.service.createSchedule(user, dto);
  }

  @Patch('schedules/:id')
  @RequirePermissions(Permissions.REPORT_WRITE)
  updateSchedule(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateScheduleDto,
  ) {
    return this.service.updateSchedule(user, id, dto);
  }

  @Delete('schedules/:id')
  @RequirePermissions(Permissions.REPORT_WRITE)
  deleteSchedule(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.deleteSchedule(user, id);
  }

  @Post('schedules/run-due')
  @RequirePermissions(Permissions.REPORT_WRITE)
  runDue(@CurrentUser() user: AuthenticatedUser) {
    return this.service.runDueSchedules(user);
  }

  @Post('schedules/:id/run')
  @RequireAnyPermission(Permissions.REPORT_WRITE, Permissions.REPORT_EXPORT)
  runSchedule(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.runSchedule(user, id);
  }

  @Get()
  @RequirePermissions(Permissions.REPORT_READ)
  list(@CurrentUser() user: AuthenticatedUser) {
    return this.service.listGenerated(user);
  }

  @Get(':id')
  @RequirePermissions(Permissions.REPORT_READ)
  get(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.getGenerated(user, id);
  }

  @Get(':id/download')
  @RequireAnyPermission(Permissions.REPORT_READ, Permissions.REPORT_EXPORT)
  download(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.download(user, id);
  }

  @Post('generate')
  @RequireAnyPermission(Permissions.REPORT_WRITE, Permissions.REPORT_EXPORT)
  generate(@CurrentUser() user: AuthenticatedUser, @Body() dto: GenerateReportDto) {
    return this.service.generate(user, dto);
  }
}

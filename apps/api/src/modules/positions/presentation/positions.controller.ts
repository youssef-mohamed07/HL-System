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
import { PositionsService } from '../application/positions.service';
import {
  BulkPositionIdsDto,
  CreatePositionDto,
  PositionListQueryDto,
  UpdatePositionDto,
} from './dto/positions.dto';

@ApiTags('positions')
@ApiBearerAuth()
@UseGuards(PermissionsGuard)
@Controller('positions')
export class PositionsController {
  constructor(private readonly service: PositionsService) {}

  @Get()
  @RequirePermissions(Permissions.POSITION_READ)
  list(@CurrentUser() user: AuthenticatedUser, @Query() query: PositionListQueryDto) {
    return this.service.list(user, query);
  }

  @Get(':id')
  @RequirePermissions(Permissions.POSITION_READ)
  get(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.get(user, id);
  }

  @Post()
  @RequirePermissions(Permissions.POSITION_WRITE)
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreatePositionDto) {
    return this.service.create(user, dto);
  }

  @Patch(':id')
  @RequirePermissions(Permissions.POSITION_WRITE)
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdatePositionDto,
  ) {
    return this.service.update(user, id, dto);
  }

  @Delete('bulk')
  @RequirePermissions(Permissions.POSITION_WRITE)
  bulkDelete(@CurrentUser() user: AuthenticatedUser, @Body() dto: BulkPositionIdsDto) {
    return this.service.bulkDelete(user, dto.ids);
  }

  @Delete(':id')
  @RequirePermissions(Permissions.POSITION_WRITE)
  remove(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.bulkDelete(user, [id]);
  }
}

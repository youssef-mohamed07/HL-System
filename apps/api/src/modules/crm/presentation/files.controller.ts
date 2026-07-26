import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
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
import { CreateFileDto, FileListQueryDto } from './dto/crm.dto';

@ApiTags('crm-files')
@ApiBearerAuth()
@UseGuards(PermissionsGuard)
@Controller('crm/files')
export class CrmFilesController {
  constructor(private readonly service: CrmService) {}

  @Get('folders/:clientId')
  @RequirePermissions(Permissions.CRM_READ)
  folders(
    @CurrentUser() user: AuthenticatedUser,
    @Param('clientId', ParseUUIDPipe) clientId: string,
  ) {
    return this.service.listFolders(user, clientId);
  }

  @Get()
  @RequirePermissions(Permissions.CRM_READ)
  list(@CurrentUser() user: AuthenticatedUser, @Query() query: FileListQueryDto) {
    return this.service.listFiles(user, query);
  }

  @Post()
  @RequirePermissions(Permissions.CRM_WRITE)
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateFileDto) {
    return this.service.createFile(user, dto);
  }

  @Delete('bulk')
  @RequirePermissions(Permissions.CRM_WRITE)
  bulkDelete(@CurrentUser() user: AuthenticatedUser, @Body() dto: BulkIdsDto) {
    return this.service.bulkDeleteFiles(user, dto.ids);
  }

  @Delete(':id')
  @RequirePermissions(Permissions.CRM_WRITE)
  remove(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.bulkDeleteFiles(user, [id]);
  }
}

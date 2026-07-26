import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiTags } from '@nestjs/swagger';
import { Permissions, type AuthenticatedUser } from '@hl/auth';
import { IsNumber, IsOptional, IsString, IsUUID, MinLength } from 'class-validator';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import {
  RequireAnyPermission,
  RequirePermissions,
} from '../../../common/decorators/permissions.decorator';
import { PermissionsGuard } from '../../auth/presentation/guards/permissions.guard';
import { FilesService } from '../application/files.service';

class RegisterFileDto {
  @IsOptional()
  @IsUUID()
  clientId?: string;

  @IsOptional()
  @IsUUID()
  folderId?: string;

  @IsString()
  @MinLength(1)
  fileName!: string;

  @IsString()
  @MinLength(1)
  mimeType!: string;

  @IsOptional()
  @IsNumber()
  sizeBytes?: number;

  @IsString()
  @MinLength(1)
  objectKey!: string;

  @IsOptional()
  @IsUUID()
  parentFileId?: string;
}

@ApiTags('files')
@ApiBearerAuth()
@UseGuards(PermissionsGuard)
@Controller('files')
export class FilesController {
  constructor(private readonly service: FilesService) {}

  @Get('meta')
  @RequirePermissions(Permissions.FILE_READ)
  meta() {
    return this.service.meta();
  }

  @Get('summary')
  @RequirePermissions(Permissions.FILE_READ)
  summary(@CurrentUser() user: AuthenticatedUser) {
    return this.service.summary(user);
  }

  @Get('folders')
  @RequirePermissions(Permissions.FILE_READ)
  folders(@CurrentUser() user: AuthenticatedUser, @Query('clientId') clientId?: string) {
    return this.service.listFolders(user, clientId);
  }

  @Get()
  @RequirePermissions(Permissions.FILE_READ)
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query('clientId') clientId?: string,
    @Query('folderId') folderId?: string,
    @Query('search') search?: string,
  ) {
    return this.service.listFiles(user, { clientId, folderId, search });
  }

  @Get(':id')
  @RequirePermissions(Permissions.FILE_READ)
  get(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.get(user, id);
  }

  @Post('register')
  @RequirePermissions(Permissions.FILE_WRITE)
  register(@CurrentUser() user: AuthenticatedUser, @Body() dto: RegisterFileDto) {
    return this.service.register(user, dto);
  }

  @Post('upload')
  @RequirePermissions(Permissions.FILE_WRITE)
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 80 * 1024 * 1024 } }))
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: { type: 'string', format: 'binary' },
        clientId: { type: 'string' },
        folderId: { type: 'string' },
        parentFileId: { type: 'string' },
      },
    },
  })
  upload(
    @CurrentUser() user: AuthenticatedUser,
    @UploadedFile()
    file?: {
      originalname: string;
      mimetype: string;
      buffer: Buffer;
    },
    @Body('clientId') clientId?: string,
    @Body('folderId') folderId?: string,
    @Body('parentFileId') parentFileId?: string,
  ) {
    if (!file?.buffer?.length) throw new BadRequestException('File is required');
    return this.service.upload(user, {
      clientId: clientId || undefined,
      folderId: folderId || undefined,
      parentFileId: parentFileId || undefined,
      fileName: file.originalname,
      mimeType: file.mimetype || 'application/octet-stream',
      buffer: file.buffer,
    });
  }

  @Post(':id/download-url')
  @RequirePermissions(Permissions.FILE_READ)
  downloadUrl(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.downloadUrl(user, id);
  }

  @Post(':id/share')
  @RequirePermissions(Permissions.FILE_READ)
  share(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.shareStub(user, id);
  }

  @Delete(':id')
  @RequireAnyPermission(Permissions.FILE_DELETE, Permissions.FILE_WRITE)
  remove(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.remove(user, id);
  }
}

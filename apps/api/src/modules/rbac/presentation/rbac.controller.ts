import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  Permissions,
  RoleAudience,
  type AuthenticatedUser,
  type RoleAudienceValue,
} from '@hl/auth';
import {
  ArrayUnique,
  IsArray,
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  MinLength,
} from 'class-validator';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import {
  RequireAnyPermission,
  RequirePermissions,
} from '../../../common/decorators/permissions.decorator';
import { PermissionsGuard } from '../../auth/presentation/guards/permissions.guard';
import { RbacService } from '../application/rbac.service';

class SetRolePermissionsDto {
  @IsArray()
  @ArrayUnique()
  @IsString({ each: true })
  permissionKeys!: string[];
}

class AssignUserDto {
  @IsUUID()
  userId!: string;
}

class SetUserRolesDto {
  @IsArray()
  @ArrayUnique()
  @IsUUID('4', { each: true })
  roleIds!: string[];
}

class CreateRoleDto {
  @IsString()
  @MinLength(2)
  name!: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsEnum(RoleAudience)
  audience!: RoleAudienceValue;

  @IsArray()
  @ArrayUnique()
  @IsString({ each: true })
  permissionKeys!: string[];

  @IsOptional()
  @IsUUID()
  duplicateFromRoleId?: string;
}

class UpdateRoleDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  name?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsEnum(RoleAudience)
  audience?: RoleAudienceValue;
}

class SetClientAccessDto {
  @IsArray()
  @ArrayUnique()
  @IsUUID('4', { each: true })
  clientIds!: string[];
}

@ApiTags('rbac')
@ApiBearerAuth()
@UseGuards(PermissionsGuard)
@Controller('rbac')
export class RbacController {
  constructor(private readonly rbac: RbacService) {}

  @Get('permissions')
  @RequirePermissions(Permissions.ROLE_READ)
  permissions() {
    return this.rbac.listPermissions();
  }

  @Get('roles')
  @RequirePermissions(Permissions.ROLE_READ)
  roles(@CurrentUser() user: AuthenticatedUser) {
    return this.rbac.listRoles(user);
  }

  @Post('roles')
  @RequireAnyPermission(Permissions.ROLE_WRITE, Permissions.PERMISSION_ASSIGN)
  createRole(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateRoleDto) {
    return this.rbac.createRole(user, dto);
  }

  @Patch('roles/:id')
  @RequirePermissions(Permissions.ROLE_WRITE)
  updateRole(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateRoleDto,
  ) {
    return this.rbac.updateRole(user, id, dto);
  }

  @Delete('roles/:id')
  @RequirePermissions(Permissions.ROLE_WRITE)
  deleteRole(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.rbac.deleteRole(user, id);
  }

  @Post('roles/:id/reset')
  @RequirePermissions(Permissions.PERMISSION_ASSIGN)
  resetRole(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.rbac.resetRole(user, id);
  }

  @Get('users')
  @RequireAnyPermission(Permissions.USER_READ, Permissions.ROLE_READ)
  users(@CurrentUser() user: AuthenticatedUser) {
    return this.rbac.listUsers(user);
  }

  @Put('roles/:id/permissions')
  @RequirePermissions(Permissions.PERMISSION_ASSIGN)
  setPermissions(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SetRolePermissionsDto,
  ) {
    return this.rbac.setRolePermissions(user, id, dto.permissionKeys);
  }

  @Get('roles/:id/users')
  @RequireAnyPermission(Permissions.ROLE_READ, Permissions.USER_READ)
  roleUsers(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.rbac.listRoleUsers(user, id);
  }

  @Post('roles/:id/users')
  @RequireAnyPermission(Permissions.USER_WRITE, Permissions.PERMISSION_ASSIGN)
  assignUser(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AssignUserDto,
  ) {
    return this.rbac.assignUserToRole(user, id, dto.userId);
  }

  @Delete('roles/:id/users/:userId')
  @RequireAnyPermission(Permissions.USER_WRITE, Permissions.PERMISSION_ASSIGN)
  removeUser(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('userId', ParseUUIDPipe) userId: string,
  ) {
    return this.rbac.removeUserFromRole(user, id, userId);
  }

  @Put('users/:userId/roles')
  @RequireAnyPermission(Permissions.USER_WRITE, Permissions.PERMISSION_ASSIGN)
  setUserRoles(
    @CurrentUser() user: AuthenticatedUser,
    @Param('userId', ParseUUIDPipe) userId: string,
    @Body() dto: SetUserRolesDto,
  ) {
    return this.rbac.setUserRoles(user, userId, dto.roleIds);
  }

  @Put('users/:userId/client-access')
  @RequireAnyPermission(Permissions.USER_WRITE, Permissions.PERMISSION_ASSIGN)
  setClientAccess(
    @CurrentUser() user: AuthenticatedUser,
    @Param('userId', ParseUUIDPipe) userId: string,
    @Body() dto: SetClientAccessDto,
  ) {
    return this.rbac.setUserClientAccess(user, userId, dto.clientIds);
  }
}

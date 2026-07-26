import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Max, Min, MinLength } from 'class-validator';
import { Permissions, type AuthenticatedUser } from '@hl/auth';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { RequireAnyPermission } from '../../../common/decorators/permissions.decorator';
import { PermissionsGuard } from '../../auth/presentation/guards/permissions.guard';
import { SearchService } from '../application/search.service';

class SearchQueryDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  q?: string;

  /** Comma-separated entity types */
  @IsOptional()
  @IsString()
  types?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(20)
  limit?: number;
}

@ApiTags('search')
@ApiBearerAuth()
@UseGuards(PermissionsGuard)
@Controller('search')
export class SearchController {
  constructor(private readonly service: SearchService) {}

  @Get('meta')
  @RequireAnyPermission(Permissions.PROJECT_READ, Permissions.CRM_READ, Permissions.FILE_READ)
  meta(@CurrentUser() user: AuthenticatedUser) {
    return this.service.meta(user);
  }

  @Get()
  @RequireAnyPermission(Permissions.PROJECT_READ, Permissions.CRM_READ, Permissions.FILE_READ)
  search(@CurrentUser() user: AuthenticatedUser, @Query() query: SearchQueryDto) {
    return this.service.search(user, {
      q: query.q ?? '',
      types: query.types,
      limit: query.limit,
    });
  }
}

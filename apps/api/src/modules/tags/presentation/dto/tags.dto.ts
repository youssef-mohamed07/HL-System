import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString, IsUUID, MinLength } from 'class-validator';
import { ListQueryDto } from '../../../../common/dto/list-query.dto';

export class TagListQueryDto extends ListQueryDto {}

export class CreateTagDto {
  @ApiProperty()
  @IsString()
  @MinLength(1)
  name!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  color?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;
}

export class UpdateTagDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(1)
  name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  color?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;
}

export class AssignTagDto {
  @ApiProperty()
  @IsUUID()
  tagId!: string;

  @ApiProperty({
    enum: [
      'CLIENT_WORKSPACE',
      'CLIENT',
      'COMPANY',
      'DEAL',
      'PROJECT',
      'TASK',
      'FILE',
      'DELIVERABLE',
      'USER',
      'TEAM',
      'BUSINESS_UNIT',
    ],
  })
  @IsEnum([
    'CLIENT_WORKSPACE',
    'CLIENT',
    'COMPANY',
    'DEAL',
    'PROJECT',
    'TASK',
    'FILE',
    'DELIVERABLE',
    'USER',
    'TEAM',
    'BUSINESS_UNIT',
  ])
  entityType!: string;

  @ApiProperty()
  @IsUUID()
  entityId!: string;
}

export class BulkTagIdsDto {
  @ApiProperty({ type: [String] })
  @IsUUID('4', { each: true })
  ids!: string[];
}

import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Min,
  MinLength,
} from 'class-validator';
import { ListQueryDto } from '../../../../common/dto/list-query.dto';

const ENTITY = [
  'CLIENT_WORKSPACE',
  'CLIENT',
  'COMPANY',
  'DEAL',
  'PROJECT',
  'TASK',
  'BRIEF',
  'USER',
  'TEAM',
  'BUSINESS_UNIT',
] as const;
const FIELD = ['TEXT', 'NUMBER', 'DATE', 'BOOLEAN', 'SELECT', 'MULTI_SELECT'] as const;

export class CustomFieldListQueryDto extends ListQueryDto {
  @ApiPropertyOptional({ enum: ENTITY })
  @IsOptional()
  @IsEnum(ENTITY)
  entityType?: (typeof ENTITY)[number];
}

export class CreateCustomFieldDto {
  @ApiProperty({ enum: ENTITY })
  @IsEnum(ENTITY)
  entityType!: (typeof ENTITY)[number];

  @ApiProperty()
  @IsString()
  @MinLength(2)
  name!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  key?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({ enum: FIELD })
  @IsEnum(FIELD)
  fieldType!: (typeof FIELD)[number];

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  options?: string[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isRequired?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(0)
  sortOrder?: number;

  @ApiPropertyOptional({ enum: ['ACTIVE', 'INACTIVE', 'ARCHIVED'] })
  @IsOptional()
  @IsEnum(['ACTIVE', 'INACTIVE', 'ARCHIVED'])
  status?: 'ACTIVE' | 'INACTIVE' | 'ARCHIVED';
}

export class UpdateCustomFieldDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(2)
  name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  options?: string[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isRequired?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(0)
  sortOrder?: number;

  @ApiPropertyOptional({ enum: ['ACTIVE', 'INACTIVE', 'ARCHIVED'] })
  @IsOptional()
  @IsEnum(['ACTIVE', 'INACTIVE', 'ARCHIVED'])
  status?: 'ACTIVE' | 'INACTIVE' | 'ARCHIVED';
}

export class SetCustomFieldValueDto {
  @ApiProperty()
  @IsUUID()
  definitionId!: string;

  @ApiProperty({ enum: ENTITY })
  @IsEnum(ENTITY)
  entityType!: (typeof ENTITY)[number];

  @ApiProperty()
  @IsUUID()
  entityId!: string;

  @ApiPropertyOptional()
  value?: unknown;
}

export class BulkCustomFieldIdsDto {
  @ApiProperty({ type: [String] })
  @IsUUID('4', { each: true })
  ids!: string[];
}

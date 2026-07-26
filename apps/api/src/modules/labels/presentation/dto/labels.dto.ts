import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString, IsUUID, MinLength } from 'class-validator';
import { ListQueryDto } from '../../../../common/dto/list-query.dto';

export class LabelListQueryDto extends ListQueryDto {}

export class CreateLabelDto {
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

export class UpdateLabelDto {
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

export class AssignLabelDto {
  @ApiProperty()
  @IsUUID()
  labelId!: string;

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

export class BulkLabelIdsDto {
  @ApiProperty({ type: [String] })
  @IsUUID('4', { each: true })
  ids!: string[];
}

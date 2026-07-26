import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Min,
  MinLength,
} from 'class-validator';
import { Type } from 'class-transformer';

export class CreateTenantDto {
  @ApiProperty({ example: 'northstar' })
  @IsString()
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  slug!: string;

  @ApiProperty({ example: 'Northstar Agency' })
  @IsString()
  @MinLength(2)
  name!: string;

  @ApiPropertyOptional({ example: 'starter' })
  @IsOptional()
  @IsString()
  planCode?: string;
}

export class UpdateTenantStatusDto {
  @ApiProperty({ enum: ['ACTIVE', 'SUSPENDED', 'TRIAL', 'CANCELLED'] })
  @IsEnum(['ACTIVE', 'SUSPENDED', 'TRIAL', 'CANCELLED'])
  status!: 'ACTIVE' | 'SUSPENDED' | 'TRIAL' | 'CANCELLED';
}

export class UpdateTenantDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(2)
  name?: string;

  @ApiPropertyOptional({ enum: ['ACTIVE', 'SUSPENDED', 'TRIAL', 'CANCELLED'] })
  @IsOptional()
  @IsEnum(['ACTIVE', 'SUSPENDED', 'TRIAL', 'CANCELLED'])
  status?: 'ACTIVE' | 'SUSPENDED' | 'TRIAL' | 'CANCELLED';

  @ApiPropertyOptional({ example: 'growth' })
  @IsOptional()
  @IsString()
  planCode?: string;
}

export class UpdateSubscriptionDto {
  @ApiPropertyOptional({ enum: ['ACTIVE', 'PAST_DUE', 'CANCELLED', 'TRIALING'] })
  @IsOptional()
  @IsEnum(['ACTIVE', 'PAST_DUE', 'CANCELLED', 'TRIALING'])
  status?: 'ACTIVE' | 'PAST_DUE' | 'CANCELLED' | 'TRIALING';

  @ApiPropertyOptional({ example: 'growth' })
  @IsOptional()
  @IsString()
  planCode?: string;

  @ApiPropertyOptional({ description: 'Extend current period by N days from now' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  extendDays?: number;
}

export class CreatePlanDto {
  @ApiProperty({ example: 'pro' })
  @IsString()
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  code!: string;

  @ApiProperty({ example: 'Pro' })
  @IsString()
  @MinLength(2)
  name!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ example: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  maxUsers?: number;

  @ApiPropertyOptional({ example: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  maxStorageGb?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class UpdatePlanDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(2)
  name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  maxUsers?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  maxStorageGb?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class UpdateUserStatusDto {
  @ApiProperty()
  @IsBoolean()
  isActive!: boolean;
}

import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsDateString,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  Min,
  MinLength,
} from 'class-validator';
import { Transform, Type } from 'class-transformer';
import { ListQueryDto, BulkIdsDto } from '../../../../common/dto/list-query.dto';
import {
  CrmClientStatus,
  CrmPriority,
  CrmActivityType,
  CrmContractStatus,
  CrmMeetingOutcome,
} from '@hl/shared';

function toBool(value: unknown): boolean | undefined {
  if (value === undefined || value === null || value === '') return undefined;
  if (typeof value === 'boolean') return value;
  if (value === 'true' || value === '1') return true;
  if (value === 'false' || value === '0') return false;
  return undefined;
}

const CLIENT_STATUSES = Object.values(CrmClientStatus);
const PRIORITIES = Object.values(CrmPriority);
const ACTIVITY_TYPES = Object.values(CrmActivityType);
const CONTRACT_STATUSES = Object.values(CrmContractStatus);
const MEETING_OUTCOMES = Object.values(CrmMeetingOutcome);

export class CursorQueryDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  cursor?: string;

  @ApiPropertyOptional({ default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 20;
}

export class ClientListQueryDto extends ListQueryDto {
  @ApiPropertyOptional({ enum: PRIORITIES })
  @IsOptional()
  @IsEnum(PRIORITIES)
  priority?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  source?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  accountManagerId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  businessUnitId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  tenantServiceId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  country?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  city?: string;
}

export class CreateClientDto {
  @ApiProperty() @IsString() @MinLength(1) name!: string;
  @ApiPropertyOptional() @IsOptional() @IsString() companyName?: string;
  @ApiPropertyOptional() @IsOptional() @IsUUID() companyId?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() logoUrl?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() industry?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() website?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() email?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() phone?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() mobile?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() country?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() city?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() timezone?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() taxNumber?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() commercialRegistration?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() address?: string;
  @ApiPropertyOptional({ enum: CLIENT_STATUSES })
  @IsOptional()
  @IsEnum(CLIENT_STATUSES)
  status?: string;
  @ApiPropertyOptional({ enum: PRIORITIES }) @IsOptional() @IsEnum(PRIORITIES) priority?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() source?: string;
  @ApiPropertyOptional() @IsOptional() @IsUUID() accountManagerId?: string;
  @ApiPropertyOptional() @IsOptional() @IsUUID() businessUnitId?: string;
  @ApiPropertyOptional() @IsOptional() @IsUUID() tenantServiceId?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() notes?: string;
  @ApiPropertyOptional() @IsOptional() @IsUUID() workspaceId?: string;
  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsUUID('4', { each: true })
  tagIds?: string[];
  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsUUID('4', { each: true })
  labelIds?: string[];
}

export class UpdateClientDto {
  @ApiPropertyOptional() @IsOptional() @IsString() @MinLength(1) name?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() companyName?: string;
  @ApiPropertyOptional() @IsOptional() @IsUUID() companyId?: string | null;
  @ApiPropertyOptional() @IsOptional() @IsString() logoUrl?: string | null;
  @ApiPropertyOptional() @IsOptional() @IsString() industry?: string | null;
  @ApiPropertyOptional() @IsOptional() @IsString() website?: string | null;
  @ApiPropertyOptional() @IsOptional() @IsString() email?: string | null;
  @ApiPropertyOptional() @IsOptional() @IsString() phone?: string | null;
  @ApiPropertyOptional() @IsOptional() @IsString() mobile?: string | null;
  @ApiPropertyOptional() @IsOptional() @IsString() country?: string | null;
  @ApiPropertyOptional() @IsOptional() @IsString() city?: string | null;
  @ApiPropertyOptional() @IsOptional() @IsString() timezone?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() taxNumber?: string | null;
  @ApiPropertyOptional() @IsOptional() @IsString() commercialRegistration?: string | null;
  @ApiPropertyOptional() @IsOptional() @IsString() address?: string | null;
  @ApiPropertyOptional({ enum: CLIENT_STATUSES })
  @IsOptional()
  @IsEnum(CLIENT_STATUSES)
  status?: string;
  @ApiPropertyOptional({ enum: PRIORITIES }) @IsOptional() @IsEnum(PRIORITIES) priority?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() source?: string | null;
  @ApiPropertyOptional() @IsOptional() @IsUUID() accountManagerId?: string | null;
  @ApiPropertyOptional() @IsOptional() @IsUUID() businessUnitId?: string | null;
  @ApiPropertyOptional() @IsOptional() @IsUUID() tenantServiceId?: string | null;
  @ApiPropertyOptional() @IsOptional() @IsString() notes?: string | null;
  @ApiPropertyOptional() @IsOptional() @IsUUID() workspaceId?: string | null;
  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsUUID('4', { each: true })
  tagIds?: string[];
  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsUUID('4', { each: true })
  labelIds?: string[];
}

export class RestoreIdsDto extends BulkIdsDto {}

export class CreateCompanyDto {
  @ApiProperty() @IsString() @MinLength(1) name!: string;
  @ApiPropertyOptional() @IsOptional() @IsString() website?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() industry?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() email?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() phone?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() country?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() city?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() address?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() taxNumber?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() notes?: string;
}

export class UpdateCompanyDto {
  @ApiPropertyOptional() @IsOptional() @IsString() @MinLength(1) name?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() website?: string | null;
  @ApiPropertyOptional() @IsOptional() @IsString() industry?: string | null;
  @ApiPropertyOptional() @IsOptional() @IsString() email?: string | null;
  @ApiPropertyOptional() @IsOptional() @IsString() phone?: string | null;
  @ApiPropertyOptional() @IsOptional() @IsString() country?: string | null;
  @ApiPropertyOptional() @IsOptional() @IsString() city?: string | null;
  @ApiPropertyOptional() @IsOptional() @IsString() address?: string | null;
  @ApiPropertyOptional() @IsOptional() @IsString() taxNumber?: string | null;
  @ApiPropertyOptional() @IsOptional() @IsString() notes?: string | null;
}

export class ContactListQueryDto extends ListQueryDto {
  @ApiPropertyOptional() @IsOptional() @IsUUID() clientId?: string;
}

export class CreateContactDto {
  @ApiProperty() @IsUUID() clientId!: string;
  @ApiProperty() @IsString() @MinLength(1) firstName!: string;
  @ApiProperty() @IsString() @MinLength(1) lastName!: string;
  @ApiPropertyOptional() @IsOptional() @IsString() jobTitle?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() email?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() phone?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() whatsapp?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() linkedIn?: string;
  @ApiPropertyOptional() @IsOptional() @IsDateString() birthday?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() notes?: string;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() isPrimary?: boolean;
}

export class UpdateContactDto {
  @ApiPropertyOptional() @IsOptional() @IsString() firstName?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() lastName?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() jobTitle?: string | null;
  @ApiPropertyOptional() @IsOptional() @IsString() email?: string | null;
  @ApiPropertyOptional() @IsOptional() @IsString() phone?: string | null;
  @ApiPropertyOptional() @IsOptional() @IsString() whatsapp?: string | null;
  @ApiPropertyOptional() @IsOptional() @IsString() linkedIn?: string | null;
  @ApiPropertyOptional() @IsOptional() @IsDateString() birthday?: string | null;
  @ApiPropertyOptional() @IsOptional() @IsString() notes?: string | null;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() isPrimary?: boolean;
}

export class DealListQueryDto extends ListQueryDto {
  @ApiPropertyOptional() @IsOptional() @IsUUID() clientId?: string;
  @ApiPropertyOptional() @IsOptional() @IsUUID() stageId?: string;
  @ApiPropertyOptional() @IsOptional() @IsUUID() ownerId?: string;
}

export class CreateDealDto {
  @ApiProperty() @IsUUID() clientId!: string;
  @ApiProperty() @IsUUID() stageId!: string;
  @ApiProperty() @IsString() @MinLength(1) title!: string;
  @ApiPropertyOptional() @IsOptional() @IsNumber() amount?: number;
  @ApiPropertyOptional() @IsOptional() @IsString() currency?: string;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(0) @Max(100) probability?: number;
  @ApiPropertyOptional() @IsOptional() @IsDateString() expectedCloseDate?: string;
  @ApiPropertyOptional() @IsOptional() @IsUUID() ownerId?: string;
  @ApiPropertyOptional() @IsOptional() @IsInt() sortOrder?: number;
  @ApiPropertyOptional() @IsOptional() @IsString() notes?: string;
}

export class UpdateDealDto {
  @ApiPropertyOptional() @IsOptional() @IsString() title?: string;
  @ApiPropertyOptional() @IsOptional() @IsUUID() stageId?: string;
  @ApiPropertyOptional() @IsOptional() @IsNumber() amount?: number;
  @ApiPropertyOptional() @IsOptional() @IsString() currency?: string;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(0) @Max(100) probability?: number;
  @ApiPropertyOptional() @IsOptional() @IsDateString() expectedCloseDate?: string | null;
  @ApiPropertyOptional() @IsOptional() @IsUUID() ownerId?: string | null;
  @ApiPropertyOptional() @IsOptional() @IsInt() sortOrder?: number;
  @ApiPropertyOptional() @IsOptional() @IsString() notes?: string | null;
}

export class MoveDealDto {
  @ApiProperty() @IsUUID() stageId!: string;
  @ApiPropertyOptional() @IsOptional() @IsInt() sortOrder?: number;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(0) @Max(100) probability?: number;
}

export class ActivityListQueryDto extends ListQueryDto {
  @ApiPropertyOptional() @IsOptional() @IsUUID() clientId?: string;
  @ApiPropertyOptional({ enum: ACTIVITY_TYPES })
  @IsOptional()
  @IsEnum(ACTIVITY_TYPES)
  type?: string;
}

export class CreateActivityDto {
  @ApiProperty() @IsUUID() clientId!: string;
  @ApiPropertyOptional() @IsOptional() @IsUUID() dealId?: string;
  @ApiProperty({ enum: ACTIVITY_TYPES }) @IsEnum(ACTIVITY_TYPES) type!: string;
  @ApiProperty() @IsString() @MinLength(1) title!: string;
  @ApiPropertyOptional() @IsOptional() @IsString() body?: string;
  @ApiPropertyOptional() @IsOptional() metadata?: Record<string, unknown>;
  @ApiPropertyOptional() @IsOptional() @IsDateString() occurredAt?: string;
}

export class MeetingListQueryDto extends ListQueryDto {
  @ApiPropertyOptional() @IsOptional() @IsUUID() clientId?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @Transform(({ value }) => toBool(value))
  @IsBoolean()
  upcoming?: boolean;
}

const CONFERENCE_PROVIDERS = ['ZOOM', 'GOOGLE_MEET', 'TEAMS', 'NONE'] as const;

export class CreateMeetingDto {
  @ApiProperty() @IsUUID() clientId!: string;
  @ApiPropertyOptional() @IsOptional() @IsUUID() projectId?: string;
  @ApiProperty() @IsString() @MinLength(1) title!: string;
  @ApiProperty() @IsDateString() startsAt!: string;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(5) durationMin?: number;
  @ApiPropertyOptional() @IsOptional() @IsString() notes?: string;
  @ApiPropertyOptional() @IsOptional() @IsDateString() followUpAt?: string;
  @ApiPropertyOptional({ enum: MEETING_OUTCOMES })
  @IsOptional()
  @IsEnum(MEETING_OUTCOMES)
  outcome?: string;
  /** Internal team invitees */
  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsUUID('4', { each: true })
  attendeeIds?: string[];
  /** Client contacts to invite */
  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsUUID('4', { each: true })
  contactIds?: string[];
  @ApiPropertyOptional({ enum: CONFERENCE_PROVIDERS })
  @IsOptional()
  @IsEnum(CONFERENCE_PROVIDERS)
  conferenceProvider?: (typeof CONFERENCE_PROVIDERS)[number];
  @ApiPropertyOptional() @IsOptional() @IsString() conferenceUrl?: string;
}

export class UpdateMeetingDto {
  @ApiPropertyOptional() @IsOptional() @IsString() title?: string;
  @ApiPropertyOptional() @IsOptional() @IsUUID() projectId?: string | null;
  @ApiPropertyOptional() @IsOptional() @IsDateString() startsAt?: string;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(5) durationMin?: number;
  @ApiPropertyOptional() @IsOptional() @IsString() notes?: string | null;
  @ApiPropertyOptional() @IsOptional() @IsDateString() followUpAt?: string | null;
  @ApiPropertyOptional({ enum: MEETING_OUTCOMES })
  @IsOptional()
  @IsEnum(MEETING_OUTCOMES)
  outcome?: string;
  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsUUID('4', { each: true })
  attendeeIds?: string[];
  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsUUID('4', { each: true })
  contactIds?: string[];
  @ApiPropertyOptional({ enum: CONFERENCE_PROVIDERS })
  @IsOptional()
  @IsEnum(CONFERENCE_PROVIDERS)
  conferenceProvider?: (typeof CONFERENCE_PROVIDERS)[number] | null;
  @ApiPropertyOptional() @IsOptional() @IsString() conferenceUrl?: string | null;
}

export class NoteListQueryDto extends ListQueryDto {
  @ApiPropertyOptional() @IsOptional() @IsUUID() clientId?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @Transform(({ value }) => toBool(value))
  @IsBoolean()
  pinned?: boolean;
}

export class CreateNoteDto {
  @ApiProperty() @IsUUID() clientId!: string;
  @ApiPropertyOptional() @IsOptional() @IsString() title?: string;
  @ApiProperty() @IsString() @MinLength(1) body!: string;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() isPinned?: boolean;
  @ApiPropertyOptional() @IsOptional() mentions?: unknown[];
  @ApiPropertyOptional() @IsOptional() attachments?: unknown[];
}

export class UpdateNoteDto {
  @ApiPropertyOptional() @IsOptional() @IsString() title?: string | null;
  @ApiPropertyOptional() @IsOptional() @IsString() body?: string;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() isPinned?: boolean;
  @ApiPropertyOptional() @IsOptional() mentions?: unknown[];
  @ApiPropertyOptional() @IsOptional() attachments?: unknown[];
}

export class FileListQueryDto extends ListQueryDto {
  @ApiPropertyOptional() @IsOptional() @IsUUID() clientId?: string;
  @ApiPropertyOptional() @IsOptional() @IsUUID() folderId?: string;
}

export class CreateFileDto {
  @ApiProperty() @IsUUID() clientId!: string;
  @ApiPropertyOptional() @IsOptional() @IsUUID() folderId?: string;
  @ApiProperty() @IsString() fileName!: string;
  @ApiProperty() @IsString() mimeType!: string;
  @ApiPropertyOptional() @IsOptional() @IsNumber() sizeBytes?: number;
  @ApiProperty() @IsString() objectKey!: string;
  @ApiPropertyOptional() @IsOptional() @IsUUID() parentFileId?: string;
}

export class ContractListQueryDto extends ListQueryDto {
  @ApiPropertyOptional() @IsOptional() @IsUUID() clientId?: string;
}

export class CreateContractDto {
  @ApiProperty() @IsUUID() clientId!: string;
  @ApiProperty() @IsString() @MinLength(1) contractNumber!: string;
  @ApiPropertyOptional() @IsOptional() @IsString() title?: string;
  @ApiPropertyOptional() @IsOptional() @IsDateString() startDate?: string;
  @ApiPropertyOptional() @IsOptional() @IsDateString() endDate?: string;
  @ApiPropertyOptional() @IsOptional() @IsDateString() renewalDate?: string;
  @ApiPropertyOptional({ enum: CONTRACT_STATUSES })
  @IsOptional()
  @IsEnum(CONTRACT_STATUSES)
  status?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() signedFileKey?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() notes?: string;
}

export class UpdateContractDto {
  @ApiPropertyOptional() @IsOptional() @IsString() title?: string | null;
  @ApiPropertyOptional() @IsOptional() @IsDateString() startDate?: string | null;
  @ApiPropertyOptional() @IsOptional() @IsDateString() endDate?: string | null;
  @ApiPropertyOptional() @IsOptional() @IsDateString() renewalDate?: string | null;
  @ApiPropertyOptional({ enum: CONTRACT_STATUSES })
  @IsOptional()
  @IsEnum(CONTRACT_STATUSES)
  status?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() signedFileKey?: string | null;
  @ApiPropertyOptional() @IsOptional() @IsString() notes?: string | null;
}

export { BulkIdsDto };

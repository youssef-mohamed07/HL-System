import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Permissions, type AuthenticatedUser } from '@hl/auth';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsDateString,
  IsEnum,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../../common/decorators/permissions.decorator';
import { PermissionsGuard } from '../../auth/presentation/guards/permissions.guard';
import { InvoicesService } from '../application/invoices.service';

class LineItemDto {
  @IsString() description!: string;
  @IsOptional() @IsNumber() quantity?: number;
  @IsOptional() @IsNumber() unitPrice?: number;
}

class CreateInvoiceDto {
  @IsUUID() clientId!: string;
  @IsOptional() @IsUUID() projectId?: string;
  @IsOptional() @IsString() number?: string;
  @IsOptional() @IsString() currency?: string;
  @IsOptional() @IsDateString() dueDate?: string;
  @IsOptional() @IsString() notes?: string;
  @IsOptional() @IsObject() details?: Record<string, unknown>;
  @IsOptional() @IsBoolean() saveLogoAsDefault?: boolean;
  @IsArray() @ValidateNested({ each: true }) @Type(() => LineItemDto) lineItems!: LineItemDto[];
}

class MarkPaidDto {
  @IsOptional()
  @IsEnum(['BANK_TRANSFER', 'CARD', 'CASH', 'OTHER'] as const)
  method?: 'BANK_TRANSFER' | 'CARD' | 'CASH' | 'OTHER';

  @IsOptional()
  @IsString()
  @MaxLength(120)
  reference?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;
}

class VoidDto {
  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
}

@ApiTags('invoices')
@ApiBearerAuth()
@UseGuards(PermissionsGuard)
@Controller('invoices')
export class InvoicesController {
  constructor(private readonly service: InvoicesService) {}

  @Get()
  @RequirePermissions(Permissions.INVOICE_READ)
  list(@CurrentUser() user: AuthenticatedUser, @Query('clientId') clientId?: string) {
    return this.service.list(user, clientId);
  }

  @Get(':id')
  @RequirePermissions(Permissions.INVOICE_READ)
  get(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.get(user, id);
  }

  @Get(':id/pdf')
  @RequirePermissions(Permissions.INVOICE_READ)
  pdf(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.pdf(user, id);
  }

  @Post()
  @RequirePermissions(Permissions.INVOICE_WRITE)
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateInvoiceDto) {
    return this.service.create(user, dto);
  }

  @Post(':id/send')
  @RequirePermissions(Permissions.INVOICE_WRITE)
  send(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.send(user, id);
  }

  @Post(':id/paid')
  @RequirePermissions(Permissions.INVOICE_WRITE)
  paid(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: MarkPaidDto,
  ) {
    return this.service.markPaid(user, id, dto);
  }

  @Post(':id/void')
  @RequirePermissions(Permissions.INVOICE_WRITE)
  voidInvoice(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: VoidDto,
  ) {
    return this.service.void(user, id, dto.reason);
  }
}

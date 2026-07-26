import { Controller, Get, Param, ParseUUIDPipe, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Permissions, type AuthenticatedUser } from '@hl/auth';
import { IsOptional, IsUUID } from 'class-validator';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import {
  RequireAnyPermission,
  RequirePermissions,
} from '../../../common/decorators/permissions.decorator';
import { PermissionsGuard } from '../../auth/presentation/guards/permissions.guard';
import { FinanceService } from '../application/finance.service';

class SummaryQuery {
  @IsOptional()
  @IsUUID()
  clientId?: string;
}

@ApiTags('finance')
@ApiBearerAuth()
@UseGuards(PermissionsGuard)
@Controller('finance')
export class FinanceController {
  constructor(private readonly service: FinanceService) {}

  @Get('meta')
  @RequireAnyPermission(Permissions.FINANCE_READ, Permissions.INVOICE_READ)
  meta() {
    return this.service.meta();
  }

  @Get('invoice-defaults')
  @RequireAnyPermission(
    Permissions.FINANCE_READ,
    Permissions.INVOICE_READ,
    Permissions.INVOICE_WRITE,
  )
  invoiceDefaults(@CurrentUser() user: AuthenticatedUser) {
    return this.service.invoiceDefaults(user);
  }

  @Get('summary')
  @RequireAnyPermission(Permissions.FINANCE_READ, Permissions.INVOICE_READ)
  summary(@CurrentUser() user: AuthenticatedUser, @Query() query: SummaryQuery) {
    return this.service.summary(user, query.clientId);
  }

  @Get('clients/:clientId/statement')
  @RequireAnyPermission(Permissions.FINANCE_READ, Permissions.INVOICE_READ)
  statement(
    @CurrentUser() user: AuthenticatedUser,
    @Param('clientId', ParseUUIDPipe) clientId: string,
  ) {
    return this.service.statement(user, clientId);
  }

  @Post('sync-overdue')
  @RequireAnyPermission(Permissions.FINANCE_WRITE, Permissions.INVOICE_WRITE)
  syncOverdue(@CurrentUser() user: AuthenticatedUser) {
    return this.service.syncOverdue(user);
  }
}

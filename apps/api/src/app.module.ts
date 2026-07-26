import './load-env';
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { loadApiEnv } from '@hl/config';
import { InfrastructureModule } from './infrastructure/infrastructure.module';
import { HealthModule } from './modules/health/health.module';
import { AuthModule } from './modules/auth/auth.module';
import { UsersModule } from './modules/users/users.module';
import { TenantsModule } from './modules/tenants/tenants.module';
import { RbacModule } from './modules/rbac/rbac.module';
import { PlatformModule } from './modules/platform/platform.module';
import { StorageModule } from './modules/storage/storage.module';
import { RealtimeModule } from './infrastructure/realtime/realtime.module';
import { JwtAuthGuard } from './modules/auth/presentation/guards/jwt-auth.guard';
import { BusinessUnitsModule } from './modules/business-units/business-units.module';
import { DepartmentsModule } from './modules/departments/departments.module';
import { PositionsModule } from './modules/positions/positions.module';
import { TeamsModule } from './modules/teams/teams.module';
import { ServicesModule } from './modules/services/services.module';
import { ClientWorkspacesModule } from './modules/client-workspaces/client-workspaces.module';
import { TagsModule } from './modules/tags/tags.module';
import { LabelsModule } from './modules/labels/labels.module';
import { CustomFieldsModule } from './modules/custom-fields/custom-fields.module';
import { CrmModule } from './modules/crm/crm.module';
import { ProjectsModule } from './modules/projects/projects.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { CalendarModule } from './modules/calendar/calendar.module';
import { BriefsModule } from './modules/briefs/briefs.module';
import { TicketsModule } from './modules/tickets/tickets.module';
import { InvoicesModule } from './modules/invoices/invoices.module';
import { MessagingModule } from './modules/messaging/messaging.module';
import { ApprovalsModule } from './modules/approvals/approvals.module';
import { ReportsModule } from './modules/reports/reports.module';
import { IntegrationsModule } from './modules/integrations/integrations.module';
import { ContentModule } from './modules/content/content.module';
import { PortalModule } from './modules/portal/portal.module';
import { FinanceModule } from './modules/finance/finance.module';
import { FilesModule } from './modules/files/files.module';
import { SearchModule } from './modules/search/search.module';
import { ActivityModule } from './modules/activity/activity.module';
import { BrandingModule } from './modules/branding/branding.module';
import { WebsitesModule } from './modules/websites/websites.module';

const env = loadApiEnv();

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      ignoreEnvFile: false,
      envFilePath: ['.env', '../../.env'],
    }),
    ThrottlerModule.forRoot([
      {
        ttl: env.THROTTLE_TTL_MS,
        limit: env.THROTTLE_LIMIT,
      },
    ]),
    InfrastructureModule,
    HealthModule,
    AuthModule,
    UsersModule,
    TenantsModule,
    RbacModule,
    PlatformModule,
    StorageModule,
    RealtimeModule,
    BusinessUnitsModule,
    DepartmentsModule,
    PositionsModule,
    TeamsModule,
    ServicesModule,
    ClientWorkspacesModule,
    TagsModule,
    LabelsModule,
    CustomFieldsModule,
    CrmModule,
    ProjectsModule,
    NotificationsModule,
    CalendarModule,
    BriefsModule,
    TicketsModule,
    InvoicesModule,
    MessagingModule,
    ApprovalsModule,
    ReportsModule,
    IntegrationsModule,
    ContentModule,
    PortalModule,
    FinanceModule,
    FilesModule,
    SearchModule,
    ActivityModule,
    BrandingModule,
    WebsitesModule,
  ],
  providers: [
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
  ],
})
export class AppModule {}

import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { CrmService } from './application/crm.service';
import { CrmRepository } from './infrastructure/crm.repository';
import { CrmActivityService } from './shared/crm-activity.service';
import { CrmClientsController } from './presentation/clients.controller';
import { CrmCompaniesController } from './presentation/companies.controller';
import { CrmContactsController } from './presentation/contacts.controller';
import { CrmDealsController } from './presentation/deals.controller';
import { CrmPipelineController } from './presentation/pipeline.controller';
import { CrmActivitiesController } from './presentation/activities.controller';
import { CrmMeetingsController } from './presentation/meetings.controller';
import { CrmNotesController } from './presentation/notes.controller';
import { CrmFilesController } from './presentation/files.controller';
import { CrmContractsController } from './presentation/contracts.controller';
import { CrmDashboardController } from './presentation/dashboard.controller';

@Module({
  imports: [AuthModule],
  controllers: [
    CrmClientsController,
    CrmCompaniesController,
    CrmContactsController,
    CrmDealsController,
    CrmPipelineController,
    CrmActivitiesController,
    CrmMeetingsController,
    CrmNotesController,
    CrmFilesController,
    CrmContractsController,
    CrmDashboardController,
  ],
  providers: [CrmService, CrmRepository, CrmActivityService],
  exports: [CrmService],
})
export class CrmModule {}

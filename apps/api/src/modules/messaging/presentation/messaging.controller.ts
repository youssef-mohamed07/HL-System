import { Body, Controller, Get, Param, ParseUUIDPipe, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Permissions, type AuthenticatedUser } from '@hl/auth';
import { IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../../common/decorators/permissions.decorator';
import { PermissionsGuard } from '../../auth/presentation/guards/permissions.guard';
import { MessagingService } from '../application/messaging.service';

@ApiTags('messaging')
@ApiBearerAuth()
@UseGuards(PermissionsGuard)
@Controller('messaging')
export class MessagingController {
  constructor(private readonly service: MessagingService) {}

  @Get('conversations')
  @RequirePermissions(Permissions.MESSAGE_READ)
  list(@CurrentUser() user: AuthenticatedUser) {
    return this.service.listConversations(user);
  }

  @Post('conversations')
  @RequirePermissions(Permissions.MESSAGE_WRITE)
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: { clientId: string; subject?: string; staffUserId?: string },
  ) {
    return this.service.createConversation(user, body);
  }

  @Get('conversations/:id/messages')
  @RequirePermissions(Permissions.MESSAGE_READ)
  messages(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.listMessages(user, id);
  }

  @Post('conversations/:id/messages')
  @RequirePermissions(Permissions.MESSAGE_WRITE)
  post(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: { body: string },
  ) {
    return this.service.postMessage(user, id, body.body);
  }
}

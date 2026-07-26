import '../../load-env';
import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { loadApiEnv } from '@hl/config';
import { AuthController } from './presentation/auth.controller';
import { AuthService } from './application/auth.service';
import { TokenService } from './application/token.service';
import { PasswordService } from './application/password.service';
import { JwtStrategy } from './presentation/strategies/jwt.strategy';
import { PermissionsGuard } from './presentation/guards/permissions.guard';
import { AuthRepository } from './infrastructure/auth.repository';

const env = loadApiEnv();

@Module({
  imports: [
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.register({
      secret: env.JWT_ACCESS_SECRET,
      signOptions: { expiresIn: env.JWT_ACCESS_EXPIRES_IN },
    }),
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    TokenService,
    PasswordService,
    AuthRepository,
    JwtStrategy,
    PermissionsGuard,
  ],
  exports: [AuthService, TokenService, PermissionsGuard, PassportModule],
})
export class AuthModule {}

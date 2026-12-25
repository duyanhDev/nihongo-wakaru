import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { ThrottlerModule } from '@nestjs/throttler';
import { AuditModule } from '../audit/audit.module';
import { AuthController } from './auth.controller';
import { AuthGuard } from './auth.guard';
import { AuthService } from './auth.service';
import { AuthThrottleGuard } from './throttle.guard';

@Module({
  // JWT secret is read from JWT_SECRET per call, so a missing one is a 503, not a crash at boot.
  // Throttle: 10 tries per 5 min per IP on login/register (AuthThrottleGuard).
  imports: [JwtModule.register({}), AuditModule, ThrottlerModule.forRoot([{ ttl: 5 * 60_000, limit: 10 }])],
  controllers: [AuthController],
  providers: [AuthService, AuthGuard, AuthThrottleGuard],
  exports: [AuthService, AuthGuard],
})
export class AuthModule {}

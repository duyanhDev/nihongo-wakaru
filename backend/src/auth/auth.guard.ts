import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { AuthService } from './auth.service';

export const SESSION_COOKIE = 'session';

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private auth: AuthService) {}

  async canActivate(ctx: ExecutionContext) {
    const req = ctx.switchToHttp().getRequest();
    const userId = await this.auth.verify(req.cookies?.[SESSION_COOKIE]);
    if (userId === null) throw new UnauthorizedException('Bạn cần đăng nhập.');
    req.userId = userId;
    return true;
  }
}

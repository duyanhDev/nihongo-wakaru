import { CanActivate, ExecutionContext, ForbiddenException, Injectable, SetMetadata } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PrismaService } from '../prisma/prisma.service';

export const ROLES = ['user', 'editor', 'admin'] as const;
export type Role = (typeof ROLES)[number];

const KEY = 'roles';
export const Roles = (...roles: Role[]) => SetMetadata(KEY, roles);

/** Use after AuthGuard. The role is read from the DB on every call, so a change takes effect at once. */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(
    private reflector: Reflector,
    private prisma: PrismaService,
  ) {}

  async canActivate(ctx: ExecutionContext) {
    const allowed = this.reflector.getAllAndOverride<Role[]>(KEY, [ctx.getHandler(), ctx.getClass()]);
    if (!allowed?.length) return true;
    const { userId } = ctx.switchToHttp().getRequest();
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { role: true } });
    if (!user || !allowed.includes(user.role as Role)) throw new ForbiddenException('Bạn không có quyền thực hiện thao tác này.');
    return true;
  }
}

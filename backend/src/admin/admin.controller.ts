import { BadRequestException, Body, Controller, Get, NotFoundException, Param, ParseIntPipe, Patch, Query, Req, UseGuards } from '@nestjs/common';
import { IsIn, IsNumberString, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { hashPassword } from '../auth/auth.service';
import { AuditService } from '../audit/audit.service';
import { AuthGuard } from '../auth/auth.guard';
import { ROLES, Role, Roles, RolesGuard } from '../auth/roles.guard';
import { PrismaService } from '../prisma/prisma.service';

class RoleDto {
  @IsIn(ROLES) role: Role;
}

class AuditQueryDto {
  @IsOptional() @IsString() @MaxLength(40) action?: string;
  @IsOptional() @IsNumberString() userId?: string;
  @IsOptional() @IsNumberString() page?: string;
}

class PasswordDto {
  @IsString() @MinLength(6, { message: 'Mật khẩu tối thiểu 6 ký tự.' }) @MaxLength(128) password: string;
}

@Controller('admin')
@UseGuards(AuthGuard, RolesGuard)
@Roles('admin')
export class AdminController {
  constructor(
    private prisma: PrismaService,
    private audit: AuditService,
  ) {}

  @Get('users')
  users() {
    return this.prisma.user.findMany({ orderBy: { id: 'asc' }, select: { id: true, username: true, email: true, name: true, picture: true, role: true } });
  }

  @Patch('users/:id/role')
  async setRole(@Req() req: any, @Param('id', ParseIntPipe) id: number, @Body() dto: RoleDto) {
    // Stops the last admin from locking everyone out of this screen.
    if (id === req.userId) throw new BadRequestException('Không thể đổi vai trò của chính mình.');
    const { count } = await this.prisma.user.updateMany({ where: { id }, data: { role: dto.role } });
    if (!count) throw new NotFoundException('Không tìm thấy người dùng.');
    this.audit.log(req, 'role_change', { target: `user:${id}`, detail: { role: dto.role } });
    return { id, role: dto.role };
  }

  /** Admin sets a new password for a user (the "forgot password" path). Only works on password accounts. */
  @Patch('users/:id/password')
  async setPassword(@Req() req: any, @Param('id', ParseIntPipe) id: number, @Body() dto: PasswordDto) {
    const { count } = await this.prisma.user.updateMany({
      where: { id, username: { not: null } },
      data: { passwordHash: await hashPassword(dto.password) },
    });
    if (!count) throw new NotFoundException('Không tìm thấy tài khoản mật khẩu này.');
    this.audit.log(req, 'password_reset', { target: `user:${id}` });
    return { id };
  }

  /** Newest first, 50 per page; `page` starts at 1. */
  @Get('audit')
  async auditLog(@Query() q: AuditQueryDto) {
    const pageSize = 50;
    const page = Math.max(1, Number(q.page) || 1);
    const where = { ...(q.action && { action: q.action }), ...(q.userId && { userId: Number(q.userId) }) };
    const [items, total] = await Promise.all([
      this.prisma.auditLog.findMany({
        where,
        orderBy: { id: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: { user: { select: { id: true, username: true, name: true, email: true } } },
      }),
      this.prisma.auditLog.count({ where }),
    ]);
    return { items, total, page, pageSize };
  }
}

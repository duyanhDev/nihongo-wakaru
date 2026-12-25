import { BadRequestException, Body, Controller, Get, NotFoundException, Param, ParseIntPipe, Patch, Req, UseGuards } from '@nestjs/common';
import { IsIn, IsString, MaxLength, MinLength } from 'class-validator';
import { hashPassword } from '../auth/auth.service';
import { AuthGuard } from '../auth/auth.guard';
import { ROLES, Role, Roles, RolesGuard } from '../auth/roles.guard';
import { PrismaService } from '../prisma/prisma.service';

class RoleDto {
  @IsIn(ROLES) role: Role;
}

class PasswordDto {
  @IsString() @MinLength(6, { message: 'Mật khẩu tối thiểu 6 ký tự.' }) @MaxLength(128) password: string;
}

@Controller('admin')
@UseGuards(AuthGuard, RolesGuard)
@Roles('admin')
export class AdminController {
  constructor(private prisma: PrismaService) {}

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
    return { id, role: dto.role };
  }

  /** Admin sets a new password for a user (the "forgot password" path). Only works on password accounts. */
  @Patch('users/:id/password')
  async setPassword(@Param('id', ParseIntPipe) id: number, @Body() dto: PasswordDto) {
    const { count } = await this.prisma.user.updateMany({
      where: { id, username: { not: null } },
      data: { passwordHash: await hashPassword(dto.password) },
    });
    if (!count) throw new NotFoundException('Không tìm thấy tài khoản mật khẩu này.');
    return { id };
  }
}

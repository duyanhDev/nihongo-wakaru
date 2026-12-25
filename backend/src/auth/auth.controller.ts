import { Body, Controller, Get, HttpCode, Post, Req, Res, UnauthorizedException, UseGuards } from '@nestjs/common';
import { IsString, MaxLength } from 'class-validator';
import { PrismaService } from '../prisma/prisma.service';
import { AuthGuard, SESSION_COOKIE } from './auth.guard';
import { AuthService, SESSION_DAYS } from './auth.service';

class GoogleLoginDto {
  @IsString()
  @MaxLength(4000)
  credential: string;
}

// Lax is enough: the web reaches this API through its own domain (Next rewrites), so the cookie is first-party.
const cookie = () => ({ httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax' as const, path: '/' });

@Controller('auth')
export class AuthController {
  constructor(
    private auth: AuthService,
    private prisma: PrismaService,
  ) {}

  @Post('google')
  @HttpCode(200)
  async google(@Body() dto: GoogleLoginDto, @Res({ passthrough: true }) res: any) {
    const { user, token } = await this.auth.login(dto.credential);
    res.cookie(SESSION_COOKIE, token, { ...cookie(), maxAge: SESSION_DAYS * 86_400_000 });
    return { id: user.id, email: user.email, name: user.name, picture: user.picture, role: user.role };
  }

  @Get('me')
  @UseGuards(AuthGuard)
  async me(@Req() req: any) {
    const u = await (this.prisma as any).user.findUnique({ where: { id: req.userId } });
    if (!u) throw new UnauthorizedException('Tài khoản không còn tồn tại.');
    return { id: u.id, email: u.email, name: u.name, picture: u.picture, role: u.role };
  }

  @Post('logout')
  @HttpCode(200)
  logout(@Res({ passthrough: true }) res: any) {
    res.clearCookie(SESSION_COOKIE, cookie());
    return { ok: true };
  }
}

import { Body, Controller, Get, HttpCode, Post, Req, Res, UnauthorizedException, UseGuards } from '@nestjs/common';
import { IsString, Matches, MaxLength, MinLength } from 'class-validator';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { AuthGuard, SESSION_COOKIE } from './auth.guard';
import { AuthService, SESSION_DAYS } from './auth.service';
import { AuthThrottleGuard } from './throttle.guard';

class GoogleLoginDto {
  @IsString()
  @MaxLength(4000)
  credential: string;
}

export class CredentialsDto {
  @IsString()
  @Matches(/^[A-Za-z0-9_.-]{3,32}$/, { message: 'Tên đăng nhập gồm 3-32 ký tự: chữ, số, _ . -' })
  username: string;

  @IsString()
  @MinLength(6, { message: 'Mật khẩu tối thiểu 6 ký tự.' })
  @MaxLength(128)
  password: string;
}

const publicUser = (u: any) => ({ id: u.id, username: u.username, email: u.email, name: u.name, picture: u.picture, role: u.role });

// Lax is enough: the web reaches this API through its own domain (Next rewrites), so the cookie is first-party.
const cookie = () => ({ httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax' as const, path: '/' });

@Controller('auth')
export class AuthController {
  constructor(
    private auth: AuthService,
    private prisma: PrismaService,
    private audit: AuditService,
  ) {}

  @Post('google')
  @HttpCode(200)
  async google(@Req() req: any, @Body() dto: GoogleLoginDto, @Res({ passthrough: true }) res: any) {
    const { user, token } = await this.auth.login(dto.credential);
    this.audit.log(req, 'login_google', { userId: user.id });
    res.cookie(SESSION_COOKIE, token, { ...cookie(), maxAge: SESSION_DAYS * 86_400_000 });
    return publicUser(user);
  }

  @Post('register')
  @HttpCode(200)
  @UseGuards(AuthThrottleGuard)
  async register(@Req() req: any, @Body() dto: CredentialsDto, @Res({ passthrough: true }) res: any) {
    const { user, token } = await this.auth.register(dto.username, dto.password);
    this.audit.log(req, 'register', { userId: user.id, target: user.username });
    res.cookie(SESSION_COOKIE, token, { ...cookie(), maxAge: SESSION_DAYS * 86_400_000 });
    return publicUser(user);
  }

  @Post('login')
  @HttpCode(200)
  @UseGuards(AuthThrottleGuard)
  async login(@Req() req: any, @Body() dto: CredentialsDto, @Res({ passthrough: true }) res: any) {
    const { user, token } = await this.auth.loginPassword(dto.username, dto.password).catch((e) => {
      if (e instanceof UnauthorizedException) this.audit.log(req, 'login_failed', { target: dto.username });
      throw e;
    });
    this.audit.log(req, 'login', { userId: user.id });
    res.cookie(SESSION_COOKIE, token, { ...cookie(), maxAge: SESSION_DAYS * 86_400_000 });
    return publicUser(user);
  }

  @Get('me')
  @UseGuards(AuthGuard)
  async me(@Req() req: any) {
    const u = await (this.prisma as any).user.findUnique({ where: { id: req.userId } });
    if (!u) throw new UnauthorizedException('Tài khoản không còn tồn tại.');
    return publicUser(u);
  }

  @Post('logout')
  @HttpCode(200)
  logout(@Res({ passthrough: true }) res: any) {
    res.clearCookie(SESSION_COOKIE, cookie());
    return { ok: true };
  }
}

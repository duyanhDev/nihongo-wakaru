import { BadRequestException, Controller, Delete, Get, HttpCode, Patch, Post, Put, Query, Req, UseGuards, Body, ValidationPipe } from '@nestjs/common';
import { IsBoolean, IsNotEmpty, IsString, MaxLength, MinLength } from 'class-validator';
import { AuditService } from '../audit/audit.service';
import { AuthService } from '../auth/auth.service';
import { PrismaService } from '../prisma/prisma.service';
import { AuthGuard } from '../auth/auth.guard';
import { VocabItemDto } from '../vocab/vocab.dto';
import { MeService } from './me.service';

class WordRefDto {
  @IsString() @IsNotEmpty() @MaxLength(100) surface: string;
  @IsString() @IsNotEmpty() @MaxLength(100) dictionary_form: string;
}

class ReviewDto extends WordRefDto {
  @IsBoolean() remember: boolean;
}

class ProfileDto {
  @IsString() @MinLength(1) @MaxLength(50) name: string;
}

class ChangePasswordDto {
  @IsString() @MaxLength(128) current: string;
  @IsString() @MinLength(6, { message: 'Mật khẩu tối thiểu 6 ký tự.' }) @MaxLength(128) password: string;
}

// userId always comes from the session cookie (set by AuthGuard), never from the request body or URL.
@Controller('me')
@UseGuards(AuthGuard)
export class MeController {
  constructor(
    private me: MeService,
    private auth: AuthService,
    private prisma: PrismaService,
    private audit: AuditService,
  ) {}

  @Patch('profile')
  @HttpCode(200)
  async profile(@Req() req: any, @Body() dto: ProfileDto) {
    const name = dto.name.trim();
    if (!name) throw new BadRequestException('Tên hiển thị không được để trống.');
    await this.prisma.user.update({ where: { id: req.userId }, data: { name } });
    return { name };
  }

  @Patch('password')
  @HttpCode(200)
  async password(@Req() req: any, @Body() dto: ChangePasswordDto) {
    await this.auth.changePassword(req.userId, dto.current, dto.password);
    this.audit.log(req, 'password_change');
    return { ok: true };
  }

  @Get('words')
  words(@Req() req: any) {
    return this.me.words(req.userId);
  }

  @Get('words/due')
  due(@Req() req: any) {
    return this.me.dueWords(req.userId);
  }

  @Post('words/review')
  @HttpCode(200)
  review(@Req() req: any, @Body() dto: ReviewDto) {
    return this.me.review(req.userId, dto.surface, dto.dictionary_form, dto.remember);
  }

  @Put('words')
  @HttpCode(200)
  saveWord(@Req() req: any, @Body(new ValidationPipe({ whitelist: true })) dto: VocabItemDto) {
    return this.me.saveWord(req.userId, dto);
  }

  @Delete('words')
  removeWord(@Req() req: any, @Query() q: WordRefDto) {
    return this.me.removeWord(req.userId, q.surface, q.dictionary_form);
  }
}

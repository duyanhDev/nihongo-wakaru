import { Controller, Delete, Get, HttpCode, Put, Query, Req, UseGuards, Body } from '@nestjs/common';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { AuthGuard } from '../auth/auth.guard';
import { VocabItemDto } from '../vocab/vocab.dto';
import { MeService } from './me.service';

class WordRefDto {
  @IsString() @IsNotEmpty() @MaxLength(100) surface: string;
  @IsString() @IsNotEmpty() @MaxLength(100) dictionary_form: string;
}

// userId always comes from the session cookie (set by AuthGuard), never from the request body or URL.
@Controller('me')
@UseGuards(AuthGuard)
export class MeController {
  constructor(private me: MeService) {}

  @Get('words')
  words(@Req() req: any) {
    return this.me.words(req.userId);
  }

  @Put('words')
  @HttpCode(200)
  saveWord(@Req() req: any, @Body() dto: VocabItemDto) {
    return this.me.saveWord(req.userId, dto);
  }

  @Delete('words')
  removeWord(@Req() req: any, @Query() q: WordRefDto) {
    return this.me.removeWord(req.userId, q.surface, q.dictionary_form);
  }
}

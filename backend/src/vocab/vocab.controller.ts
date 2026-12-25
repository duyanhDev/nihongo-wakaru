import { Body, Controller, Delete, Get, HttpCode, Param, ParseFloatPipe, ParseIntPipe, Patch, Post, Put, Query, UseGuards } from '@nestjs/common';
import { IsString, MaxLength } from 'class-validator';
import { AuthGuard } from '../auth/auth.guard';
import { Roles, RolesGuard } from '../auth/roles.guard';
import { AddSentenceDto, EditTranslationDto, MoveDto, TranslationDto, VocabItemDto } from './vocab.dto';
import { VocabService } from './vocab.service';

class ParseDto {
  @IsString()
  @MaxLength(300)
  text: string;
}

@Controller('vocab')
export class VocabController {
  constructor(private vocab: VocabService) {}

  /** The shared catalog: every sentence anyone analysed. Public. */
  @Get('sentences')
  sentences(@Query('cursor', new ParseFloatPipe({ optional: true })) cursor?: number) {
    return this.vocab.sentences(cursor);
  }

  @Post('sentences')
  @HttpCode(200)
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('editor', 'admin')
  add(@Body() dto: AddSentenceDto) {
    return this.vocab.add(dto.text);
  }

  @Patch('sentences/:id')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('editor', 'admin')
  editTranslationById(@Param('id', ParseIntPipe) id: number, @Body() dto: EditTranslationDto) {
    return this.vocab.editTranslationById(id, dto.translation);
  }

  @Patch('sentences/:id/move')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('editor', 'admin')
  move(@Param('id', ParseIntPipe) id: number, @Body() dto: MoveDto) {
    return this.vocab.move(id, dto.afterId);
  }

  @Delete('sentences/:id')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('editor', 'admin')
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.vocab.remove(id);
  }

  @Patch('sentences')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('editor', 'admin')
  editTranslation(@Body() dto: TranslationDto) {
    return this.vocab.editTranslation(dto.sentence, dto.translation);
  }

  @Put('words')
  @HttpCode(200)
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('editor', 'admin')
  editWord(@Body() dto: VocabItemDto) {
    return this.vocab.editWord(dto);
  }

  @Post('parse')
  @HttpCode(200)
  parse(@Body() dto: ParseDto) {
    return this.vocab.parse(dto.text);
  }
}

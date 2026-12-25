import { Body, Controller, Delete, Get, HttpCode, Param, ParseFloatPipe, ParseIntPipe, Patch, Post, Put, Query, Req, UseGuards } from '@nestjs/common';
import { IsString, MaxLength } from 'class-validator';
import { AuditService } from '../audit/audit.service';
import { AuthGuard } from '../auth/auth.guard';
import { Roles, RolesGuard } from '../auth/roles.guard';
import { AddSentenceDto, EditItemDto, EditTranslationDto, MoveDto, RemoveItemDto, TranslationDto, VocabItemDto } from './vocab.dto';
import { VocabService } from './vocab.service';

class ParseDto {
  @IsString()
  @MaxLength(300)
  text: string;
}

@Controller('vocab')
export class VocabController {
  constructor(
    private vocab: VocabService,
    private audit: AuditService,
  ) {}

  /** The shared catalog: every sentence anyone analysed. Public. */
  @Get('sentences')
  sentences(@Query('cursor', new ParseFloatPipe({ optional: true })) cursor?: number) {
    return this.vocab.sentences(cursor);
  }

  @Post('sentences')
  @HttpCode(200)
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('editor', 'admin')
  async add(@Req() req: any, @Body() dto: AddSentenceDto) {
    const row = await this.vocab.add(dto.text);
    this.audit.log(req, 'sentence_add', { target: dto.text });
    return row;
  }

  // The two item routes come before `sentences/:id`, or "item" would be read as an id.
  @Post('sentences/item')
  @HttpCode(200)
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('editor', 'admin')
  async addItem(@Req() req: any, @Body() dto: EditItemDto) {
    await this.vocab.addItem(dto.sentence, dto.index, dto.item);
    this.audit.log(req, 'item_add', { target: dto.sentence, detail: { word: dto.item.surface } });
  }

  @Patch('sentences/item')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('editor', 'admin')
  async editItem(@Req() req: any, @Body() dto: EditItemDto) {
    const saved = await this.vocab.editItem(dto.sentence, dto.index, dto.item, dto.from);
    this.audit.log(req, 'item_edit', { target: dto.sentence, detail: { word: dto.item.surface, ...(dto.from && dto.from !== dto.item.surface && { from: dto.from }) } });
    return saved;
  }

  @Delete('sentences/item')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('editor', 'admin')
  async removeItem(@Req() req: any, @Query() q: RemoveItemDto) {
    await this.vocab.removeItem(q.sentence, Number(q.index), q.surface);
    this.audit.log(req, 'item_remove', { target: q.sentence, detail: { word: q.surface } });
  }

  @Patch('sentences/:id')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('editor', 'admin')
  async editTranslationById(@Req() req: any, @Param('id', ParseIntPipe) id: number, @Body() dto: EditTranslationDto) {
    await this.vocab.editTranslationById(id, dto.translation);
    this.audit.log(req, 'translation_edit', { target: `sentence:${id}` });
  }

  @Patch('sentences/:id/move')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('editor', 'admin')
  async move(@Req() req: any, @Param('id', ParseIntPipe) id: number, @Body() dto: MoveDto) {
    await this.vocab.move(id, dto.afterId);
    this.audit.log(req, 'sentence_move', { target: `sentence:${id}`, detail: { afterId: dto.afterId } });
  }

  @Delete('sentences/:id')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('editor', 'admin')
  async remove(@Req() req: any, @Param('id', ParseIntPipe) id: number) {
    await this.vocab.remove(id);
    this.audit.log(req, 'sentence_remove', { target: `sentence:${id}` });
  }

  @Patch('sentences')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('editor', 'admin')
  async editTranslation(@Req() req: any, @Body() dto: TranslationDto) {
    await this.vocab.editTranslation(dto.sentence, dto.translation);
    this.audit.log(req, 'translation_edit', { target: dto.sentence });
  }

  @Put('words')
  @HttpCode(200)
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('editor', 'admin')
  async editWord(@Req() req: any, @Body() dto: VocabItemDto) {
    await this.vocab.editWord(dto);
    this.audit.log(req, 'word_edit', { target: dto.surface });
  }

  @Post('parse')
  @HttpCode(200)
  parse(@Body() dto: ParseDto) {
    return this.vocab.parse(dto.text);
  }
}

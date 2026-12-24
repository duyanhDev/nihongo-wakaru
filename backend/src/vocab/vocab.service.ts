import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { JapaneseTokenizerService } from './japanese-tokenizer.service';
import { LlmService } from './llm.service';
import { ParseResult, VocabItem } from './types';

@Injectable()
export class VocabService {
  private log = new Logger(VocabService.name);
  constructor(
    private tokenizer: JapaneseTokenizerService,
    private llm: LlmService,
    private prisma: PrismaService,
  ) {}

  async parse(text: string): Promise<ParseResult> {
    const result = await this.llm.enrich(await this.tokenizer.tokenize(text));
    await this.persist(result);
    return result;
  }

  /** Analysed sentences, newest id first. Empty without a DB so the web falls back to its local history. */
  async sentences() {
    if (!process.env.DATABASE_URL) return [];
    return this.prisma.sentence.findMany({ orderBy: { id: 'desc' }, take: 100 });
  }

  async saveSentence(sentence: string, translation: string) {
    if (!process.env.DATABASE_URL) return null;
    // Find first, then write: a Postgres upsert burns a serial id on every conflict, which left gaps (#1, #5) in the list.
    // Updating keeps the id, so the list stays ordered by when a sentence was first analysed.
    const found = await this.prisma.sentence.findUnique({ where: { sentence } });
    return found
      ? this.prisma.sentence.update({ where: { sentence }, data: { translation } })
      : this.prisma.sentence.create({ data: { sentence, translation } });
  }

  /** Best-effort: a DB outage must not break the lookup itself. */
  private async persist({ items, translation }: ParseResult) {
    if (!process.env.DATABASE_URL) return;
    try {
      const sentence = items.map((w) => w.surface).join('');
      await Promise.all([
        this.saveSentence(sentence, translation),
        ...items.map((w) => {
          const data = {
            surface: w.surface,
            dictionaryForm: w.dictionary_form,
            kanji: w.kanji,
            kana: w.kana,
            romaji: w.romaji,
            meaningVi: w.meaning_vi,
            partOfSpeech: w.part_of_speech,
            grammarNote: w.grammar_note,
          };
          return this.prisma.word.upsert({
            where: { surface_dictionaryForm: { surface: w.surface, dictionaryForm: w.dictionary_form } },
            create: data,
            update: data,
          });
        }),
      ]);
    } catch (e) {
      this.log.warn(`Không lưu được từ vựng/câu vào DB: ${(e as Error).message}`);
    }
  }
}

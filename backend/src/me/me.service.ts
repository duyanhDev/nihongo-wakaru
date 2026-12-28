import { Injectable } from '@nestjs/common';
import { Word } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { VocabItem } from '../vocab/types';
import { json, wordCols, wordItem, wordKey, wordWhere } from '../vocab/word-store';
import { sm2 } from './sm2';

const saved = (r: { data: unknown; word: Word }) => (r.data as VocabItem | null) ?? wordItem(r.word); // rows saved before the snapshot existed fall back to the shared word

/** A user's own saved words: each keeps the version the user saved, and their own edits in sentences win over it. */
@Injectable()
export class MeService {
  constructor(private prisma: PrismaService) {}

  async words(userId: number): Promise<VocabItem[]> {
    const rows = await this.prisma.userSavedWord.findMany({ where: { userId }, orderBy: { createdAt: 'desc' }, include: { word: true } });
    return this.withOwnEdits(userId, rows.map(saved));
  }

  /** The user's own edited version of a word (from their newest sentence that has it) wins over the shared one. */
  // shortcut: reads every sentence of the user per call, add a per-user word table if catalogs get large.
  private async withOwnEdits(userId: number, words: VocabItem[]): Promise<VocabItem[]> {
    if (!words.length) return words;
    const rows = await this.prisma.sentence.findMany({ where: { userId }, orderBy: { id: 'desc' }, select: { result: true } });
    const own = new Map<string, VocabItem>();
    for (const r of rows) for (const w of (r.result as { items?: VocabItem[] } | null)?.items ?? []) if (!own.has(wordKey(w))) own.set(wordKey(w), w);
    return words.map((w) => own.get(wordKey(w)) ?? w);
  }

  async saveWord(userId: number, w: VocabItem) {
    // The shared row only has to exist for the foreign key: it is created without `data`, so nobody else ever reads this user's text from it.
    const { id: wordId } = await this.prisma.word.upsert({ where: wordWhere(w), create: wordCols(w), update: {} });
    await this.prisma.userSavedWord.upsert({ where: { userId_wordId: { userId, wordId } }, create: { userId, wordId, data: json(w) }, update: { data: json(w) } });
  }

  async removeWord(userId: number, surface: string, dictionaryForm: string) {
    await this.prisma.userSavedWord.deleteMany({ where: { userId, word: { surface, dictionaryForm } } });
  }

  /** Saved words to study now: never reviewed, or their next review time has come. */
  async dueWords(userId: number): Promise<VocabItem[]> {
    const rows = await this.prisma.userSavedWord.findMany({
      where: { userId, OR: [{ nextReviewAt: null }, { nextReviewAt: { lte: new Date() } }] },
      orderBy: { createdAt: 'desc' },
      include: { word: true },
    });
    return this.withOwnEdits(userId, rows.map(saved));
  }

  /** Record one answer and schedule the next review. A word the user has not saved is ignored. */
  async review(userId: number, surface: string, dictionaryForm: string, remember: boolean) {
    const row = await this.prisma.userSavedWord.findFirst({ where: { userId, word: { surface, dictionaryForm } } });
    if (!row) return;
    const next = sm2(row, remember);
    const now = new Date();
    await this.prisma.userSavedWord.update({
      where: { id: row.id },
      data: { ...next, lastReviewedAt: now, nextReviewAt: new Date(now.getTime() + next.intervalDays * 864e5) },
    });
  }
}

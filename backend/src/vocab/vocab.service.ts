import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import { normalizeJapanese } from "./japanese-input";
import { LlmService } from "./llm.service";
import { ParseResult, VocabItem } from "./types";
import {
  ensureWord,
  fillExample,
  json,
  wordCols,
  wordItem,
  wordKey,
  wordWhere,
} from "./word-store";

const PAGE = 20;
/** The catalog belongs to one user: a sentence is unique per user, not globally. */
const key = (userId: number, sentence: string) => ({ userId_sentence: { userId, sentence } });
const STEP = 1000; // gap between neighbours when a sentence goes first or last

@Injectable()
export class VocabService {
  private log = new Logger(VocabService.name);
  constructor(
    private llm: LlmService,
    private prisma: PrismaService,
  ) {}

  private get hasDb() {
    return !!process.env.DATABASE_URL;
  }

  /**
   * A sentence this user analysed before comes straight from their catalog: no LLM call, and it carries the latest edits.
   * Guests (no `userId`) are analysed every time and nothing is stored.
   */
  async parse(text: string, userId?: number): Promise<ParseResult> {
    const normalized = normalizeJapanese(text);
    const known = userId === undefined ? null : await this.known(userId, normalized);
    if (known) return known;
    const enriched = await this.llm.analyze(text);
    const result = {
      translation: enriched.translation,
      items: await this.withEdits(enriched.items),
    };
    if (userId !== undefined) await this.persist(userId, result);
    return result;
  }

  /** One page (1-based) of the user's catalog in their own order (new sentences go first). Empty without a DB. */
  async sentences(userId: number, page = 1) {
    if (!this.hasDb) return { items: [], total: 0, page, pageSize: PAGE };
    const where = { userId };
    const [items, total] = await Promise.all([
      this.prisma.sentence.findMany({
        where,
        orderBy: [{ position: 'asc' }, { id: 'desc' }],
        skip: (page - 1) * PAGE,
        take: PAGE,
        select: { id: true, sentence: true, translation: true, createdAt: true, position: true },
      }),
      this.prisma.sentence.count({ where }),
    ]);
    return { items, total, page, pageSize: PAGE };
  }

  /** Editor adds a sentence from the catalog: same analysis as the Analyze screen (a known sentence is not analysed twice). */
  async add(userId: number, text: string) {
    const { items } = await this.parse(text, userId);
    const row = await this.prisma.sentence.findUnique({
      where: key(userId, items.map((w) => w.surface).join("")),
      select: {
        id: true,
        sentence: true,
        translation: true,
        createdAt: true,
        position: true,
      },
    });
    if (!row)
      throw new ServiceUnavailableException(
        "Không lưu được câu vào danh mục, hãy thử lại.",
      );
    return row;
  }

  async remove(userId: number, id: number) {
    const { count } = await this.prisma.sentence.deleteMany({ where: { id, userId } });
    if (!count)
      throw new NotFoundException("Không tìm thấy câu này trong danh mục.");
  }

  /**
   * Put sentence `id` right after `afterId` (null = first). Only that row changes: it takes the midpoint between its new neighbours.
   * shortcut: after ~50 moves into the same gap the midpoint stops being distinct; then the whole list is renumbered once.
   */
  async move(userId: number, id: number, afterId: number | null) {
    if (afterId === id)
      throw new BadRequestException("Không thể đặt câu sau chính nó.");
    const moved = await this.prisma.sentence.findFirst({
      where: { id, userId },
      select: { id: true },
    });
    if (!moved)
      throw new NotFoundException("Không tìm thấy câu này trong danh mục.");
    const others = { userId, id: { not: id } };

    let lo: number | null = null; // position of the new previous neighbour
    if (afterId !== null) {
      const prev = await this.prisma.sentence.findFirst({
        where: { id: afterId, userId },
        select: { position: true },
      });
      if (!prev) throw new NotFoundException("Không tìm thấy câu đứng trước.");
      lo = prev.position;
    }
    const next = await this.prisma.sentence.findFirst({
      where: { ...others, ...(lo !== null && { position: { gt: lo } }) },
      orderBy: { position: "asc" },
      select: { position: true },
    });
    const hi = next?.position ?? null;
    const position =
      lo === null
        ? hi === null
          ? 0
          : hi - STEP
        : hi === null
          ? lo + STEP
          : (lo + hi) / 2;

    if ((lo !== null && position <= lo) || (hi !== null && position >= hi))
      return this.renumber(userId, id, afterId);
    await this.prisma.sentence.update({ where: { id }, data: { position } });
  }

  private async renumber(userId: number, id: number, afterId: number | null) {
    const rest = await this.prisma.sentence.findMany({
      where: { userId, id: { not: id } },
      orderBy: [{ position: "asc" }, { id: "desc" }],
      select: { id: true },
    });
    const at =
      afterId === null ? 0 : rest.findIndex((r) => r.id === afterId) + 1;
    const order = [
      ...rest.slice(0, at).map((r) => r.id),
      id,
      ...rest.slice(at).map((r) => r.id),
    ];
    await this.prisma.$transaction(
      order.map((sid, i) =>
        this.prisma.sentence.update({
          where: { id: sid },
          data: { position: i * STEP },
        }),
      ),
    );
  }

  /** Editor changes a word for everyone: every sentence shows it from now on. */
  async editWord(w: VocabItem) {
    await this.prisma.word.upsert({
      where: wordWhere(w),
      create: { ...wordCols(w), data: json(w) },
      update: { ...wordCols(w), data: json(w) },
    });
  }

  /** The card at `index` must still be the word the editor saw, or the sentence changed under them. */
  private slot(
    row: { result: unknown } | null,
    index: number,
    surface: string,
  ) {
    const result = row?.result as unknown as ParseResult | undefined;
    if (!result)
      throw new NotFoundException("Không tìm thấy câu này trong danh mục.");
    if (result.items[index]?.surface !== surface)
      throw new ConflictException("Câu đã thay đổi, hãy tải lại rồi thử lại.");
    return result;
  }

  /**
   * Editor changes one card: the word changes for everyone, and the sentence keeps this version at that place.
   * `from` is the card's surface before the edit. If it differs from `item.surface` the word was retyped in the sentence:
   * "ゆっくり" -> "ゆっくりと" makes the stored sentence text follow ("ゆっくりはなして…" -> "ゆっくりとはなして…").
   * Retyping into a word that already exists makes the card that word (its data is kept, never overwritten by this card's).
   * Returns the card as stored, so the page shows what the server holds.
   */
  async editItem(
    userId: number,
    sentence: string,
    index: number,
    item: VocabItem,
    from = item.surface,
  ) {
    const renamed = from !== item.surface;
    const row = await this.prisma.sentence.findUnique({ where: key(userId, sentence) });
    if (renamed && !row?.result)
      throw new NotFoundException("Không tìm thấy câu này trong danh mục.");
    let saved = item;
    if (renamed) {
      const existing = await this.prisma.word.findUnique({
        where: wordWhere(item),
      });
      if (existing?.data) saved = wordItem(existing);
      else await ensureWord(this.prisma, item);
    } else {
      await this.editWord(item);
    }
    if (!row?.result) return { item: saved }; // not in the catalog (yet): the word edit above is all there is to save
    const result = this.slot(row, index, from);
    const items = result.items.map((w, i) => (i === index ? saved : w));
    try {
      await this.prisma.sentence.update({
        where: { id: row.id },
        data: {
          ...(renamed && { sentence: items.map((w) => w.surface).join("") }),
          result: json({ ...result, items }),
        },
      });
    } catch (e: any) {
      if (e?.code === "P2002")
        throw new ConflictException(
          "Đã có một câu giống hệt sau khi đổi từ này.",
        );
      throw e;
    }
    return { item: saved };
  }

  /**
   * Editor puts a card into a sentence at `index` (0 = first). Also what "undo delete" calls. The sentence text follows its words.
   * Example: sentence "すみませんハウス", add はるさん at index 1 -> items [すみません, はるさん, ハウス], sentence "すみませんはるさんハウス".
   * index may equal items.length (append); anything larger means the sentence changed since the editor loaded it -> 409.
   */
  async addItem(userId: number, sentence: string, index: number, item: VocabItem) {
    const row = await this.prisma.sentence.findUnique({ where: key(userId, sentence) });
    const result = row?.result as unknown as ParseResult | undefined;
    if (!row || !result)
      throw new NotFoundException("Không tìm thấy câu này trong danh mục.");
    if (index > result.items.length)
      throw new ConflictException("Câu đã thay đổi, hãy tải lại rồi thử lại.");
    await this.editWord(item);
    const items = [
      ...result.items.slice(0, index),
      item,
      ...result.items.slice(index),
    ];
    try {
      await this.prisma.sentence.update({
        where: { id: row.id },
        data: {
          sentence: items.map((w) => w.surface).join(""),
          result: json({ ...result, items }),
        },
      });
    } catch (e: any) {
      if (e?.code === "P2002")
        throw new ConflictException(
          "Đã có một câu giống hệt sau khi thêm từ này.",
        );
      throw e;
    }
  }

  /** Editor removes one card from a sentence. The sentence text is its words joined, so the stored text changes too. */
  async removeItem(userId: number, sentence: string, index: number, surface: string) {
    const row = await this.prisma.sentence.findUnique({ where: key(userId, sentence) });
    const result = this.slot(row, index, surface);
    if (result.items.length < 2)
      throw new BadRequestException(
        "Câu chỉ còn một từ, hãy xoá cả câu khỏi danh mục.",
      );
    const items = result.items.filter((_, i) => i !== index);
    try {
      await this.prisma.sentence.update({
        where: { id: row!.id },
        data: {
          sentence: items.map((w) => w.surface).join(""),
          result: json({ ...result, items }),
        },
      });
    } catch (e: any) {
      if (e?.code === "P2002")
        throw new ConflictException(
          "Đã có một câu giống hệt sau khi xoá từ này.",
        );
      throw e;
    }
  }

  editTranslation(userId: number, sentence: string, translation: string) {
    return this.setTranslation({ userId, sentence }, translation);
  }

  editTranslationById(userId: number, id: number, translation: string) {
    return this.setTranslation({ userId, id }, translation);
  }

  private async setTranslation(
    where: { userId: number; id: number } | { userId: number; sentence: string },
    translation: string,
  ) {
    const row = await this.prisma.sentence.findFirst({ where });
    if (!row)
      throw new NotFoundException("Không tìm thấy câu này trong danh mục.");
    const result = row.result && { ...(row.result as object), translation };
    await this.prisma.sentence.update({
      where: { id: row.id },
      data: { translation, ...(result && { result: json(result) }) },
    });
  }

  private async known(userId: number, sentence: string): Promise<ParseResult | null> {
    if (!this.hasDb) return null;
    try {
      const row = await this.prisma.sentence.findUnique({
        where: key(userId, sentence),
      });
      if (!row?.result) return null; // rows from before `result` existed are analysed once more and filled in
      const { items } = row.result as unknown as ParseResult;
      return {
        translation: row.translation,
        items: await this.withEdits(items),
      };
    } catch (e) {
      this.log.warn(`Không đọc được danh mục: ${(e as Error).message}`);
      return null;
    }
  }

  /** Swap in the stored (possibly edited) version of every word we already know, so a word looks the same in every sentence. */
  private async withEdits(items: VocabItem[]): Promise<VocabItem[]> {
    if (!this.hasDb || !items.length) return items;
    try {
      const rows = await this.prisma.word.findMany({
        where: {
          OR: items.map((w) => ({
            surface: w.surface,
            dictionaryForm: w.dictionary_form,
          })),
          data: { not: Prisma.DbNull },
        },
      });
      const byKey = new Map(
        rows.map((r) => [wordKey(wordItem(r)), wordItem(r)]),
      );
      return items.map((w) => {
        const stored = byKey.get(wordKey(w));
        return stored ? fillExample(stored, w) : w;
      });
    } catch (e) {
      this.log.warn(`Không đọc được bản sửa từ vựng: ${(e as Error).message}`);
      return items;
    }
  }

  /** Best-effort: a DB outage must not break the lookup itself. */
  private async persist(userId: number, result: ParseResult) {
    if (!this.hasDb) return;
    try {
      const sentence = result.items.map((w) => w.surface).join("");
      const data = { translation: result.translation, result: json(result) };
      // Find first, then write: a Postgres upsert burns a serial id on every conflict, which left gaps in the catalog.
      const found = await this.prisma.sentence.findUnique({
        where: key(userId, sentence),
      });
      const first = found
        ? 0
        : ((await this.prisma.sentence.aggregate({ where: { userId }, _min: { position: true } }))
            ._min.position ?? 0) - STEP;
      await Promise.all([
        found
          ? this.prisma.sentence.update({ where: key(userId, sentence), data })
          : this.prisma.sentence.create({
              data: { userId, sentence, ...data, position: first },
            }),
        ...result.items.map((w) => ensureWord(this.prisma, w)),
      ]);
    } catch (e) {
      this.log.warn(
        `Không lưu được từ vựng/câu vào DB: ${(e as Error).message}`,
      );
    }
  }
}

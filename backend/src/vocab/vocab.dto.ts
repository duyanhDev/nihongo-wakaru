import { Type } from 'class-transformer';
import { IsIn, IsInt, IsNotEmpty, IsNumberString, IsOptional, IsString, MaxLength, Min, ValidateIf, ValidateNested } from 'class-validator';
import { POS_COLORS, PosColor } from './types';

export class VocabItemDto {
  @IsString() @IsNotEmpty() @MaxLength(100) surface: string;
  @IsString() @IsNotEmpty() @MaxLength(100) dictionary_form: string;
  @IsOptional() @IsString() @MaxLength(100) kanji: string | null;
  @IsString() @MaxLength(100) kana: string;
  @IsString() @MaxLength(200) romaji: string;
  @IsOptional() @IsString() @MaxLength(200) surface_romaji: string;
  @IsString() @MaxLength(500) meaning_vi: string;
  @IsString() @MaxLength(100) part_of_speech: string;
  @IsIn(POS_COLORS) part_of_speech_color: PosColor;
  @IsOptional() @IsString() @MaxLength(1000) grammar_note: string;
  @IsOptional() @IsString() @MaxLength(300) example: string;
  @IsOptional() @IsString() @MaxLength(400) example_kana?: string;
  @IsOptional() @IsString() @MaxLength(400) example_romaji?: string;
  @IsOptional() @IsString() @MaxLength(500) example_vi: string;
}

/** One card of a sentence: `sentence` is the words joined, `index` the card's place in it. */
export class EditItemDto {
  @IsString() @IsNotEmpty() @MaxLength(300) sentence: string;
  @IsInt() @Min(0) index: number;
  @ValidateNested() @Type(() => VocabItemDto) item: VocabItemDto;
  /** Edit only: the card's `surface` as the editor saw it. Different from `item.surface` = the word was retyped in the sentence. */
  @IsOptional() @IsString() @MaxLength(100) from?: string;
}

export class RemoveItemDto {
  @IsString() @IsNotEmpty() @MaxLength(300) sentence: string;
  @IsNumberString() index: string;
  @IsString() @IsNotEmpty() @MaxLength(100) surface: string;
}

export class TranslationDto {
  @IsString() @IsNotEmpty() @MaxLength(300) sentence: string;
  @IsString() @IsNotEmpty() @MaxLength(500) translation: string;
}

export class AddSentenceDto {
  @IsString() @IsNotEmpty() @MaxLength(300) text: string;
  @IsOptional() @IsInt() topicId?: number;
}

export class SentenceTopicDto {
  /** null = Chưa phân loại. */
  @ValidateIf((o) => o.topicId !== null) @IsInt() topicId: number | null;
}

export class TopicDto {
  @IsString() @IsNotEmpty() @MaxLength(40) name: string;
}

export class EditTranslationDto {
  @IsString() @IsNotEmpty() @MaxLength(500) translation: string;
}

export class MoveDto {
  /** Id of the sentence it should come right after; null = first. */
  @IsOptional() @IsInt() afterId?: number | null;
  /** Or the id of the sentence it should come right before: dropping at the top of a page, whose predecessor is on the previous page. Wins over afterId. */
  @IsOptional() @IsInt() beforeId?: number;
}

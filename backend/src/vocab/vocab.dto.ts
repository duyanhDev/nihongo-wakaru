import { IsIn, IsInt, IsNotEmpty, IsOptional, IsString, MaxLength, ValidateIf } from 'class-validator';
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
  @IsOptional() @IsString() @MaxLength(500) example_vi: string;
}

export class TranslationDto {
  @IsString() @IsNotEmpty() @MaxLength(300) sentence: string;
  @IsString() @IsNotEmpty() @MaxLength(500) translation: string;
}

export class AddSentenceDto {
  @IsString() @IsNotEmpty() @MaxLength(300) text: string;
}

export class EditTranslationDto {
  @IsString() @IsNotEmpty() @MaxLength(500) translation: string;
}

export class MoveDto {
  /** Id of the sentence it should come right after; null = first. */
  @ValidateIf((o) => o.afterId !== null) @IsInt() afterId: number | null;
}

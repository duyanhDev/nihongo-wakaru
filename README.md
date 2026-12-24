# Học tiếng Nhật theo từng từ

Nhập 1 câu (romaji / kana / kanji) → tách từ bằng Kuromoji → Gemini dịch nghĩa + ghi chú ngữ pháp → sơ đồ khối + mũi tên + card.

```
backend/   NestJS + Prisma (Supabase Postgres)
  prisma/schema.prisma, prisma/migrations/   words, user_saved_words (SRS: ease_factor, interval_days, next_review_at...)
  src/vocab/japanese-tokenizer.service.ts    Kuromoji + wanakana (romaji->kana), gộp động từ + て/で/trợ động từ
  src/vocab/llm.service.ts                   SYSTEM_PROMPT + gọi Gemini, kiểm tra JSON
  src/vocab/vocab.controller.ts              POST /vocab/parse {text}
web/       Next.js (App Router) + shadcn/ui; components/vocab-diagram.tsx là sơ đồ 2 tầng
```

## Chạy local
```bash
# backend
cp .env.production.example .env.production   # 1 file env cho cả backend lẫn web, ở thư mục gốc
cd backend && npm i && npx prisma migrate deploy && npm run start:dev    # :3001
npm test                                                    # tokenizer + API (LLM được mock)

# frontend
cd web && npm i && npm run dev   # :3000 (cũng đọc ../.env.production)
```
Không có Supabase vẫn chạy được (bỏ trống `DATABASE_URL` → bỏ qua bước lưu; migration thì cần DB).
Muốn xem giao diện không cần backend/LLM: đặt `NEXT_PUBLIC_USE_SAMPLE=1` trong `.env.production`.

Lỗi trả về: 400 (câu rỗng / không phải tiếng Nhật), 502 (LLM lỗi hoặc trả sai định dạng), 503 (thiếu API key).

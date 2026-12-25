import {
  BadRequestException,
  ConflictException,
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import { randomBytes, scrypt, timingSafeEqual } from "crypto";
import { OAuth2Client } from "google-auth-library";
import { PrismaService } from "../prisma/prisma.service";

export const SESSION_DAYS = 30;

const kdf = (pw: string, salt: Buffer) =>
  new Promise<Buffer>((ok, no) => scrypt(pw, salt, 64, (e, k) => (e ? no(e) : ok(k))));

export async function hashPassword(pw: string) {
  const salt = randomBytes(16);
  return `${salt.toString("hex")}:${(await kdf(pw, salt)).toString("hex")}`;
}

export async function checkPassword(pw: string, stored: string) {
  const [salt, key] = stored.split(":");
  const want = Buffer.from(key, "hex");
  const got = await kdf(pw, Buffer.from(salt, "hex"));
  return got.length === want.length && timingSafeEqual(got, want);
}

@Injectable()
export class AuthService {
  private google = new OAuth2Client();
  constructor(
    private jwt: JwtService,
    private prisma: PrismaService,
  ) {}

  private secret() {
    const s = process.env.JWT_SECRET;
    if (!s)
      throw new ServiceUnavailableException(
        "Máy chủ chưa cấu hình JWT_SECRET.",
      );
    return s;
  }

  /** Check a Google ID token, create the user on first login, and return a session token. */
  async login(credential: string) {
    const audience = process.env.GOOGLE_CLIENT_ID;
    if (!audience || !process.env.DATABASE_URL) {
      throw new ServiceUnavailableException(
        "Máy chủ chưa cấu hình đăng nhập Google hoặc cơ sở dữ liệu.",
      );
    }
    const secret = this.secret();
    let p;
    try {
      p = (
        await this.google.verifyIdToken({ idToken: credential, audience })
      ).getPayload();
    } catch {
      throw new UnauthorizedException(
        "Thông tin đăng nhập Google không hợp lệ.",
      );
    }
    if (!p?.sub || !p.email || !p.email_verified)
      throw new UnauthorizedException("Email Google chưa được xác minh.");
    const profile = {
      email: p.email,
      name: p.name ?? null,
      picture: p.picture ?? null,
    };
    // ADMIN_EMAILS bootstraps the first admins. It only ever promotes: demoting is done on the admin screen.
    const admin = (process.env.ADMIN_EMAILS ?? "")
      .split(",")
      .some(
        (e) => e.trim() && e.trim().toLowerCase() === p.email!.toLowerCase(),
      );
    const user = await (this.prisma as any).user.upsert({
      where: { googleId: p.sub },
      create: { googleId: p.sub, ...profile, role: admin ? "admin" : "user" },
      update: admin ? { ...profile, role: "admin" } : profile,
    });
    const token = await this.jwt.signAsync(
      { sub: user.id },
      { secret, expiresIn: `${SESSION_DAYS}d` },
    );
    return { user, token };
  }

  private session(user: { id: number }) {
    return this.jwt.signAsync({ sub: user.id }, { secret: this.secret(), expiresIn: `${SESSION_DAYS}d` });
  }

  /** Create a username/password account. ADMIN_USERNAMES bootstraps admins, like ADMIN_EMAILS does for Google. */
  async register(username: string, password: string) {
    this.secret();
    username = username.toLowerCase();
    const admin = (process.env.ADMIN_USERNAMES ?? "")
      .split(",")
      .some((u) => u.trim().toLowerCase() === username);
    try {
      const user = await (this.prisma as any).user.create({
        data: { username, passwordHash: await hashPassword(password), role: admin ? "admin" : "user" },
      });
      return { user, token: await this.session(user) };
    } catch (e: any) {
      if (e?.code === "P2002") throw new ConflictException("Tên đăng nhập đã tồn tại.");
      throw e;
    }
  }

  async loginPassword(username: string, password: string) {
    this.secret();
    const user = await (this.prisma as any).user.findUnique({ where: { username: username.toLowerCase() } });
    // Same message for unknown user and wrong password, so usernames cannot be probed.
    if (!user?.passwordHash || !(await checkPassword(password, user.passwordHash)))
      throw new UnauthorizedException("Sai tên đăng nhập hoặc mật khẩu.");
    return { user, token: await this.session(user) };
  }

  /** A signed-in password account changes its own password; the current one must be right. Google accounts have none. */
  async changePassword(userId: number, current: string, next: string) {
    const user = await (this.prisma as any).user.findUnique({ where: { id: userId } });
    if (!user?.passwordHash) throw new BadRequestException("Tài khoản này đăng nhập bằng Google, không có mật khẩu.");
    if (!(await checkPassword(current, user.passwordHash))) throw new UnauthorizedException("Mật khẩu hiện tại không đúng.");
    await (this.prisma as any).user.update({ where: { id: userId }, data: { passwordHash: await hashPassword(next) } });
  }

  /** User id from a session token, or null when it is missing, forged or expired. */
  async verify(token?: string): Promise<number | null> {
    if (!token) return null;
    try {
      const { sub } = await this.jwt.verifyAsync<{ sub: number }>(token, {
        secret: this.secret(),
      });
      return typeof sub === "number" ? sub : null;
    } catch {
      return null;
    }
  }
}

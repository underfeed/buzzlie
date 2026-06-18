import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";

const SECRET = process.env["SESSION_SECRET"] || "buzzlie-secret-fallback";
const EXPIRE = "7d";

export function createToken(userId: number): string {
  return jwt.sign({ sub: String(userId) }, SECRET, { expiresIn: EXPIRE });
}

export function verifyToken(token: string): number {
  const payload = jwt.verify(token, SECRET) as { sub: string };
  return parseInt(payload.sub, 10);
}

export function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export function verifyPassword(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}

export function extractBearer(authHeader: string | undefined): string | null {
  if (!authHeader?.startsWith("Bearer ")) return null;
  return authHeader.slice(7);
}

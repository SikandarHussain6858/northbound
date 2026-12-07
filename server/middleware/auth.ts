import type { Request, Response, NextFunction } from 'express';
import type { AppDatabase } from '../db.js';
import type { AdminUser } from '../../src/types/auth.js';

export interface AuthenticatedRequest extends Request {
  adminUser?: AdminUser;
  authToken?: string;
}

export function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice('Bearer '.length).trim();
  return token || null;
}

export function createRequireAdminAuth(db: AppDatabase) {
  return async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const token = extractBearerToken(req);
      if (!token) {
        res.status(401).json({ error: 'Authentication required. Please sign in.' });
        return;
      }

      const row = await db.get<{
        token: string;
        expires_at: number;
        id: string;
        email: string;
        name: string;
        role: 'admin';
      }>(
        `
        SELECT s.token, s.expires_at, u.id, u.email, u.name, u.role
        FROM admin_sessions s
        JOIN admin_users u ON u.id = s.user_id
        WHERE s.token = ?
      `,
        token
      );

      if (!row) {
        res.status(401).json({ error: 'Invalid session token. Please sign in again.' });
        return;
      }

      if (Number(row.expires_at) < Date.now()) {
        await db.run('DELETE FROM admin_sessions WHERE token = ?', token);
        res.status(401).json({ error: 'Session expired. Please sign in again.' });
        return;
      }

      req.adminUser = {
        id: row.id,
        email: row.email,
        name: row.name,
        role: row.role
      };
      req.authToken = row.token;
      next();
    } catch (err) {
      next(err);
    }
  };
}

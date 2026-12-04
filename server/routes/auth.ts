import { Router } from 'express';
import crypto from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { verifyPassword } from '../db.js';
import {
  createRequireAdminAuth,
  extractBearerToken,
  type AuthenticatedRequest
} from '../middleware/auth.js';

const SESSION_TTL_MS = 24 * 60 * 60 * 1000;

export function createAuthRouter(db: DatabaseSync): Router {
  const router = Router();
  const requireAdminAuth = createRequireAdminAuth(db);

  router.post('/login', (req, res) => {
    const rawEmail = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const rawPassword = typeof req.body?.password === 'string' ? req.body.password.trim() : '';

    if (!rawEmail || !rawPassword) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }

    // Preserve convenient 'admin' shorthand alias alongside full email
    const lookupEmail = rawEmail === 'admin' ? 'admin@northbound.pk' : rawEmail;

    const userRow = db
      .prepare('SELECT id, email, password_hash, name, role FROM admin_users WHERE email = ?')
      .get(lookupEmail) as
      | { id: string; email: string; password_hash: string; name: string; role: 'admin' }
      | undefined;

    if (!userRow || !verifyPassword(rawPassword, userRow.password_hash)) {
      res.status(401).json({ error: 'Invalid administrator email or password.' });
      return;
    }

    // Prune expired sessions periodically
    db.prepare('DELETE FROM admin_sessions WHERE expires_at < ?').run(Date.now());

    const token = `nb_sess_${crypto.randomBytes(24).toString('hex')}`;
    const expiresAt = Date.now() + SESSION_TTL_MS;

    db.prepare(
      'INSERT INTO admin_sessions (token, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)'
    ).run(token, userRow.id, expiresAt, new Date().toISOString());

    res.json({
      token,
      expiresAt,
      user: {
        id: userRow.id,
        email: userRow.email,
        name: userRow.name,
        role: userRow.role
      }
    });
  });

  router.get('/me', requireAdminAuth, (req: AuthenticatedRequest, res) => {
    res.json({ user: req.adminUser });
  });

  router.post('/logout', (req, res) => {
    const token = extractBearerToken(req);
    if (token) {
      db.prepare('DELETE FROM admin_sessions WHERE token = ?').run(token);
    }
    res.json({ success: true });
  });

  return router;
}

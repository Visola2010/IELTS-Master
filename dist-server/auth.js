import crypto from 'node:crypto';
import { db } from './db.js';
const SESSION_SECRET = process.env.SESSION_SECRET || 'ielts-mastery-local-dev-secret-change-in-production-2026';
const ENCRYPTION_KEY = crypto.createHash('sha256').update(SESSION_SECRET).digest();
export function hashPassword(password) {
    const salt = crypto.randomBytes(16).toString('hex');
    const derived = crypto.scryptSync(password, salt, 64).toString('hex');
    return `${salt}:${derived}`;
}
export function verifyPassword(password, stored) {
    const [salt, keyHex] = stored.split(':');
    if (!salt || !keyHex)
        return false;
    const derived = crypto.scryptSync(password, salt, 64);
    const keyBuf = Buffer.from(keyHex, 'hex');
    if (derived.length !== keyBuf.length)
        return false;
    return crypto.timingSafeEqual(derived, keyBuf);
}
export function encryptSecret(plain) {
    if (!plain)
        return '';
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', ENCRYPTION_KEY, iv);
    const encrypted = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
    const tag = cipher.getAuthTag();
    return `${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`;
}
export function decryptSecret(payload) {
    if (!payload)
        return '';
    const parts = payload.split(':');
    if (parts.length !== 3)
        return '';
    const [ivHex, tagHex, dataHex] = parts;
    const decipher = crypto.createDecipheriv('aes-256-gcm', ENCRYPTION_KEY, Buffer.from(ivHex, 'hex'));
    decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
    const decrypted = Buffer.concat([
        decipher.update(Buffer.from(dataHex, 'hex')),
        decipher.final(),
    ]);
    return decrypted.toString('utf8');
}
export function createSession(userId) {
    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
    db.prepare(`INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)`).run(tokenHash, userId, expiresAt);
    return { token: rawToken, expiresAt };
}
export function deleteSession(rawToken) {
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    db.prepare(`DELETE FROM sessions WHERE token_hash = ?`).run(tokenHash);
}
export function parseCookie(cookieHeader, name) {
    if (!cookieHeader)
        return null;
    const parts = cookieHeader.split(';');
    for (const part of parts) {
        const idx = part.indexOf('=');
        if (idx === -1)
            continue;
        const k = part.slice(0, idx).trim();
        if (k === name)
            return decodeURIComponent(part.slice(idx + 1).trim());
    }
    return null;
}
export function extractToken(req) {
    const auth = req.headers.authorization;
    if (auth && auth.startsWith('Bearer ')) {
        return auth.slice(7).trim();
    }
    const cookieToken = parseCookie(req.headers.cookie, 'ielts_session');
    if (cookieToken)
        return cookieToken;
    return null;
}
export function requireAuth(req, res, next) {
    const token = extractToken(req);
    if (!token) {
        res.status(401).json({ error: 'Authentication required' });
        return;
    }
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    const row = db
        .prepare(`SELECT u.id, u.email, u.name, u.current_band, u.target_band, u.exam_date, u.exam_type,
              u.english_level, u.daily_study_minutes, u.weakest_section, u.reminder_time,
              u.email_reminders, u.push_reminders, u.weekly_report_enabled, u.theme,
              u.onboarding_completed, u.created_at, s.expires_at
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ?`)
        .get(tokenHash);
    if (!row) {
        res.status(401).json({ error: 'Invalid or expired session' });
        return;
    }
    if (new Date(row.expires_at).getTime() < Date.now()) {
        db.prepare(`DELETE FROM sessions WHERE token_hash = ?`).run(tokenHash);
        res.status(401).json({ error: 'Session expired. Please sign in again.' });
        return;
    }
    req.user = row;
    req.sessionToken = token;
    next();
}

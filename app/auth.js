import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { pool, transaction } from './database.js';

const derive = promisify(scrypt);
const scryptOptions = { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 };

export function configuration() {
    const production = process.env.APP_ENV === 'production';
    const memberPassword = process.env.DEMO_MEMBER_PASSWORD || 'MemberDemo2026!';
    const librarianPassword = process.env.DEMO_LIBRARIAN_PASSWORD || 'LibraryDemo2026!';
    const secret = process.env.SESSION_SECRET || randomBytes(48).toString('hex');

    if (production && (
        (process.env.SESSION_SECRET || '').length < 32 ||
        (process.env.PGPASSWORD || process.env.DATABASE_URL || '').length < 16 ||
        (process.env.DEMO_MEMBER_PASSWORD || '').length < 12 ||
        (process.env.DEMO_LIBRARIAN_PASSWORD || '').length < 12 ||
        [memberPassword, librarianPassword].some((password) => (
            password === 'MemberDemo2026!' || password === 'LibraryDemo2026!'
        )) ||
        memberPassword === librarianPassword
    )) {
        throw new Error('Production needs a session secret, database password, and distinct private demo passwords.');
    }
    if (memberPassword.length > 128 || librarianPassword.length > 128) {
        throw new Error('Demo passwords must be at most 128 characters.');
    }
    return {
        production, secret,
        accounts: [
            { username: 'jdoe', role: 'Member', password: memberPassword },
            { username: 'lib_sarah', role: 'Librarian', password: librarianPassword }
        ]
    };
}

async function hashPassword(password) {
    const salt = randomBytes(16);
    const digest = await derive(password, salt, 64, scryptOptions);
    return `scrypt:${salt.toString('hex')}:${digest.toString('hex')}`;
}

async function verifyPassword(password, stored) {
    const match = /^scrypt:([0-9a-f]{32}):([0-9a-f]{128})$/.exec(stored ?? '');
    if (!match) return false;
    const digest = await derive(password, Buffer.from(match[1], 'hex'), 64, scryptOptions);
    return timingSafeEqual(digest, Buffer.from(match[2], 'hex'));
}

export async function prepareAccounts(accounts) {
    await transaction(async (client) => {
        for (const account of accounts) {
            const { rows } = await client.query(`
                SELECT user_id, passwordhash FROM public.app_user
                WHERE username = $1 AND role = $2 FOR UPDATE
            `, [account.username, account.role]);
            const user = rows[0];
            if (!user) throw new Error(`Missing demo account: ${account.username}`);
            if (await verifyPassword(account.password, user.passwordhash)) continue;
            await client.query('UPDATE public.app_user SET passwordhash = $1 WHERE user_id = $2', [
                await hashPassword(account.password), user.user_id
            ]);
        }
    });
}

export async function signIn(username, password, dummyHash) {
    const { rows } = await pool.query(`
        SELECT user_id, first_name, last_name, role, passwordhash
        FROM public.app_user WHERE username = $1 AND role IN ('Member', 'Librarian')
    `, [username]);
    const user = rows[0];
    const valid = await verifyPassword(password, user?.passwordhash ?? dummyHash);
    if (!user?.passwordhash || !valid) return null;
    return { id: user.user_id, name: `${user.first_name} ${user.last_name}`, role: user.role };
}

export function makeDummyHash() {
    return hashPassword(randomBytes(32).toString('hex'));
}

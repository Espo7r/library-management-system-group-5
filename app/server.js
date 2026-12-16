import { randomBytes, timingSafeEqual } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import express from 'express';
import session from 'express-session';
import connectPgSimple from 'connect-pg-simple';
import { rateLimit } from 'express-rate-limit';
import { configuration, makeDummyHash, prepareAccounts, signIn } from './auth.js';
import {
    bookOptions, borrowBook, catalog, createBook, deleteBook, findBook, memberLoans, migrate, pool,
    returnLoan, updateBook
} from './database.js';

const app = express();
const { production, secret, accounts } = configuration();
const PgSessionStore = connectPgSimple(session);
const cookieOptions = { httpOnly: true, sameSite: 'lax', secure: production };

app.disable('x-powered-by');
if (production) app.set('trust proxy', 1);
app.set('view engine', 'ejs');
app.set('views', fileURLToPath(new URL('./views/', import.meta.url)));
app.use((_req, res, next) => {
    res.set({
        'Content-Security-Policy': "default-src 'none'; style-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
        'X-Content-Type-Options': 'nosniff',
        'Referrer-Policy': 'same-origin'
    });
    next();
});
app.use('/assets', express.static(fileURLToPath(new URL('./public/', import.meta.url))));
app.get('/health', async (_req, res) => {
    try {
        await pool.query('SELECT 1');
        res.type('text').send('ok');
    } catch {
        res.status(503).type('text').send('unavailable');
    }
});

app.use(express.urlencoded({ extended: false, limit: '12kb', parameterLimit: 20 }));
app.use(session({
    name: 'library.sid',
    secret,
    store: new PgSessionStore({ pool, schemaName: 'public', tableName: 'web_session' }),
    resave: false,
    saveUninitialized: false,
    cookie: { ...cookieOptions, maxAge: 8 * 60 * 60 * 1000 }
}));
app.use((req, res, next) => {
    res.set('Cache-Control', 'no-store');
    res.locals.user = req.session.user ?? null;
    res.locals.csrf = req.session.csrf ?? null;
    res.locals.message = req.session.message ?? null;
    if (req.method === 'GET' && req.session.message) delete req.session.message;
    next();
});

function page(res, view, title, data = {}) {
    return res.render('layout', { page: view, title, ...data });
}

function showError(res, status, title, detail) {
    return page(res.status(status), 'error', title, { detail });
}

function csrf(req, res, next) {
    const expected = req.session.csrf;
    const supplied = req.body?.csrf;
    if (typeof supplied !== 'string' || !/^[a-f0-9]{64}$/.test(supplied) || !expected ||
        !timingSafeEqual(Buffer.from(expected), Buffer.from(supplied))) {
        return showError(res, 403, 'Form expired', 'Go back, refresh the page, and submit the form again.');
    }
    next();
}

function requireUser(req, res, next) {
    if (!req.session.user) return res.redirect(303, '/login');
    next();
}

function requireRole(role) {
    return (req, res, next) => {
        if (req.session.user.role !== role) {
            return showError(res, 403, 'Access denied', 'This page is unavailable for your account.');
        }
        next();
    };
}

function idFrom(value) {
    return typeof value === 'string' && /^[1-9]\d{0,9}$/.test(value) && Number(value) <= 2147483647
        ? Number(value) : null;
}

function textFrom(value) {
    return typeof value === 'string' ? value.trim() : '';
}

function readBookForm(body) {
    const book = Object.fromEntries(
        ['title', 'isbn', 'publication_year', 'author_id', 'category_id', 'publisher_id']
            .map((key) => [key, textFrom(body[key])])
    );
    const ids = [book.author_id, book.category_id, book.publisher_id].map(idFrom);
    const year = book.publication_year ? Number(book.publication_year) : null;

    if (!book.title || book.title.length > 150 || !book.isbn || book.isbn.length > 20) {
        return { book, error: 'Enter a title of up to 150 characters and an ISBN of up to 20 characters.' };
    }
    if (year !== null && (!/^-?\d{1,4}$/.test(book.publication_year) || year === 0)) {
        return { book, error: 'Enter a year between −9999 and 9999, excluding zero.' };
    }
    if ([book.author_id, book.category_id, book.publisher_id].some((value, index) => value && !ids[index])) {
        return { book, error: 'Choose an author, category, and publisher from the available options.' };
    }
    return { book, values: [book.title, book.isbn, year, ...ids] };
}

async function showBookForm(res, id, book, error = null, status = 200) {
    return page(res.status(status), 'book-form', id ? 'Edit book' : 'Add book', {
        id, book, error, ...await bookOptions()
    });
}

async function saveBook(req, res, id = null) {
    const { book, values, error } = readBookForm(req.body);
    if (error) return showBookForm(res, id, book, error, 422);
    try {
        if (id) {
            if (!await updateBook(id, values)) {
                return showError(res, 404, 'Book unavailable', 'This book has been removed from the catalog.');
            }
        } else {
            await createBook(values);
        }
    } catch (databaseError) {
        if (databaseError.constraint === 'book_isbn_key') {
            return showBookForm(res, id, book, 'A book with this ISBN already exists.', 409);
        }
        if (databaseError.code === '23503') {
            return showBookForm(res, id, book, 'A selected option is no longer available.', 422);
        }
        if (databaseError.code === '22021') {
            return showBookForm(res, id, book, 'Remove invalid characters and try again.', 422);
        }
        throw databaseError;
    }
    req.session.message = id ? 'Book updated.' : 'Book added with one available copy.';
    return res.redirect(303, '/');
}

const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 15,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    skipSuccessfulRequests: true,
    handler: (_req, res) => showError(res, 429, 'Try again later', 'Too many sign-in attempts. Wait 15 minutes before trying again.')
});

app.get('/login', (req, res) => {
    if (req.session.user) return res.redirect(303, '/');
    req.session.csrf ??= randomBytes(32).toString('hex');
    res.locals.csrf = req.session.csrf;
    return page(res, 'login', 'Sign in', { error: null, username: '' });
});

const dummyHash = await makeDummyHash();
app.post('/login', csrf, loginLimiter, async (req, res) => {
    const username = textFrom(req.body.username).toLowerCase();
    const password = req.body.password;
    const user = username.length <= 50 && typeof password === 'string' && password.length <= 128
        ? await signIn(username, password, dummyHash) : null;

    if (!user) {
        return page(res.status(401), 'login', 'Sign in', {
            error: 'Check your username and password.', username: username.slice(0, 50)
        });
    }
    await new Promise((resolve, reject) => req.session.regenerate((error) => error ? reject(error) : resolve()));
    req.session.user = user;
    req.session.csrf = randomBytes(32).toString('hex');
    req.session.save((error) => error ? res.status(503).type('text').send('Unable to sign in. Try again.') : res.redirect(303, '/'));
});

app.use(requireUser);
app.post('/logout', csrf, (req, res, next) => {
    req.session.destroy((error) => {
        if (error) return next(error);
        res.clearCookie('library.sid', cookieOptions);
        return res.redirect(303, '/login');
    });
});

app.get('/', async (req, res) => {
    const term = textFrom(req.query.q).replaceAll('\0', '').slice(0, 150);
    return page(res, 'catalog', 'Book catalog', { term, books: await catalog(term) });
});

app.get('/loans', requireRole('Member'), async (req, res) => (
    page(res, 'loans', 'My loans', { loans: await memberLoans(req.session.user.id) })
));

const member = requireRole('Member');
app.post('/books/:id/borrow', member, csrf, async (req, res) => {
    const id = idFrom(req.params.id);
    if (!id) return showError(res, 404, 'Book unavailable', 'This book could not be found.');
    const result = await borrowBook(id, req.session.user.id);
    if (result === 'missing') return showError(res, 404, 'Book unavailable', 'This book could not be found.');
    if (result === 'unavailable') {
        req.session.message = 'That book is no longer available. Choose another title or try again later.';
        return res.redirect(303, '/');
    }
    req.session.message = 'Book borrowed. It is due in 14 days.';
    return res.redirect(303, '/loans');
});

app.post('/loans/:id/return', member, csrf, async (req, res) => {
    const id = idFrom(req.params.id);
    if (!id || await returnLoan(id, req.session.user.id) === 'missing') {
        return showError(res, 404, 'Loan unavailable', 'This active loan could not be found.');
    }
    req.session.message = 'Book returned. Thank you!';
    return res.redirect(303, '/loans');
});

const librarian = requireRole('Librarian');
app.get('/books/new', librarian, (_req, res) => showBookForm(res, null, {}));
app.post('/books', librarian, csrf, (req, res) => saveBook(req, res));

app.get('/books/:id/edit', librarian, async (req, res) => {
    const id = idFrom(req.params.id);
    const book = id && await findBook(id);
    if (!book) return showError(res, 404, 'Book unavailable', 'This book could not be found.');
    return showBookForm(res, id, book);
});

app.post('/books/:id/edit', librarian, csrf, (req, res) => {
    const id = idFrom(req.params.id);
    if (!id) return showError(res, 404, 'Book unavailable', 'This book could not be found.');
    return saveBook(req, res, id);
});

app.get('/books/:id/delete', librarian, async (req, res) => {
    const id = idFrom(req.params.id);
    const book = id && await findBook(id);
    if (!book) return showError(res, 404, 'Book unavailable', 'This book could not be found.');
    return page(res, 'delete-book', 'Delete book', { book });
});

app.post('/books/:id/delete', librarian, csrf, async (req, res) => {
    const id = idFrom(req.params.id);
    if (!id) return showError(res, 404, 'Book unavailable', 'This book could not be found.');
    let result;
    try {
        result = await deleteBook(id);
    } catch (error) {
        if (error.code !== '23503') throw error;
        result = 'has_history';
    }
    if (result === 'missing') return showError(res, 404, 'Book unavailable', 'This book could not be found.');
    if (result === 'has_history') {
        return showError(res, 409, 'Book has loan history', 'This book must stay in the catalog to preserve its loan records.');
    }
    req.session.message = 'Book deleted.';
    return res.redirect(303, '/');
});

app.use((_req, res) => showError(res, 404, 'Page unavailable', 'Check the address or return to the catalog.'));
app.use((error, _req, res, next) => {
    if (res.headersSent) return next(error);
    if (error.status === 400 || error.status === 413) {
        return res.status(error.status).type('text').send('The request could not be processed.');
    }
    console.error('Request failed:', error.code ?? error.name);
    return res.status(500).type('text').send('An unexpected error occurred. Try again.');
});

await migrate();
await prepareAccounts(accounts);
const server = app.listen(3000, '0.0.0.0', () => console.log('Library web service listening on port 3000'));

process.once('SIGTERM', () => server.close(() => pool.end()));

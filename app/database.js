import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import pg from 'pg';

export const pool = new pg.Pool({ connectionTimeoutMillis: 5000 });
pool.on('error', (error) => console.error('Idle database connection failed:', error.message));

export async function transaction(operation) {
    const client = await pool.connect();
    try {
        await client.query('BEGIN');
        const result = await operation(client);
        await client.query('COMMIT');
        return result;
    } catch (error) {
        await client.query('ROLLBACK');
        throw error;
    } finally {
        client.release();
    }
}

export async function migrate() {
    const directory = new URL('../db/migrations/', import.meta.url);
    const files = (await readdir(directory)).filter((file) => file.endsWith('.sql')).sort();
    await transaction(async (client) => {
        await client.query('SELECT pg_advisory_xact_lock(34105)');
        await client.query(`
            CREATE TABLE IF NOT EXISTS public.schema_migration (
                filename text PRIMARY KEY,
                checksum text NOT NULL,
                applied_at timestamptz NOT NULL DEFAULT now()
            )
        `);
        for (const filename of files) {
            const sql = await readFile(new URL(filename, directory), 'utf8');
            const checksum = createHash('sha256').update(sql.replaceAll('\r\n', '\n')).digest('hex');
            const { rows } = await client.query(
                'SELECT checksum FROM public.schema_migration WHERE filename = $1', [filename]
            );
            if (rows.length) {
                if (rows[0].checksum !== checksum) {
                    throw new Error(`An applied migration was edited: ${filename}`);
                }
                continue;
            }
            await client.query(sql);
            await client.query(
                'INSERT INTO public.schema_migration (filename, checksum) VALUES ($1, $2)',
                [filename, checksum]
            );
        }
    });
}

export async function catalog(term) {
    const { rows } = await pool.query(`
        SELECT book.book_id, book.isbn, book.title, book.publication_year, book.number_of_copies,
               author.first_name, author.last_name, category.category_name, publisher.publisher_name,
               (SELECT count(*)::int FROM public.book_copy AS copy
                WHERE copy.book_id = book.book_id AND copy.copy_status = 'Available'
                  AND NOT EXISTS (
                      SELECT 1 FROM public.loan
                      WHERE loan.copy_id = copy.copy_id AND loan.return_date IS NULL
                  )) AS available
        FROM public.book
        LEFT JOIN public.author USING (author_id)
        LEFT JOIN public.category USING (category_id)
        LEFT JOIN public.publisher USING (publisher_id)
        WHERE $1 = '' OR strpos(lower(concat_ws(' ', book.title, author.first_name, author.last_name,
                                                 book.isbn, category.category_name)), lower($1)) > 0
        ORDER BY lower(book.title), book.book_id
    `, [term]);
    return rows;
}

export async function bookOptions() {
    const [authors, categories, publishers] = await Promise.all([
        pool.query(`SELECT author_id AS id, concat_ws(' ', first_name, last_name) AS name
                    FROM public.author ORDER BY last_name, first_name, id`),
        pool.query('SELECT category_id AS id, category_name AS name FROM public.category ORDER BY name'),
        pool.query('SELECT publisher_id AS id, publisher_name AS name FROM public.publisher ORDER BY name')
    ]);
    return { authors: authors.rows, categories: categories.rows, publishers: publishers.rows };
}

export async function findBook(id) {
    const { rows } = await pool.query('SELECT * FROM public.book WHERE book_id = $1', [id]);
    return rows[0];
}

export async function createBook(values) {
    return transaction(async (client) => {
        const { rows } = await client.query(`
            INSERT INTO public.book (title, isbn, publication_year, author_id, category_id, publisher_id)
            VALUES ($1, $2, $3, $4, $5, $6) RETURNING book_id
        `, values);
        await client.query(
            "INSERT INTO public.book_copy (book_id, copy_status) VALUES ($1, 'Available')",
            [rows[0].book_id]
        );
    });
}

export async function updateBook(id, values) {
    const result = await pool.query(`
        UPDATE public.book
        SET title = $1, isbn = $2, publication_year = $3, author_id = $4, category_id = $5, publisher_id = $6
        WHERE book_id = $7
    `, [...values, id]);
    return result.rowCount === 1;
}

export async function deleteBook(id) {
    return transaction(async (client) => {
        const book = await client.query('SELECT book_id FROM public.book WHERE book_id = $1 FOR UPDATE', [id]);
        if (!book.rowCount) return 'missing';

        const { rows } = await client.query(`
            SELECT EXISTS (
                SELECT 1 FROM public.loan
                JOIN public.book_copy USING (copy_id)
                WHERE book_copy.book_id = $1
            ) AS has_history
        `, [id]);
        if (rows[0].has_history) return 'has_history';

        await client.query('DELETE FROM public.book_copy WHERE book_id = $1', [id]);
        await client.query('DELETE FROM public.book WHERE book_id = $1', [id]);
        return 'deleted';
    });
}

export async function memberLoans(memberId) {
    const { rows } = await pool.query(`
        SELECT loan.loan_id, book.title, loan.borrow_date::text, loan.due_date::text, loan.return_date::text,
               CASE WHEN loan.return_date IS NULL AND loan.due_date < current_date
                    THEN 'Overdue' ELSE loan.return_status END AS status
        FROM public.loan
        JOIN public.book_copy USING (copy_id)
        JOIN public.book USING (book_id)
        WHERE loan.member_id = $1
        ORDER BY loan.borrow_date DESC, loan.loan_id DESC
    `, [memberId]);
    return rows;
}

export async function borrowBook(bookId, memberId) {
    return transaction(async (client) => {
        const book = await client.query(
            'SELECT book_id FROM public.book WHERE book_id = $1 FOR KEY SHARE', [bookId]
        );
        if (!book.rowCount) return 'missing';

        const copy = await client.query(`
            SELECT copy.copy_id
            FROM public.book_copy AS copy
            WHERE copy.book_id = $1
              AND copy.copy_status = 'Available'
              AND NOT EXISTS (
                  SELECT 1 FROM public.loan
                  WHERE loan.copy_id = copy.copy_id AND loan.return_date IS NULL
              )
            ORDER BY copy.copy_id
            FOR UPDATE OF copy SKIP LOCKED
            LIMIT 1
        `, [bookId]);
        if (!copy.rowCount) return 'unavailable';

        const librarian = await client.query(
            'SELECT librarian_id FROM public.librarian ORDER BY librarian_id LIMIT 1'
        );
        if (!librarian.rowCount) throw new Error('A librarian account is required to create a loan.');

        await client.query(`
            INSERT INTO public.loan (member_id, librarian_id, copy_id, borrow_date, due_date, return_status)
            VALUES ($1, $2, $3, current_date, current_date + 14, 'Borrowed')
        `, [memberId, librarian.rows[0].librarian_id, copy.rows[0].copy_id]);
        await client.query("UPDATE public.book_copy SET copy_status = 'Borrowed' WHERE copy_id = $1", [
            copy.rows[0].copy_id
        ]);
        return 'borrowed';
    });
}

export async function returnLoan(loanId, memberId) {
    return transaction(async (client) => {
        const loan = await client.query(`
            SELECT copy_id FROM public.loan
            WHERE loan_id = $1 AND member_id = $2 AND return_date IS NULL
            FOR UPDATE
        `, [loanId, memberId]);
        if (!loan.rowCount) return 'missing';

        await client.query(`
            UPDATE public.loan
            SET return_date = current_date,
                return_status = CASE WHEN due_date < current_date THEN 'Late Return' ELSE 'Returned' END
            WHERE loan_id = $1
        `, [loanId]);
        await client.query("UPDATE public.book_copy SET copy_status = 'Available' WHERE copy_id = $1", [
            loan.rows[0].copy_id
        ]);
        return 'returned';
    });
}

ALTER TABLE public.book
    ADD COLUMN author_id integer REFERENCES public.author(author_id);

UPDATE public.book AS book
SET author_id = author.author_id
FROM (
    VALUES ('9780451524935', 'George', 'Orwell'),
           ('9780441172719', 'Frank', 'Herbert'),
           ('9780062316097', 'Yuval Noah', 'Harari'),
           ('9780140449334', 'Marcus', 'Aurelius'),
           ('9780374533557', 'Daniel', 'Kahneman')
) AS sample(isbn, first_name, last_name)
JOIN public.author AS author USING (first_name, last_name)
WHERE book.isbn = sample.isbn;

CREATE SEQUENCE public.book_copy_copy_id_seq AS integer
    OWNED BY public.book_copy.copy_id;
ALTER TABLE public.book_copy ALTER COLUMN copy_id
    SET DEFAULT nextval('public.book_copy_copy_id_seq'::regclass);

SELECT setval('public.book_book_id_seq', greatest(
    coalesce((SELECT max(book_id)::bigint + 1 FROM public.book), 1),
    (SELECT last_value + is_called::integer FROM public.book_book_id_seq)
), false);

SELECT setval('public.category_category_id_seq', greatest(
    coalesce((SELECT max(category_id)::bigint + 1 FROM public.category), 1),
    (SELECT last_value + is_called::integer FROM public.category_category_id_seq)
), false);

SELECT setval('public.book_copy_copy_id_seq',
    coalesce((SELECT max(copy_id)::bigint + 1 FROM public.book_copy), 1),
    false);

UPDATE public.book AS book
SET number_of_copies = (
    SELECT count(*) FROM public.book_copy AS copy WHERE copy.book_id = book.book_id
);

ALTER TABLE public.book
    ALTER COLUMN number_of_copies SET DEFAULT 0,
    ALTER COLUMN number_of_copies SET NOT NULL,
    ADD CONSTRAINT book_number_of_copies_nonnegative CHECK (number_of_copies >= 0);

CREATE FUNCTION public.update_book_copy_count() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
    IF TG_OP = 'UPDATE' THEN
        IF OLD.book_id = NEW.book_id THEN
            RETURN NULL;
        END IF;
        PERFORM 1 FROM public.book
        WHERE book_id IN (OLD.book_id, NEW.book_id) ORDER BY book_id FOR NO KEY UPDATE;
    END IF;

    IF TG_OP IN ('DELETE', 'UPDATE') THEN
        UPDATE public.book SET number_of_copies = number_of_copies - 1
        WHERE book_id = OLD.book_id;
    END IF;

    IF TG_OP IN ('INSERT', 'UPDATE') THEN
        UPDATE public.book SET number_of_copies = number_of_copies + 1
        WHERE book_id = NEW.book_id;
    END IF;

    RETURN NULL;
END;
$$;

CREATE TRIGGER update_book_copy_count
AFTER INSERT OR UPDATE OF book_id OR DELETE ON public.book_copy
FOR EACH ROW EXECUTE FUNCTION public.update_book_copy_count();

CREATE INDEX book_copy_book_idx ON public.book_copy (book_id);
CREATE INDEX loan_copy_idx ON public.loan (copy_id);
CREATE INDEX loan_member_idx ON public.loan (member_id);

ALTER TABLE public.app_user ALTER COLUMN passwordhash DROP NOT NULL;
UPDATE public.app_user SET passwordhash = NULL WHERE passwordhash ~ '^hash_pass_[0-9]+$';

CREATE TABLE public.web_session (
    sid varchar PRIMARY KEY,
    sess json NOT NULL,
    expire timestamp(6) NOT NULL
);

CREATE INDEX web_session_expire_idx ON public.web_session (expire);

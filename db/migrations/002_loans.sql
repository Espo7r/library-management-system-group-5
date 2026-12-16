CREATE SEQUENCE public.loan_loan_id_seq AS integer
    OWNED BY public.loan.loan_id;
ALTER TABLE public.loan ALTER COLUMN loan_id
    SET DEFAULT nextval('public.loan_loan_id_seq'::regclass);

SELECT setval('public.loan_loan_id_seq',
    coalesce((SELECT max(loan_id)::bigint + 1 FROM public.loan), 1),
    false);

CREATE UNIQUE INDEX loan_one_active_copy_idx
    ON public.loan (copy_id)
    WHERE return_date IS NULL;

CREATE INDEX loan_member_active_idx
    ON public.loan (member_id, loan_id DESC)
    WHERE return_date IS NULL;

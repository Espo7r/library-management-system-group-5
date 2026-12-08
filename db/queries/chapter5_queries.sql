-- 1. Which titles did members borrow, and who issued each loan?
SELECT loan.loan_id, book.title,
       concat_ws(' ', member_user.first_name, member_user.last_name) AS member_name,
       concat_ws(' ', librarian_user.first_name, librarian_user.last_name) AS librarian_name,
       loan.borrow_date, loan.due_date, loan.return_status
FROM public.loan AS loan
JOIN public.book_copy AS copy ON copy.copy_id = loan.copy_id
JOIN public.book AS book ON book.book_id = copy.book_id
JOIN public.member AS member ON member.member_id = loan.member_id
JOIN public.app_user AS member_user ON member_user.user_id = member.member_id
JOIN public.librarian AS librarian ON librarian.librarian_id = loan.librarian_id
JOIN public.app_user AS librarian_user ON librarian_user.user_id = librarian.librarian_id
ORDER BY loan.borrow_date DESC, loan.loan_id;

-- 2. How many titles and physical copies are in each category?
SELECT category.category_name, count(book.book_id) AS title_count,
       coalesce(sum(book.number_of_copies), 0) AS copy_count
FROM public.category AS category
LEFT JOIN public.book AS book ON book.category_id = category.category_id
GROUP BY category.category_id, category.category_name
ORDER BY title_count DESC, category.category_name;

-- 3. Which titles have an available copy with no active loan?
SELECT book.book_id, book.isbn, book.title
FROM public.book AS book
WHERE EXISTS (
    SELECT 1 FROM public.book_copy AS copy
    WHERE copy.book_id = book.book_id AND copy.copy_status = 'Available'
      AND NOT EXISTS (
          SELECT 1 FROM public.loan AS loan
          WHERE loan.copy_id = copy.copy_id AND loan.return_date IS NULL
      )
)
ORDER BY book.title, book.book_id;

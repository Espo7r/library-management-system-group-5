--
-- PostgreSQL database dump
--

\restrict Vl9Gewz52B7XgStNxxbu0yoCZJjVz7BVxnoNE60Ft0zESDw1BWkpoBltAXVLNEG

-- Dumped from database version 16.15 (Debian 16.15-1.pgdg13+2)
-- Dumped by pg_dump version 16.15 (Debian 16.15-1.pgdg13+2)

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Data for Name: app_user; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.app_user VALUES (1, 'jdoe', 'hash_pass_101', 'Member', 'John', 'Doe', 'john.doe@example.com');
INSERT INTO public.app_user VALUES (2, 'asmith', 'hash_pass_102', 'Member', 'Alice', 'Smith', 'alice.smith@example.com');
INSERT INTO public.app_user VALUES (3, 'mbrown', 'hash_pass_103', 'Member', 'Michael', 'Brown', 'michael.brown@example.com');
INSERT INTO public.app_user VALUES (4, 'edavis', 'hash_pass_104', 'Member', 'Emily', 'Davis', 'emily.davis@example.com');
INSERT INTO public.app_user VALUES (5, 'dwilson', 'hash_pass_105', 'Member', 'David', 'Wilson', 'david.wilson@example.com');
INSERT INTO public.app_user VALUES (6, 'lib_sarah', 'hash_pass_201', 'Librarian', 'Sarah', 'Miller', 'sarah.miller@library.com');
INSERT INTO public.app_user VALUES (7, 'lib_james', 'hash_pass_202', 'Librarian', 'James', 'Taylor', 'james.taylor@library.com');
INSERT INTO public.app_user VALUES (8, 'lib_laura', 'hash_pass_203', 'Librarian', 'Laura', 'Anderson', 'laura.anderson@library.com');


--
-- Data for Name: author; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.author VALUES (1, 'George', 'Orwell');
INSERT INTO public.author VALUES (2, 'Frank', 'Herbert');
INSERT INTO public.author VALUES (3, 'Yuval Noah', 'Harari');
INSERT INTO public.author VALUES (4, 'Marcus', 'Aurelius');
INSERT INTO public.author VALUES (5, 'Daniel', 'Kahneman');


--
-- Data for Name: category; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.category VALUES (1, 'Fiction');
INSERT INTO public.category VALUES (2, 'Science Fiction');
INSERT INTO public.category VALUES (3, 'History');
INSERT INTO public.category VALUES (4, 'Philosophy');
INSERT INTO public.category VALUES (5, 'Psychology');


--
-- Data for Name: publisher; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.publisher VALUES (1, 'Penguin Random House');
INSERT INTO public.publisher VALUES (2, 'HarperCollins');
INSERT INTO public.publisher VALUES (3, 'Simon & Schuster');
INSERT INTO public.publisher VALUES (4, 'Macmillan Publishers');
INSERT INTO public.publisher VALUES (5, 'Oxford University Press');


--
-- Data for Name: book; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.book VALUES (1, '9780451524935', '1984', 1949, 5, 1, 1);
INSERT INTO public.book VALUES (2, '9780441172719', 'Dune', 1965, 4, 4, 2);
INSERT INTO public.book VALUES (3, '9780062316097', 'Sapiens: A Brief History of Humankind', 2011, 3, 2, 3);
INSERT INTO public.book VALUES (4, '9780140449334', 'Meditations', 180, 6, 5, 4);
INSERT INTO public.book VALUES (5, '9780374533557', 'Thinking, Fast and Slow', 2011, 2, 3, 5);


--
-- Data for Name: book_copy; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.book_copy VALUES (1, 1, 'Available');
INSERT INTO public.book_copy VALUES (2, 2, 'Borrowed');
INSERT INTO public.book_copy VALUES (3, 3, 'Available');
INSERT INTO public.book_copy VALUES (4, 4, 'Borrowed');
INSERT INTO public.book_copy VALUES (5, 5, 'Available');


--
-- Data for Name: librarian; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.librarian VALUES (6, 'EMP-101', 'Morning');
INSERT INTO public.librarian VALUES (7, 'EMP-102', 'Afternoon');
INSERT INTO public.librarian VALUES (8, 'EMP-103', 'Evening');


--
-- Data for Name: member; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.member VALUES (1, 'MEM-2026-001', '555-0101');
INSERT INTO public.member VALUES (2, 'MEM-2026-002', '555-0102');
INSERT INTO public.member VALUES (3, 'MEM-2026-003', '555-0103');
INSERT INTO public.member VALUES (4, 'MEM-2026-004', '555-0104');
INSERT INTO public.member VALUES (5, 'MEM-2026-005', '555-0105');


--
-- Data for Name: loan; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.loan VALUES (1, 1, 6, 1, '2026-11-01', '2026-11-15', '2026-11-12', 'Returned');
INSERT INTO public.loan VALUES (2, 2, 7, 2, '2026-11-10', '2026-11-24', NULL, 'Borrowed');
INSERT INTO public.loan VALUES (3, 3, 8, 3, '2026-11-05', '2026-11-19', '2026-11-18', 'Returned');
INSERT INTO public.loan VALUES (4, 4, 6, 4, '2026-11-15', '2026-11-29', NULL, 'Borrowed');
INSERT INTO public.loan VALUES (5, 5, 7, 5, '2026-11-02', '2026-11-16', '2026-11-20', 'Late Return');


--
-- Name: book_book_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.book_book_id_seq', (SELECT max(book_id) FROM public.book));


--
-- Name: category_category_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.category_category_id_seq', (SELECT max(category_id) FROM public.category));


--
-- PostgreSQL database dump complete
--

\unrestrict Vl9Gewz52B7XgStNxxbu0yoCZJjVz7BVxnoNE60Ft0zESDw1BWkpoBltAXVLNEG


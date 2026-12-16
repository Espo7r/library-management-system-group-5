# Library Management System

## Live demo

The application is published at [librarymanagement5.me](https://librarymanagement5.me). The free Render service may take about a minute to wake after 15 minutes without traffic.

| Role | Username | Password | Permissions |
| --- | --- | --- | --- |
| Member | `jdoe` | `Mbr-fc,a2,23,cb,d5,ba,a8,8c,79,8e,47,27,e7,53,65,fb,1a,8f!` | Browse and search the catalog, borrow available books, return active loans, and view personal loans |
| Librarian | `lib_sarah` | `Lib-f5,59,26,e0,9d,98,5a,a5,8e,f8,5e,eb,f4,63,cd,7f,f1,87!` | Browse, search, add, edit, and delete books |

These are shared public demo credentials. Anyone can sign in, and the librarian demo account can change the shared catalog. The application has no separate Admin role; Librarian is its highest-privilege application role.

CMPE341 Database Design and Management, Group 5, Atılım University. The application uses PostgreSQL and a Node.js web interface to demonstrate a library catalog and loans.

## Group members

- Derviş Umut Erdoğan
- Sertan Yüksel
- Yusuf Arda Ay
- Yalın Uzun

## Run locally

This section is for running the project on your own computer. The `localhost` address below only works while the local Docker services are running; it is not the public website. For the hosted site and its demo accounts, use the Live demo section above. Local demo passwords below are different from the hosted demo passwords.

Install and start Docker with the Compose plugin. Run the following command from the repository root.

```sh
docker compose up
```

After the containers start, open `http://localhost:3000` on the same computer. The initial startup creates the PostgreSQL tables, loads the sample data, applies migrations, and prepares the two local demo accounts.

| Local role | Local username | Local password | Permissions |
| --- | --- | --- | --- |
| Member | `jdoe` | `MemberDemo2026!` | Browse and search the catalog, borrow available books, return active loans, and view your own loans |
| Librarian | `lib_sarah` | `LibraryDemo2026!` | Browse, search, add, edit, and delete books |

New books start with one available physical copy. Members can borrow an available copy from the catalog; each loan is due in 14 days and can be returned from **My loans**. Books with loan records stay in the catalog to preserve their history.

Compose keeps PostgreSQL data in a named volume. `docker compose down` stops the services and keeps the data. Existing volumes from the original repository are upgraded on startup. When changing the application source, use `docker compose up --build`. If port 3000 is already in use, set `WEB_PORT` in an untracked `.env` file.

## Chapter 5 queries

Run the three queries in PostgreSQL from the repository root.

```sh
docker compose exec -T db psql -U postgres -d library_db -v ON_ERROR_STOP=1 < db/queries/chapter5_queries.sql
```

In PowerShell, pipe the contents of the SQL file to `psql`.

```powershell
Get-Content -Raw db/queries/chapter5_queries.sql | docker compose exec -T db psql -U postgres -d library_db -v ON_ERROR_STOP=1
```

On a fresh database, the join returns five loan records. The grouped query returns five categories with one title and one copy each. The subquery returns *1984*, *Sapiens: A Brief History of Humankind*, and *Thinking, Fast and Slow*.

## Server configuration

Keep the web port bound to loopback and publish it through a trusted HTTPS reverse proxy. PostgreSQL is accessible inside the Compose network. For a new server volume, put `APP_ENV=production`, either `POSTGRES_PASSWORD` or `DATABASE_URL`, `SESSION_SECRET`, `DEMO_MEMBER_PASSWORD`, and `DEMO_LIBRARIAN_PASSWORD` in a private `.env` file. Use a random database password of at least 16 characters, a random session secret of at least 32 characters, and distinct private demo passwords of at least 12 characters. The reverse proxy should send `X-Forwarded-Proto: https` and set `X-Forwarded-For` to the connecting client's IP.

## Publish for free with Render and Neon

This project includes a Render Blueprint in `render.yaml`. Create a free PostgreSQL project on Neon, then use its connection string as `DATABASE_URL` in Render. Set different private values for `DEMO_MEMBER_PASSWORD` and `DEMO_LIBRARIAN_PASSWORD`; Render generates `SESSION_SECRET`. On first startup, the app initializes a new empty PostgreSQL database with the sample schema and data before applying migrations.

Add `librarymanagement5.me` as a custom domain in Render, then point the domain to the Render service from Cloudflare DNS. Render provides managed HTTPS. The free Render web service sleeps after 15 minutes without traffic and takes about a minute to wake up. Neon Free has usage limits and suspends compute while idle. Neither the PC nor Docker Desktop needs to stay running.

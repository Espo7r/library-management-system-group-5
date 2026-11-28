# Library Management System (CMPE341 - Group 5)

A relational database project developed for **Atılım University – CMPE341 (Database Design and Management)**. The system tracks books, copies, members, librarians, and loan/return transactions using **PostgreSQL** and **Docker**.

## Group Members
- Derviş Umut Erdoğan
- Sertan Yüksel
- Yusuf Arda Ay
- Yalın Uzun

---

## Prerequisites
Before running the project, make sure you have the following installed:
- [Git](https://git-scm.com/downloads)
- [Docker Desktop](https://www.docker.com/products/docker-desktop/) (Make sure Docker Desktop is running before executing commands)
- A database client such as **JetBrains DataGrip**, **DBeaver**, or **pgAdmin**

---

## Quick Start (First-Time Setup)

1. **Clone the repository:**
   ```bash
   git clone [https://github.com/Espo7r/library-management-system-group-5.git](https://github.com/Espo7r/library-management-system-group-5.git)
   cd library-management-system-group-5


2. Start PostgreSQL with Docker:
   docker compose up -d

   Docker will automatically create the library_db database and execute db/init/01_schema.sql and db/init/02_seed.sql to build all tables and load the sample data.

Database Connection Details

Use the following credentials to connect via DataGrip, DBeaver, or pgAdmin:

Parameter	Value
Driver	PostgreSQL
Host	localhost
Port	5432
Authentication	User & Password
User	postgres
Password	password123
Database	library_db
JDBC URL	jdbc:postgresql://localhost:5432/library_db

Updating & Resetting the Database

If there are new changes in 01_schema.sql or 02_seed.sql after a git pull, reset the Docker volume so PostgreSQL re-runs the init scripts:

git pull origin main
docker compose down -v && docker compose up -d


To stop the database without deleting your data:

docker compose down


Project Structure

├── db/
│   ├── init/
│   │   ├── 01_schema.sql   # Table definitions and constraints (PK, FK, UNIQUE)
│   │   └── 02_seed.sql     # Sample English data for all tables
│   └── queries/            # Complex SQL queries (JOIN, GROUP BY, Subquery)
├── docker-compose.yml      # PostgreSQL container configuration
└── README.md
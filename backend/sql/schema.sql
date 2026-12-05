-- SmartLib AI — Supabase PostgreSQL Schema
-- Strictly excludes shelf locations, shelf numbers, or book navigation tracking.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Categories
CREATE TABLE IF NOT EXISTS categories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    category_name VARCHAR(120) NOT NULL UNIQUE,
    description TEXT NOT NULL DEFAULT ''
);

-- 2. Books
CREATE TABLE IF NOT EXISTS books (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title VARCHAR(300) NOT NULL,
    author VARCHAR(300) NOT NULL,
    publisher VARCHAR(200) NOT NULL DEFAULT '',
    isbn VARCHAR(32) NOT NULL UNIQUE,
    category_id UUID REFERENCES categories(id) ON DELETE SET NULL,
    description TEXT NOT NULL DEFAULT '',
    cover_image_url TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_books_title ON books (LOWER(title));
CREATE INDEX IF NOT EXISTS idx_books_author ON books (LOWER(author));
CREATE INDEX IF NOT EXISTS idx_books_isbn ON books (isbn);
CREATE INDEX IF NOT EXISTS idx_books_category_id ON books (category_id);

-- 3. Book_Copies
CREATE TABLE IF NOT EXISTS book_copies (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    book_id UUID NOT NULL REFERENCES books(id) ON DELETE CASCADE,
    status VARCHAR(20) NOT NULL DEFAULT 'Available'
        CHECK (status IN ('Available', 'Issued')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_book_copies_book_id ON book_copies (book_id);
CREATE INDEX IF NOT EXISTS idx_book_copies_status ON book_copies (status);

-- 4. Students
CREATE TABLE IF NOT EXISTS students (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(150) NOT NULL,
    email VARCHAR(200) NOT NULL UNIQUE,
    student_id VARCHAR(64) NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Transactions
CREATE TABLE IF NOT EXISTS transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    book_copy_id UUID NOT NULL REFERENCES book_copies(id) ON DELETE CASCADE,
    issue_date TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    return_date TIMESTAMPTZ NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'Issued'
        CHECK (status IN ('Issued', 'Returned'))
);

CREATE INDEX IF NOT EXISTS idx_transactions_student_id ON transactions (student_id);
CREATE INDEX IF NOT EXISTS idx_transactions_book_copy_id ON transactions (book_copy_id);

-- 6. Admin / Library Operators (for operator JWT login)
CREATE TABLE IF NOT EXISTS operators (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(150) NOT NULL,
    email VARCHAR(200) NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Initial University Academic Categories (safe idempotent seed)
INSERT INTO categories (category_name, description) VALUES
    ('Computer Science', 'Algorithms, operating systems, databases, and software engineering.'),
    ('Mathematics', 'Linear algebra, calculus, probability, and discrete mathematics.'),
    ('Physics', 'Quantum mechanics, electromagnetism, thermodynamics, and optics.'),
    ('Chemistry', 'Organic, inorganic, physical, and analytical chemistry.'),
    ('Electronics', 'VLSI design, digital signal processing, and microelectronic circuits.'),
    ('Mechanical Engineering', 'Fluid mechanics, machine design, heat transfer, and manufacturing.'),
    ('Civil Engineering', 'Structural analysis, geotechnical engineering, and concrete systems.'),
    ('Electrical Engineering', 'Power systems, control engineering, and electric machines.'),
    ('Data Science and AI', 'Machine learning, neural networks, NLP, and statistical modeling.'),
    ('Other', 'Interdisciplinary and general academic reference works.')
ON CONFLICT (category_name) DO NOTHING;

-- Aktifkan pg_trgm untuk full-text search
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- Aktifkan fuzzystrmatch untuk levenshtein deduplication
CREATE EXTENSION IF NOT EXISTS fuzzystrmatch;

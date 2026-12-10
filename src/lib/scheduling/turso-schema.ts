/**
 * Schema da tabela de reservas no Turso (SQLite/libSQL).
 *
 * Aplicado pelo próprio servidor na primeira requisição (CREATE ... IF NOT
 * EXISTS), então não há migration manual a rodar no painel do Turso.
 * Horários ficam em texto ISO 8601 UTC (sempre com toISOString), o que deixa
 * a comparação de strings equivalente à comparação de datas.
 */
export const DEMO_BOOKINGS_SCHEMA: readonly string[] = [
  `CREATE TABLE IF NOT EXISTS demo_bookings (
    id          TEXT PRIMARY KEY,
    slot_start  TEXT NOT NULL,
    slot_end    TEXT NOT NULL,
    name        TEXT NOT NULL CHECK (length(name) BETWEEN 2 AND 120),
    email       TEXT NOT NULL CHECK (length(email) <= 160),
    whatsapp    TEXT NOT NULL CHECK (length(whatsapp) <= 40),
    school_name TEXT NOT NULL CHECK (length(school_name) BETWEEN 2 AND 160),
    notes       TEXT CHECK (notes IS NULL OR length(notes) <= 1000),
    locale      TEXT NOT NULL DEFAULT 'pt' CHECK (locale IN ('pt', 'en', 'es')),
    status      TEXT NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed', 'cancelled')),
    created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    CHECK (slot_end > slot_start)
  )`,
  // Impede duas reservas confirmadas no mesmo horário.
  `CREATE UNIQUE INDEX IF NOT EXISTS demo_bookings_confirmed_slot_uniq
    ON demo_bookings (slot_start) WHERE status = 'confirmed'`,
];

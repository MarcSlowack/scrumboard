-- Startmigratie: legt alleen vast dat migraties werken. Issue 2 voegt de tabel tasks toe
-- in een nieuwe migratie (0002_...). Pas een migratie die al gedraaid heeft nooit meer aan.
CREATE TABLE IF NOT EXISTS app_info (
  sleutel TEXT PRIMARY KEY,
  waarde TEXT NOT NULL
);

INSERT OR IGNORE INTO app_info (sleutel, waarde) VALUES ('schema', 'fundament');

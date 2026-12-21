-- Taken van het scrumboard. Status: backlog, toDo, inProgress, onHold, done of archive.
-- Positie bepaalt de volgorde binnen een status (laag staat bovenaan).
CREATE TABLE tasks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  titel TEXT NOT NULL CHECK (length(trim(titel)) > 0),
  omschrijving TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'backlog'
    CHECK (status IN ('backlog', 'toDo', 'inProgress', 'onHold', 'done', 'archive')),
  positie INTEGER NOT NULL DEFAULT 0,
  aangemaakt TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  bijgewerkt TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX tasks_status_positie ON tasks (status, positie);

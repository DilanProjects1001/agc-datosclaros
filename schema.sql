-- Esquema de la base de datos D1 para DatosClaros IA.
-- Guarda cada extraccion hecha con el motor IA (para historial/auditoria).
CREATE TABLE IF NOT EXISTS extractions (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  schema         TEXT,
  extracted_data TEXT,
  created_at     TEXT DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_extractions_created ON extractions (created_at);

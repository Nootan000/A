-- Postgres schema for detections table

CREATE TABLE IF NOT EXISTS detections (
  tx_hash TEXT PRIMARY KEY,
  owner TEXT NOT NULL,
  spender TEXT NOT NULL,
  value_raw TEXT NOT NULL,
  decimals INTEGER NOT NULL,
  block_number BIGINT NOT NULL,
  detected_at TIMESTAMPTZ NOT NULL,
  confirmed_at TIMESTAMPTZ,
  processed BOOLEAN DEFAULT FALSE,
  allowance_raw TEXT,
  balance_raw TEXT
);

CREATE INDEX IF NOT EXISTS detections_block_number_idx ON detections(block_number DESC);
CREATE INDEX IF NOT EXISTS detections_processed_idx ON detections(processed);

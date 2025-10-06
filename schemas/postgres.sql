-- PostgreSQL Schema for Unlimited Approval Monitor
-- Alternative to MongoDB

-- Create database (run as postgres superuser)
-- CREATE DATABASE approval_monitor;

-- Connect to database
-- \c approval_monitor;

-- Create detections table
CREATE TABLE IF NOT EXISTS detections (
    id SERIAL PRIMARY KEY,
    
    -- Transaction details
    tx_hash VARCHAR(66) NOT NULL UNIQUE,
    owner VARCHAR(42) NOT NULL,
    spender VARCHAR(42) NOT NULL,
    token VARCHAR(42) NOT NULL,
    
    -- Approval details
    value NUMERIC(78, 0) NOT NULL, -- BigInt (up to 2^256)
    decimals INTEGER NOT NULL,
    balance NUMERIC(78, 0),
    unlimited BOOLEAN DEFAULT FALSE,
    will_cover BOOLEAN DEFAULT FALSE,
    
    -- Block and timing
    block_number BIGINT NOT NULL,
    detected_at TIMESTAMP NOT NULL DEFAULT NOW(),
    confirmed_at TIMESTAMP,
    is_confirmed BOOLEAN DEFAULT FALSE,
    
    -- Processing status
    processed BOOLEAN DEFAULT FALSE,
    processed_at TIMESTAMP,
    processing_tx_hash VARCHAR(66),
    
    -- Notification
    notified BOOLEAN DEFAULT FALSE,
    
    -- Timestamps
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

-- Create indexes for common queries
CREATE INDEX idx_detections_tx_hash ON detections(tx_hash);
CREATE INDEX idx_detections_owner ON detections(owner);
CREATE INDEX idx_detections_block_number ON detections(block_number);
CREATE INDEX idx_detections_is_confirmed ON detections(is_confirmed);
CREATE INDEX idx_detections_processed ON detections(processed);
CREATE INDEX idx_detections_detected_at ON detections(detected_at DESC);
CREATE INDEX idx_detections_confirmed_processed ON detections(is_confirmed, processed);

-- Create trigger for updated_at
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_detections_updated_at BEFORE UPDATE
    ON detections FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- Optional: Create view for pending detections
CREATE OR REPLACE VIEW pending_detections AS
SELECT 
    id,
    tx_hash,
    owner,
    spender,
    token,
    value,
    decimals,
    balance,
    unlimited,
    will_cover,
    block_number,
    detected_at,
    confirmed_at,
    is_confirmed,
    processed,
    processed_at
FROM detections
WHERE is_confirmed = TRUE AND processed = FALSE
ORDER BY detected_at DESC;

-- Optional: Create view for statistics
CREATE OR REPLACE VIEW detection_stats AS
SELECT
    COUNT(*) as total_detections,
    COUNT(*) FILTER (WHERE is_confirmed = FALSE) as unconfirmed,
    COUNT(*) FILTER (WHERE is_confirmed = TRUE AND processed = FALSE) as pending,
    COUNT(*) FILTER (WHERE processed = TRUE) as processed,
    COUNT(*) FILTER (WHERE unlimited = TRUE) as unlimited_count,
    COUNT(*) FILTER (WHERE will_cover = TRUE) as will_cover_count,
    MAX(detected_at) as last_detection,
    MAX(block_number) as last_block
FROM detections;

-- Example queries

-- Get all pending detections (confirmed but not processed)
-- SELECT * FROM pending_detections;

-- Get statistics
-- SELECT * FROM detection_stats;

-- Find detections by owner
-- SELECT * FROM detections WHERE owner = '0x...' ORDER BY detected_at DESC;

-- Find recent detections (last 24 hours)
-- SELECT * FROM detections 
-- WHERE detected_at > NOW() - INTERVAL '24 hours'
-- ORDER BY detected_at DESC;

-- Delete processed detections older than 30 days
-- DELETE FROM detections 
-- WHERE processed = TRUE 
-- AND processed_at < NOW() - INTERVAL '30 days';

-- Grant permissions (adjust as needed)
-- GRANT ALL PRIVILEGES ON TABLE detections TO approval_monitor_user;
-- GRANT USAGE, SELECT ON SEQUENCE detections_id_seq TO approval_monitor_user;

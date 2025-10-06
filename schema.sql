-- PostgreSQL Schema for Unlimited Approval Monitor
-- Execute this if you're using PostgreSQL as your database

-- Create database (run as superuser)
-- CREATE DATABASE approval_monitor;
-- GRANT ALL PRIVILEGES ON DATABASE approval_monitor TO your_username;

-- Connect to the approval_monitor database and run the following:

-- Create the approvals table
CREATE TABLE IF NOT EXISTS approvals (
    id SERIAL PRIMARY KEY,
    tx_hash VARCHAR(66) UNIQUE NOT NULL,
    owner VARCHAR(42) NOT NULL,
    spender VARCHAR(42) NOT NULL,
    value_raw VARCHAR(100) NOT NULL,
    value_human VARCHAR(100) NOT NULL,
    balance_raw VARCHAR(100),
    balance_human VARCHAR(100),
    allowance_raw VARCHAR(100),
    allowance_human VARCHAR(100),
    unlimited_flag BOOLEAN NOT NULL DEFAULT TRUE,
    will_cover BOOLEAN,
    block_number BIGINT NOT NULL,
    detected_at TIMESTAMP NOT NULL DEFAULT NOW(),
    confirmed_at TIMESTAMP,
    processed BOOLEAN DEFAULT FALSE,
    processed_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_approvals_tx_hash ON approvals(tx_hash);
CREATE INDEX IF NOT EXISTS idx_approvals_owner ON approvals(owner);
CREATE INDEX IF NOT EXISTS idx_approvals_spender ON approvals(spender);
CREATE INDEX IF NOT EXISTS idx_approvals_detected_at ON approvals(detected_at DESC);
CREATE INDEX IF NOT EXISTS idx_approvals_confirmed_at ON approvals(confirmed_at DESC);
CREATE INDEX IF NOT EXISTS idx_approvals_processed ON approvals(processed);
CREATE INDEX IF NOT EXISTS idx_approvals_block_number ON approvals(block_number);

-- Create a function to update the updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Create trigger to automatically update updated_at
CREATE TRIGGER update_approvals_updated_at 
    BEFORE UPDATE ON approvals 
    FOR EACH ROW 
    EXECUTE FUNCTION update_updated_at_column();

-- Optional: Create a view for easy querying
CREATE OR REPLACE VIEW approval_summary AS
SELECT 
    id,
    tx_hash,
    owner,
    spender,
    value_human,
    balance_human,
    allowance_human,
    unlimited_flag,
    will_cover,
    block_number,
    detected_at,
    confirmed_at,
    processed,
    processed_at,
    CASE 
        WHEN processed THEN 'processed'
        WHEN confirmed_at IS NOT NULL THEN 'confirmed'
        ELSE 'pending'
    END as status,
    EXTRACT(EPOCH FROM (NOW() - detected_at))/3600 as hours_since_detected
FROM approvals
ORDER BY detected_at DESC;

-- Grant permissions (adjust username as needed)
-- GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO your_username;
-- GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO your_username;

-- Sample queries for monitoring:

-- Get recent unlimited approvals
-- SELECT * FROM approval_summary WHERE unlimited_flag = true ORDER BY detected_at DESC LIMIT 10;

-- Get unprocessed confirmed approvals
-- SELECT * FROM approval_summary WHERE status = 'confirmed' ORDER BY confirmed_at ASC;

-- Get statistics by day
-- SELECT 
--     DATE(detected_at) as date,
--     COUNT(*) as total_detected,
--     COUNT(confirmed_at) as confirmed_count,
--     COUNT(CASE WHEN processed THEN 1 END) as processed_count
-- FROM approvals 
-- WHERE detected_at >= NOW() - INTERVAL '7 days'
-- GROUP BY DATE(detected_at)
-- ORDER BY date DESC;
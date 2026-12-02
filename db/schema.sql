CREATE TABLE IF NOT EXISTS users (
    id            SERIAL PRIMARY KEY,
    email         VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    created_at    TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS monitors (
    id               SERIAL PRIMARY KEY,
    user_id          INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name             VARCHAR(255) NOT NULL,
    url              TEXT NOT NULL,
    method           VARCHAR(10) DEFAULT 'GET',
    expected_status  SMALLINT DEFAULT 200,
    interval_seconds INTEGER DEFAULT 300 CHECK (interval_seconds >= 30),
    is_paused        BOOLEAN DEFAULT FALSE,
    created_at       TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at       TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_monitors_user_id ON monitors (user_id);

-- Partial index keeps active-monitor scans small even with many paused monitors.
CREATE INDEX IF NOT EXISTS idx_monitors_active
    ON monitors (is_paused)
    WHERE is_paused = FALSE;

CREATE TABLE IF NOT EXISTS ping_logs (
    id              BIGSERIAL PRIMARY KEY,
    monitor_id      INTEGER NOT NULL REFERENCES monitors(id) ON DELETE CASCADE,
    status_code     SMALLINT,
    response_time   INTEGER,
    is_up           BOOLEAN NOT NULL,
    error_message   TEXT,
    ssl_valid       BOOLEAN,
    ssl_expires_at  TIMESTAMP WITH TIME ZONE,
    created_at      TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Composite index covers both latest-ping lookups and time-range uptime aggregations.
CREATE INDEX IF NOT EXISTS idx_ping_logs_monitor_time
    ON ping_logs (monitor_id, created_at DESC);

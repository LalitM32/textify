-- Create webhook_events table for logging webhook processing
CREATE TABLE IF NOT EXISTS webhook_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_type TEXT NOT NULL,
  event_id TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('success', 'error')),
  details JSONB DEFAULT '{}',
  processed_at TIMESTAMPTZ DEFAULT NOW(),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_webhook_events_event_type ON webhook_events(event_type);
CREATE INDEX IF NOT EXISTS idx_webhook_events_event_id ON webhook_events(event_id);
CREATE INDEX IF NOT EXISTS idx_webhook_events_status ON webhook_events(status);
CREATE INDEX IF NOT EXISTS idx_webhook_events_processed_at ON webhook_events(processed_at);

-- Add RLS policy
ALTER TABLE webhook_events ENABLE ROW LEVEL SECURITY;

-- Allow service role to access all webhook events
CREATE POLICY "Service role can access all webhook events" ON webhook_events
  FOR ALL USING (auth.role() = 'service_role');

-- Allow authenticated users to view webhook events (read-only)
CREATE POLICY "Users can view webhook events" ON webhook_events
  FOR SELECT USING (auth.role() = 'authenticated');
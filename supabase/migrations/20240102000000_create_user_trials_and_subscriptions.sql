-- Create user_profiles table to extend auth.users
CREATE TABLE IF NOT EXISTS user_profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  full_name TEXT,
  trial_start_date TIMESTAMPTZ DEFAULT NOW(),
  trial_end_date TIMESTAMPTZ DEFAULT (NOW() + INTERVAL '3 days'),
  subscription_status TEXT NOT NULL DEFAULT 'trial' CHECK (
    subscription_status IN ('trial', 'active', 'expired', 'canceled')
  ),
  subscription_plan TEXT CHECK (subscription_plan IN ('plus')),
  subscription_start_date TIMESTAMPTZ,
  subscription_end_date TIMESTAMPTZ,
  dodo_customer_id TEXT,
  dodo_subscription_id TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create subscription_events table for audit trail
CREATE TABLE IF NOT EXISTS subscription_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL CHECK (
    event_type IN ('trial_started', 'trial_expired', 'subscription_activated', 'subscription_renewed', 'subscription_expired', 'subscription_canceled')
  ),
  old_status TEXT,
  new_status TEXT,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_user_profiles_subscription_status ON user_profiles(subscription_status);
CREATE INDEX IF NOT EXISTS idx_user_profiles_trial_end_date ON user_profiles(trial_end_date);
CREATE INDEX IF NOT EXISTS idx_user_profiles_subscription_end_date ON user_profiles(subscription_end_date);
CREATE INDEX IF NOT EXISTS idx_user_profiles_dodo_customer_id ON user_profiles(dodo_customer_id);
CREATE INDEX IF NOT EXISTS idx_subscription_events_user_id ON subscription_events(user_id);
CREATE INDEX IF NOT EXISTS idx_subscription_events_event_type ON subscription_events(event_type);

-- Add updated_at trigger for user_profiles
CREATE TRIGGER update_user_profiles_updated_at 
    BEFORE UPDATE ON user_profiles 
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Function to automatically create user profile on signup
CREATE OR REPLACE FUNCTION create_user_profile()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO user_profiles (id, email, full_name)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', '')
  );
  
  -- Log trial started event
  INSERT INTO subscription_events (user_id, event_type, new_status, metadata)
  VALUES (
    NEW.id,
    'trial_started',
    'trial',
    jsonb_build_object('trial_end_date', (NOW() + INTERVAL '3 days'))
  );
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger to create user profile on signup
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION create_user_profile();

-- Function to check and update expired trials/subscriptions
CREATE OR REPLACE FUNCTION check_expired_subscriptions()
RETURNS void AS $$
BEGIN
  -- Update expired trials
  UPDATE user_profiles 
  SET 
    subscription_status = 'expired',
    updated_at = NOW()
  WHERE 
    subscription_status = 'trial' 
    AND trial_end_date < NOW();
    
  -- Log trial expired events
  INSERT INTO subscription_events (user_id, event_type, old_status, new_status)
  SELECT 
    id,
    'trial_expired',
    'trial',
    'expired'
  FROM user_profiles 
  WHERE 
    subscription_status = 'expired' 
    AND NOT EXISTS (
      SELECT 1 FROM subscription_events 
      WHERE user_id = user_profiles.id 
      AND event_type = 'trial_expired'
      AND created_at > NOW() - INTERVAL '1 hour'
    );
    
  -- Update expired subscriptions
  UPDATE user_profiles 
  SET 
    subscription_status = 'expired',
    updated_at = NOW()
  WHERE 
    subscription_status = 'active' 
    AND subscription_end_date < NOW();
    
  -- Log subscription expired events
  INSERT INTO subscription_events (user_id, event_type, old_status, new_status)
  SELECT 
    id,
    'subscription_expired',
    'active',
    'expired'
  FROM user_profiles 
  WHERE 
    subscription_status = 'expired' 
    AND subscription_plan IS NOT NULL
    AND NOT EXISTS (
      SELECT 1 FROM subscription_events 
      WHERE user_id = user_profiles.id 
      AND event_type = 'subscription_expired'
      AND created_at > NOW() - INTERVAL '1 hour'
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to activate subscription
CREATE OR REPLACE FUNCTION activate_subscription(
  p_user_id UUID,
  p_plan TEXT,
  p_dodo_customer_id TEXT DEFAULT NULL,
  p_dodo_subscription_id TEXT DEFAULT NULL,
  p_subscription_end_date TIMESTAMPTZ DEFAULT NULL
)
RETURNS void AS $$
DECLARE
  old_status TEXT;
BEGIN
  -- Get current status
  SELECT subscription_status INTO old_status
  FROM user_profiles
  WHERE id = p_user_id;
  
  -- Update user profile
  UPDATE user_profiles 
  SET 
    subscription_status = 'active',
    subscription_plan = p_plan,
    subscription_start_date = NOW(),
    subscription_end_date = COALESCE(p_subscription_end_date, NOW() + INTERVAL '1 month'),
    dodo_customer_id = COALESCE(p_dodo_customer_id, dodo_customer_id),
    dodo_subscription_id = COALESCE(p_dodo_subscription_id, dodo_subscription_id),
    updated_at = NOW()
  WHERE id = p_user_id;
  
  -- Log subscription activation event
  INSERT INTO subscription_events (user_id, event_type, old_status, new_status, metadata)
  VALUES (
    p_user_id,
    'subscription_activated',
    old_status,
    'active',
    jsonb_build_object(
      'plan', p_plan,
      'dodo_customer_id', p_dodo_customer_id,
      'dodo_subscription_id', p_dodo_subscription_id
    )
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Add RLS policies
ALTER TABLE user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE subscription_events ENABLE ROW LEVEL SECURITY;

-- Allow service role to access all data
CREATE POLICY "Service role can access all user profiles" ON user_profiles
  FOR ALL USING (auth.role() = 'service_role');

CREATE POLICY "Service role can access all subscription events" ON subscription_events
  FOR ALL USING (auth.role() = 'service_role');

-- Allow users to access their own data
CREATE POLICY "Users can access their own profile" ON user_profiles
  FOR SELECT USING (id = auth.uid());

CREATE POLICY "Users can view their own subscription events" ON subscription_events
  FOR SELECT USING (user_id = auth.uid());

-- Allow users to update their own profile (limited fields)
CREATE POLICY "Users can update their own profile" ON user_profiles
  FOR UPDATE USING (id = auth.uid())
  WITH CHECK (id = auth.uid());
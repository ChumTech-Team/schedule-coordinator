-- Users table (extends Supabase Auth)
CREATE TABLE IF NOT EXISTS public.users (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL,
  display_name text NOT NULL DEFAULT '',
  google_refresh_token text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Events table
CREATE TABLE IF NOT EXISTS public.events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizer_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  title text NOT NULL,
  duration_minutes int NOT NULL DEFAULT 60,
  candidate_range_start timestamptz NOT NULL,
  candidate_range_end timestamptz NOT NULL,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'polling', 'confirmed', 'cancelled')),
  confirmed_start timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Event participants
CREATE TABLE IF NOT EXISTS public.event_participants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'participant' CHECK (role IN ('organizer', 'participant')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (event_id, user_id)
);

-- Candidate slots
CREATE TABLE IF NOT EXISTS public.candidate_slots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  start_at timestamptz NOT NULL,
  end_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_events_organizer ON public.events(organizer_id);
CREATE INDEX IF NOT EXISTS idx_event_participants_event ON public.event_participants(event_id);
CREATE INDEX IF NOT EXISTS idx_event_participants_user ON public.event_participants(user_id);
CREATE INDEX IF NOT EXISTS idx_candidate_slots_event ON public.candidate_slots(event_id);

-- Row Level Security
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.event_participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.candidate_slots ENABLE ROW LEVEL SECURITY;

-- Users: can read/update own row
CREATE POLICY "Users can view own profile"
  ON public.users FOR SELECT
  USING (auth.uid() = id);

CREATE POLICY "Users can update own profile"
  ON public.users FOR UPDATE
  USING (auth.uid() = id);

CREATE POLICY "Users can insert own profile"
  ON public.users FOR INSERT
  WITH CHECK (auth.uid() = id);

-- Events: organizer can CRUD, participants can read
CREATE POLICY "Organizer can manage events"
  ON public.events FOR ALL
  USING (auth.uid() = organizer_id);

CREATE POLICY "Participants can view events"
  ON public.events FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.event_participants
      WHERE event_id = events.id AND user_id = auth.uid()
    )
  );

-- Event participants: organizer can manage, participants can view
CREATE POLICY "Organizer can manage participants"
  ON public.event_participants FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.events
      WHERE id = event_participants.event_id AND organizer_id = auth.uid()
    )
  );

CREATE POLICY "Participants can view participants"
  ON public.event_participants FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.event_participants ep
      WHERE ep.event_id = event_participants.event_id AND ep.user_id = auth.uid()
    )
  );

-- Candidate slots: organizer can manage, participants can view
CREATE POLICY "Organizer can manage candidate slots"
  ON public.candidate_slots FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.events
      WHERE id = candidate_slots.event_id AND organizer_id = auth.uid()
    )
  );

CREATE POLICY "Participants can view candidate slots"
  ON public.candidate_slots FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.event_participants
      WHERE event_id = candidate_slots.event_id AND user_id = auth.uid()
    )
  );

-- Updated_at trigger
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER users_updated_at
  BEFORE UPDATE ON public.users
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER events_updated_at
  BEFORE UPDATE ON public.events
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- Users can look up other users by email (for adding participants)
CREATE POLICY "Users can look up others by email"
  ON public.users FOR SELECT
  USING (auth.uid() IS NOT NULL);

-- Fix: FOR ALL policies need WITH CHECK for INSERT/UPDATE operations
-- PostgreSQL's FOR ALL USING clause only applies to SELECT/UPDATE/DELETE,
-- INSERT requires WITH CHECK explicitly.

-- Events: allow insert when organizer_id matches auth user
DROP POLICY IF EXISTS "Organizer can manage events" ON public.events;
CREATE POLICY "Organizer can manage events"
  ON public.events FOR ALL
  USING (auth.uid() = organizer_id)
  WITH CHECK (auth.uid() = organizer_id);

-- Event participants: allow insert when user is organizer of the event
DROP POLICY IF EXISTS "Organizer can manage participants" ON public.event_participants;
CREATE POLICY "Organizer can manage participants"
  ON public.event_participants FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.events
      WHERE id = event_participants.event_id AND organizer_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.events
      WHERE id = event_participants.event_id AND organizer_id = auth.uid()
    )
  );

-- Candidate slots: allow insert when user is organizer of the event
DROP POLICY IF EXISTS "Organizer can manage candidate slots" ON public.candidate_slots;
CREATE POLICY "Organizer can manage candidate slots"
  ON public.candidate_slots FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.events
      WHERE id = candidate_slots.event_id AND organizer_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.events
      WHERE id = candidate_slots.event_id AND organizer_id = auth.uid()
    )
  );

-- Also create a trigger to auto-insert user profile on auth signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.users (id, email, display_name)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.email)
  )
  ON CONFLICT (id) DO UPDATE SET
    email = EXCLUDED.email,
    display_name = COALESCE(EXCLUDED.display_name, public.users.display_name);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger on auth.users to auto-create profile
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

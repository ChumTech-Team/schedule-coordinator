-- Fix infinite recursion in RLS policies for event_participants
-- The "Participants can view participants" policy references event_participants itself,
-- causing infinite recursion. Replace with a non-recursive approach.

-- Step 1: Create a SECURITY DEFINER function to check event membership without RLS
CREATE OR REPLACE FUNCTION public.is_event_member(p_event_id uuid, p_user_id uuid)
RETURNS boolean AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.event_participants
    WHERE event_id = p_event_id AND user_id = p_user_id
  );
$$ LANGUAGE sql SECURITY DEFINER STABLE;

-- Step 2: Fix event_participants SELECT policy (was self-referencing)
DROP POLICY IF EXISTS "Participants can view participants" ON public.event_participants;
CREATE POLICY "Participants can view participants"
  ON public.event_participants FOR SELECT
  USING (
    user_id = auth.uid()
    OR public.is_event_member(event_id, auth.uid())
  );

-- Step 3: Fix events SELECT policy (was referencing event_participants, triggering recursion)
DROP POLICY IF EXISTS "Participants can view events" ON public.events;
CREATE POLICY "Participants can view events"
  ON public.events FOR SELECT
  USING (
    public.is_event_member(id, auth.uid())
  );

-- Step 4: Fix candidate_slots SELECT policy (same issue)
DROP POLICY IF EXISTS "Participants can view candidate slots" ON public.candidate_slots;
CREATE POLICY "Participants can view candidate slots"
  ON public.candidate_slots FOR SELECT
  USING (
    public.is_event_member(event_id, auth.uid())
  );

-- Add meeting_type column to events table
ALTER TABLE public.events
  ADD COLUMN IF NOT EXISTS meeting_type text NOT NULL DEFAULT 'online'
  CHECK (meeting_type IN ('online', 'in_person'));

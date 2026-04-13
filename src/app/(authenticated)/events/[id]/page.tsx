import { createClient } from '@/lib/supabase/server';
import { notFound } from 'next/navigation';
import { EventDetail } from './EventDetail';
import type { Event, EventParticipant, CandidateSlot, User } from '@/types/database';

interface Props {
  params: Promise<{ id: string }>;
}

type ParticipantWithUser = EventParticipant & { users: User };

export default async function EventPage({ params }: Props) {
  const { id } = await params;
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: eventRaw } = await supabase
    .from('events')
    .select('*')
    .eq('id', id)
    .single();

  const event = eventRaw as Event | null;
  if (!event) notFound();

  const { data: participantsRaw } = await supabase
    .from('event_participants')
    .select('*, users(*)')
    .eq('event_id', id);

  const { data: candidateSlotsRaw } = await supabase
    .from('candidate_slots')
    .select('*')
    .eq('event_id', id)
    .order('start_at', { ascending: true });

  const isOrganizer = event.organizer_id === user.id;

  return (
    <EventDetail
      event={event}
      participants={(participantsRaw || []) as ParticipantWithUser[]}
      candidateSlots={(candidateSlotsRaw || []) as CandidateSlot[]}
      isOrganizer={isOrganizer}
      currentUserId={user.id}
    />
  );
}

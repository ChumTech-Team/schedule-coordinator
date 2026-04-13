import { createClient } from '@/lib/supabase/server';
import Link from 'next/link';
import type { Event } from '@/types/database';

const statusLabels: Record<string, { label: string; color: string }> = {
  draft: { label: '下書き', color: 'bg-gray-100 text-gray-700' },
  polling: { label: '調整中', color: 'bg-blue-100 text-blue-700' },
  confirmed: { label: '確定', color: 'bg-green-100 text-green-700' },
  cancelled: { label: 'キャンセル', color: 'bg-red-100 text-red-700' },
};

export default async function DashboardPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  // Get events where user is organizer
  const { data: organizedEventsRaw } = await supabase
    .from('events')
    .select('*')
    .eq('organizer_id', user.id)
    .order('created_at', { ascending: false });
  const organizedEvents = (organizedEventsRaw || []) as Event[];

  // Get events where user is participant
  const { data: participantEntriesRaw } = await supabase
    .from('event_participants')
    .select('event_id')
    .eq('user_id', user.id);
  const participantEntries = (participantEntriesRaw || []) as { event_id: string }[];

  const participantEventIds = participantEntries
    .map((e) => e.event_id)
    .filter((id) => !organizedEvents.some((e) => e.id === id));

  let participatingEvents: Event[] = [];
  if (participantEventIds.length > 0) {
    const { data } = await supabase
      .from('events')
      .select('*')
      .in('id', participantEventIds)
      .order('created_at', { ascending: false });
    participatingEvents = (data || []) as Event[];
  }

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">ダッシュボード</h1>
        <Link
          href="/events/new"
          className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-blue-700"
        >
          新規調整を作成
        </Link>
      </div>

      <section>
        <h2 className="mb-4 text-lg font-semibold">主催イベント</h2>
        {!organizedEvents?.length ? (
          <p className="text-gray-500">主催するイベントはありません。</p>
        ) : (
          <div className="space-y-3">
            {organizedEvents.map((event) => (
              <EventCard key={event.id} event={event} />
            ))}
          </div>
        )}
      </section>

      <section>
        <h2 className="mb-4 text-lg font-semibold">参加イベント</h2>
        {!participatingEvents.length ? (
          <p className="text-gray-500">参加するイベントはありません。</p>
        ) : (
          <div className="space-y-3">
            {participatingEvents.map((event) => (
              <EventCard key={event.id} event={event} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function EventCard({ event }: { event: Event }) {
  const status = statusLabels[event.status] || statusLabels.draft;

  return (
    <Link
      href={`/events/${event.id}`}
      className="block rounded-lg border bg-white p-4 shadow-sm transition hover:shadow-md"
    >
      <div className="flex items-start justify-between">
        <div>
          <h3 className="font-medium">{event.title}</h3>
          <p className="mt-1 text-sm text-gray-500">
            所要時間: {event.duration_minutes}分
          </p>
          <p className="text-sm text-gray-500">
            候補期間: {new Date(event.candidate_range_start).toLocaleDateString('ja-JP')}
            {' 〜 '}
            {new Date(event.candidate_range_end).toLocaleDateString('ja-JP')}
          </p>
        </div>
        <span
          className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${status.color}`}
        >
          {status.label}
        </span>
      </div>
    </Link>
  );
}

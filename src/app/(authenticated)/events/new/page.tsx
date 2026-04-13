'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';

export default function NewEventPage() {
  const router = useRouter();
  const [title, setTitle] = useState('');
  const [durationMinutes, setDurationMinutes] = useState(60);
  const [candidateRangeStart, setCandidateRangeStart] = useState('');
  const [candidateRangeEnd, setCandidateRangeEnd] = useState('');
  const [meetingType, setMeetingType] = useState<'online' | 'in_person'>('online');
  const [participantEmails, setParticipantEmails] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError('');

    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        setError('ログインが必要です');
        return;
      }

      // Create event
      const { data: event, error: eventError } = await supabase
        .from('events')
        .insert({
          organizer_id: user.id,
          title,
          duration_minutes: durationMinutes,
          meeting_type: meetingType,
          candidate_range_start: new Date(candidateRangeStart).toISOString(),
          candidate_range_end: new Date(candidateRangeEnd).toISOString(),
          status: 'draft',
        })
        .select()
        .single();

      if (eventError) throw eventError;

      // Add organizer as participant
      await supabase.from('event_participants').insert({
        event_id: event.id,
        user_id: user.id,
        role: 'organizer',
      });

      // Add other participants by email
      const emails = participantEmails
        .split(/[,\n]/)
        .map((e) => e.trim())
        .filter((e) => e && e !== user.email);

      for (const email of emails) {
        const { data: participant } = await supabase
          .from('users')
          .select('id')
          .eq('email', email)
          .single();

        if (participant) {
          await supabase.from('event_participants').insert({
            event_id: event.id,
            user_id: participant.id,
            role: 'participant',
          });
        }
      }

      router.push(`/events/${event.id}`);
    } catch (err) {
      console.error('Event creation error:', err);
      setError(
        err instanceof Error
          ? err.message
          : typeof err === 'object' && err !== null && 'message' in err
            ? String((err as { message: string }).message)
            : JSON.stringify(err)
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="mb-6 text-2xl font-bold">新規調整を作成</h1>

      <form onSubmit={handleSubmit} className="space-y-6">
        {error && (
          <div className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <div>
          <label htmlFor="title" className="block text-sm font-medium">
            タイトル
          </label>
          <input
            id="title"
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="例: プロジェクト定例"
            className="mt-1 block w-full rounded-lg border px-3 py-2 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
          />
        </div>

        <div>
          <label htmlFor="duration" className="block text-sm font-medium">
            所要時間（分）
          </label>
          <select
            id="duration"
            value={durationMinutes}
            onChange={(e) => setDurationMinutes(Number(e.target.value))}
            className="mt-1 block w-full rounded-lg border px-3 py-2 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
          >
            <option value={30}>30分</option>
            <option value={60}>60分</option>
            <option value={90}>90分</option>
            <option value={120}>120分</option>
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium">開催形式</label>
          <div className="mt-1 flex gap-3">
            <button
              type="button"
              onClick={() => setMeetingType('online')}
              className={`flex-1 rounded-lg border px-4 py-2 text-sm font-medium transition ${
                meetingType === 'online'
                  ? 'border-blue-600 bg-blue-600 text-white'
                  : 'border-gray-300 bg-white text-gray-700 hover:bg-gray-50'
              }`}
            >
              オンライン
            </button>
            <button
              type="button"
              onClick={() => setMeetingType('in_person')}
              className={`flex-1 rounded-lg border px-4 py-2 text-sm font-medium transition ${
                meetingType === 'in_person'
                  ? 'border-blue-600 bg-blue-600 text-white'
                  : 'border-gray-300 bg-white text-gray-700 hover:bg-gray-50'
              }`}
            >
              対面
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="rangeStart"
              className="block text-sm font-medium"
            >
              候補期間（開始）
            </label>
            <input
              id="rangeStart"
              type="date"
              required
              value={candidateRangeStart}
              onChange={(e) => setCandidateRangeStart(e.target.value)}
              className="mt-1 block w-full rounded-lg border px-3 py-2 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
          </div>
          <div>
            <label
              htmlFor="rangeEnd"
              className="block text-sm font-medium"
            >
              候補期間（終了）
            </label>
            <input
              id="rangeEnd"
              type="date"
              required
              value={candidateRangeEnd}
              onChange={(e) => setCandidateRangeEnd(e.target.value)}
              className="mt-1 block w-full rounded-lg border px-3 py-2 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="participants"
            className="block text-sm font-medium"
          >
            参加者のメールアドレス（カンマまたは改行区切り）
          </label>
          <textarea
            id="participants"
            rows={4}
            value={participantEmails}
            onChange={(e) => setParticipantEmails(e.target.value)}
            placeholder="user1@example.com&#10;user2@example.com"
            className="mt-1 block w-full rounded-lg border px-3 py-2 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
          />
          <p className="mt-1 text-xs text-gray-500">
            ※ 登録済みユーザーのメールアドレスを入力してください
          </p>
        </div>

        <div className="flex gap-3">
          <button
            type="submit"
            disabled={isSubmitting}
            className="rounded-lg bg-blue-600 px-6 py-2 text-sm font-medium text-white transition hover:bg-blue-700 disabled:opacity-50"
          >
            {isSubmitting ? '作成中...' : '作成する'}
          </button>
          <button
            type="button"
            onClick={() => router.back()}
            className="rounded-lg border px-6 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-50"
          >
            キャンセル
          </button>
        </div>
      </form>
    </div>
  );
}

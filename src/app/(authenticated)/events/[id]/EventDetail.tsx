'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import type { Event, EventParticipant, CandidateSlot, User } from '@/types/database';
import { generateCandidateText, type TimeSlot } from '@/lib/slots';

interface Props {
  event: Event;
  participants: (EventParticipant & { users: User })[];
  candidateSlots: CandidateSlot[];
  isOrganizer: boolean;
  currentUserId: string;
}

const statusLabels: Record<string, { label: string; color: string }> = {
  draft: { label: '下書き', color: 'bg-gray-100 text-gray-700' },
  polling: { label: '調整中', color: 'bg-blue-100 text-blue-700' },
  confirmed: { label: '確定', color: 'bg-green-100 text-green-700' },
  cancelled: { label: 'キャンセル', color: 'bg-red-100 text-red-700' },
};

export function EventDetail({
  event,
  participants,
  candidateSlots,
  isOrganizer,
}: Props) {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const [isCopied, setIsCopied] = useState(false);
  const [error, setError] = useState('');
  const [selectedSlotId, setSelectedSlotId] = useState<string | null>(null);
  const [isConfirming, setIsConfirming] = useState(false);

  const status = statusLabels[event.status] || statusLabels.draft;

  const handleFetchSlots = async () => {
    setIsLoading(true);
    setError('');
    try {
      const res = await fetch(`/api/events/${event.id}/slots`, {
        method: 'POST',
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || '候補日の取得に失敗しました');
      }
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'エラーが発生しました');
    } finally {
      setIsLoading(false);
    }
  };

  const handleCopyText = () => {
    const slots: TimeSlot[] = candidateSlots.map((s) => ({
      start: new Date(s.start_at),
      end: new Date(s.end_at),
    }));
    const text = generateCandidateText(event.title, slots);
    navigator.clipboard.writeText(text);
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 2000);
  };

  const handleConfirm = async () => {
    if (!selectedSlotId) return;
    setIsConfirming(true);
    setError('');
    try {
      const res = await fetch(`/api/events/${event.id}/confirm`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slotId: selectedSlotId }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'イベント確定に失敗しました');
      }
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'エラーが発生しました');
    } finally {
      setIsConfirming(false);
    }
  };

  const formatDateTime = (dateStr: string) => {
    const d = new Date(dateStr);
    const dayNames = ['日', '月', '火', '水', '木', '金', '土'];
    const month = d.getMonth() + 1;
    const day = d.getDate();
    const dayName = dayNames[d.getDay()];
    const hours = String(d.getHours()).padStart(2, '0');
    const minutes = String(d.getMinutes()).padStart(2, '0');
    return `${month}/${day} (${dayName}) ${hours}:${minutes}`;
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <button
          onClick={() => router.push('/dashboard')}
          className="text-sm text-gray-500 hover:text-gray-700"
        >
          &larr; 戻る
        </button>
      </div>

      <div className="rounded-lg border bg-white p-6 shadow-sm">
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-2xl font-bold">{event.title}</h1>
            <p className="mt-1 text-gray-600">
              所要時間: {event.duration_minutes}分
            </p>
            <p className="text-gray-600">
              候補期間:{' '}
              {new Date(event.candidate_range_start).toLocaleDateString('ja-JP')}
              {' 〜 '}
              {new Date(event.candidate_range_end).toLocaleDateString('ja-JP')}
            </p>
          </div>
          <span
            className={`rounded-full px-3 py-1 text-sm font-medium ${status.color}`}
          >
            {status.label}
          </span>
        </div>

        {event.confirmed_start && (
          <div className="mt-4 rounded-lg bg-green-50 p-4">
            <p className="font-medium text-green-800">
              確定日時: {formatDateTime(event.confirmed_start)} 〜{' '}
              {formatDateTime(
                new Date(
                  new Date(event.confirmed_start).getTime() +
                    event.duration_minutes * 60 * 1000
                ).toISOString()
              )}
            </p>
          </div>
        )}
      </div>

      <div className="rounded-lg border bg-white p-6 shadow-sm">
        <h2 className="mb-3 text-lg font-semibold">参加者</h2>
        <ul className="space-y-2">
          {participants.map((p) => (
            <li key={p.id} className="flex items-center gap-2">
              <span className="text-sm">
                {p.users?.display_name || p.users?.email}
              </span>
              {p.role === 'organizer' && (
                <span className="rounded bg-blue-100 px-1.5 py-0.5 text-xs text-blue-700">
                  主催者
                </span>
              )}
            </li>
          ))}
        </ul>
      </div>

      {error && (
        <div className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {isOrganizer && event.status === 'draft' && (
        <button
          onClick={handleFetchSlots}
          disabled={isLoading}
          className="rounded-lg bg-blue-600 px-6 py-2 text-sm font-medium text-white transition hover:bg-blue-700 disabled:opacity-50"
        >
          {isLoading ? '取得中...' : '空き時間を取得して候補日を算出'}
        </button>
      )}

      {candidateSlots.length > 0 && (
        <div className="rounded-lg border bg-white p-6 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-semibold">候補日時</h2>
            <button
              onClick={handleCopyText}
              className="rounded-lg border px-4 py-1.5 text-sm font-medium transition hover:bg-gray-50"
            >
              {isCopied ? 'コピーしました!' : 'テキストをコピー'}
            </button>
          </div>

          <div className="space-y-2">
            {candidateSlots.map((slot, index) => {
              const circledNumbers = ['①', '②', '③', '④', '⑤', '⑥', '⑦', '⑧', '⑨', '⑩'];
              const num = circledNumbers[index] || `(${index + 1})`;

              return (
                <label
                  key={slot.id}
                  className={`flex cursor-pointer items-center gap-3 rounded-lg border p-3 transition ${
                    selectedSlotId === slot.id
                      ? 'border-blue-500 bg-blue-50'
                      : 'hover:bg-gray-50'
                  } ${event.status === 'confirmed' ? 'cursor-default' : ''}`}
                >
                  {isOrganizer &&
                    event.status !== 'confirmed' &&
                    event.status !== 'cancelled' && (
                      <input
                        type="radio"
                        name="selectedSlot"
                        value={slot.id}
                        checked={selectedSlotId === slot.id}
                        onChange={() => setSelectedSlotId(slot.id)}
                        className="h-4 w-4 text-blue-600"
                      />
                    )}
                  <span>
                    {num} {formatDateTime(slot.start_at)} 〜{' '}
                    {formatDateTime(slot.end_at)}
                  </span>
                </label>
              );
            })}
          </div>

          {isOrganizer &&
            event.status !== 'confirmed' &&
            event.status !== 'cancelled' && (
              <button
                onClick={handleConfirm}
                disabled={!selectedSlotId || isConfirming}
                className="mt-4 rounded-lg bg-green-600 px-6 py-2 text-sm font-medium text-white transition hover:bg-green-700 disabled:opacity-50"
              >
                {isConfirming
                  ? '確定中...'
                  : '選択した日時で確定してイベントを作成'}
              </button>
            )}
        </div>
      )}
    </div>
  );
}

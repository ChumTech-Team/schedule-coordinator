import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { getFreeBusy } from '@/lib/google';
import { findCommonSlots } from '@/lib/slots';

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const supabase = await createClient();

    const {
      data: { session },
    } = await supabase.auth.getSession();

    if (!session) {
      return NextResponse.json({ error: '認証が必要です' }, { status: 401 });
    }

    // Get event
    const { data: event, error: eventError } = await supabase
      .from('events')
      .select('*')
      .eq('id', id)
      .single();

    if (eventError || !event) {
      return NextResponse.json(
        { error: 'イベントが見つかりません' },
        { status: 404 }
      );
    }

    // Check if user is organizer
    if (event.organizer_id !== session.user.id) {
      return NextResponse.json({ error: '権限がありません' }, { status: 403 });
    }

    // Get participants
    const { data: participants } = await supabase
      .from('event_participants')
      .select('*, users(email)')
      .eq('event_id', id);

    const emails = participants
      ?.map((p) => {
        const users = p.users as unknown as { email: string } | null;
        return users?.email;
      })
      .filter((e): e is string => !!e) || [];

    // Get FreeBusy data using the provider token
    const providerToken = session.provider_token;
    if (!providerToken) {
      return NextResponse.json(
        { error: 'Google Calendarへのアクセス権がありません。再ログインしてください。' },
        { status: 401 }
      );
    }

    const busyTimes = await getFreeBusy(
      providerToken,
      emails,
      event.candidate_range_start,
      event.candidate_range_end
    );

    // Find common slots
    const slots = findCommonSlots(
      busyTimes,
      new Date(event.candidate_range_start),
      new Date(event.candidate_range_end),
      event.duration_minutes
    );

    // Limit to top 10 slots
    const topSlots = slots.slice(0, 10);

    // Delete existing candidate slots
    await supabase
      .from('candidate_slots')
      .delete()
      .eq('event_id', id);

    // Insert new candidate slots
    if (topSlots.length > 0) {
      const { error: insertError } = await supabase
        .from('candidate_slots')
        .insert(
          topSlots.map((slot) => ({
            event_id: id,
            start_at: slot.start.toISOString(),
            end_at: slot.end.toISOString(),
          }))
        );

      if (insertError) throw insertError;
    }

    // Update event status to polling
    await supabase
      .from('events')
      .update({ status: 'polling' })
      .eq('id', id);

    return NextResponse.json({ slots: topSlots });
  } catch (err) {
    console.error('Error fetching slots:', err);
    return NextResponse.json(
      { error: '候補日の取得中にエラーが発生しました' },
      { status: 500 }
    );
  }
}

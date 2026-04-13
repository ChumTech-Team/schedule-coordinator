import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createCalendarEvent } from '@/lib/google';

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const { slotId } = await request.json();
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

    if (event.organizer_id !== session.user.id) {
      return NextResponse.json({ error: '権限がありません' }, { status: 403 });
    }

    // Get selected slot
    const { data: slot } = await supabase
      .from('candidate_slots')
      .select('*')
      .eq('id', slotId)
      .single();

    if (!slot) {
      return NextResponse.json(
        { error: '候補日が見つかりません' },
        { status: 404 }
      );
    }

    // Get participant emails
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

    // Create Google Calendar event
    const providerToken = session.provider_token;
    if (!providerToken) {
      return NextResponse.json(
        { error: 'Google Calendarへのアクセス権がありません。再ログインしてください。' },
        { status: 401 }
      );
    }

    await createCalendarEvent(
      providerToken,
      event.title,
      slot.start_at,
      slot.end_at,
      emails,
      { addGoogleMeet: event.meeting_type === 'online' }
    );

    // Update event as confirmed
    await supabase
      .from('events')
      .update({
        status: 'confirmed',
        confirmed_start: slot.start_at,
      })
      .eq('id', id);

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error('Error confirming event:', err);
    return NextResponse.json(
      { error: 'イベントの確定中にエラーが発生しました' },
      { status: 500 }
    );
  }
}

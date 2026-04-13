export type EventStatus = 'draft' | 'polling' | 'confirmed' | 'cancelled';
export type MeetingType = 'online' | 'in_person';
export type ParticipantRole = 'organizer' | 'participant';

export interface User {
  id: string;
  email: string;
  display_name: string;
  google_refresh_token: string | null;
  created_at: string;
  updated_at: string;
}

export interface Event {
  id: string;
  organizer_id: string;
  title: string;
  duration_minutes: number;
  meeting_type: MeetingType;
  candidate_range_start: string;
  candidate_range_end: string;
  status: EventStatus;
  confirmed_start: string | null;
  created_at: string;
  updated_at: string;
}

export interface EventParticipant {
  id: string;
  event_id: string;
  user_id: string;
  role: ParticipantRole;
  created_at: string;
}

export interface CandidateSlot {
  id: string;
  event_id: string;
  start_at: string;
  end_at: string;
  created_at: string;
}

export interface EventWithParticipants extends Event {
  event_participants: (EventParticipant & { users: User })[];
  candidate_slots: CandidateSlot[];
}

export interface Database {
  public: {
    Tables: {
      users: {
        Row: User;
        Insert: Omit<User, 'created_at' | 'updated_at'>;
        Update: Partial<Omit<User, 'id' | 'created_at'>>;
      };
      events: {
        Row: Event;
        Insert: Omit<Event, 'id' | 'created_at' | 'updated_at' | 'confirmed_start'>;
        Update: Partial<Omit<Event, 'id' | 'created_at'>>;
      };
      event_participants: {
        Row: EventParticipant;
        Insert: Omit<EventParticipant, 'id' | 'created_at'>;
        Update: Partial<Omit<EventParticipant, 'id' | 'created_at'>>;
      };
      candidate_slots: {
        Row: CandidateSlot;
        Insert: Omit<CandidateSlot, 'id' | 'created_at'>;
        Update: Partial<Omit<CandidateSlot, 'id' | 'created_at'>>;
      };
    };
  };
}

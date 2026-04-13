import { google } from 'googleapis';

export function getGoogleOAuth2Client() {
  return new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    `${process.env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/callback`
  );
}

export function getCalendarClient(accessToken: string) {
  const auth = getGoogleOAuth2Client();
  auth.setCredentials({ access_token: accessToken });
  return google.calendar({ version: 'v3', auth });
}

export interface FreeBusyTimeSlot {
  start: string;
  end: string;
}

export interface FreeBusyResult {
  [email: string]: FreeBusyTimeSlot[];
}

export async function getFreeBusy(
  accessToken: string,
  emails: string[],
  timeMin: string,
  timeMax: string
): Promise<FreeBusyResult> {
  const calendar = getCalendarClient(accessToken);

  const response = await calendar.freebusy.query({
    requestBody: {
      timeMin,
      timeMax,
      items: emails.map((email) => ({ id: email })),
    },
  });

  const result: FreeBusyResult = {};
  const calendars = response.data.calendars;

  if (calendars) {
    for (const email of emails) {
      const calendarData = calendars[email];
      result[email] = (calendarData?.busy || []).map((slot) => ({
        start: slot.start || '',
        end: slot.end || '',
      }));
    }
  }

  return result;
}

export async function createCalendarEvent(
  accessToken: string,
  summary: string,
  start: string,
  end: string,
  attendeeEmails: string[],
  options?: { addGoogleMeet?: boolean }
) {
  const calendar = getCalendarClient(accessToken);

  const requestBody: {
    summary: string;
    start: { dateTime: string; timeZone: string };
    end: { dateTime: string; timeZone: string };
    attendees: { email: string }[];
    conferenceData?: {
      createRequest: {
        requestId: string;
        conferenceSolutionKey: { type: string };
      };
    };
  } = {
    summary,
    start: {
      dateTime: start,
      timeZone: 'Asia/Tokyo',
    },
    end: {
      dateTime: end,
      timeZone: 'Asia/Tokyo',
    },
    attendees: attendeeEmails.map((email) => ({ email })),
  };

  if (options?.addGoogleMeet) {
    requestBody.conferenceData = {
      createRequest: {
        requestId: crypto.randomUUID(),
        conferenceSolutionKey: { type: 'hangoutsMeet' },
      },
    };
  }

  const response = await calendar.events.insert({
    calendarId: 'primary',
    requestBody,
    conferenceDataVersion: options?.addGoogleMeet ? 1 : undefined,
    sendUpdates: 'all',
  });

  return response.data;
}

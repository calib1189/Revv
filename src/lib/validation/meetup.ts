export interface MeetupFields {
  title: string;
  locationName: string;
  startsAt: string;
}

export function validateMeetup(fields: MeetupFields): string | null {
  const title = fields.title.trim();
  if (title.length === 0) return "Give it a title.";
  if (title.length > 120) return "Title must be 120 characters or fewer.";

  const locationName = fields.locationName.trim();
  if (locationName.length === 0) return "Add a location.";
  if (locationName.length > 200) return "Location must be 200 characters or fewer.";

  if (!fields.startsAt) return "Pick a date and time.";
  const startsAt = new Date(fields.startsAt);
  if (Number.isNaN(startsAt.getTime())) return "That date and time isn't valid.";
  if (startsAt.getTime() < Date.now() - 60 * 60 * 1000) {
    return "Pick a time that hasn't already passed.";
  }

  return null;
}

/** A shared meet's link back to where it was posted, as an https URL, or
 * null if it isn't a usable link. People paste links without the
 * scheme ("instagram.com/p/..."), so one is added. */
export function normalizeSourceUrl(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed.replace(/^http:/i, "https:") : `https://${trimmed}`;
  let url: URL;
  try {
    url = new URL(withScheme);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || !url.hostname.includes(".") || /\s/.test(trimmed)) return null;
  return withScheme.length <= 500 ? withScheme : null;
}

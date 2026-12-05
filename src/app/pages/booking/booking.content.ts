import { BUSINESS } from '../../data/business';

/** Booking page copy (plan §2.4). British English, "we/you" voice. */
export const BOOKING_CONTENT = {
  label: 'Form 03 / Job sheet',
  title: 'Book a repair',
  intro:
    "Tell us what's wrong with your bike. We'll reply within one working day with a suggested slot.",
  demoNoticeTitle: 'Demo site',
  demoNotice:
    "Please note: this is a demo site. The form doesn't send anything – your details stay in your browser.",
  required: 'Fields marked * are required.',
  submit: 'Check request',
  liveSubmit: 'Send request',
  submitting: 'Sending…',
  submitError: `We couldn't send your request. Please try again, or call us on ${BUSINESS.phone}.`,
  errorPrefix: 'Error:',
  /** Live mode (Supabase): server answers that aren't about a single field. */
  serverErrors: {
    bike: "That bike is no longer available. Choose 'Something else' or another bike.",
    rateLimited: `You've already sent 3 requests today. Please call us on ${BUSINESS.phone}.`,
    busy: "We're getting a lot of requests right now. Please try again later or call us.",
    network:
      "We couldn't reach our booking system just now, so nothing was sent. Your details are still in the form: try again in a minute, or contact us directly.",
  },

  sections: {
    you: 'About you',
    job: 'The job',
  },

  next: {
    label: 'Next steps',
    title: 'What happens next?',
    steps: [
      'We review your request and suggest a slot.',
      'You bring your bike in and we confirm the price.',
      "We call as soon as it's ready.",
    ],
    callUsLead: 'Rather talk?',
    callUs: `Call ${BUSINESS.phone}`,
    emailLead: 'Or email',
  },

  done: {
    label: 'Request checked',
    title: 'Thanks, {name} – your request is complete.',
    liveLabel: 'Request received',
    liveTitle: "Thanks, {name} – we've received your request.",
    trackTitle: 'Your tracking link',
    trackText:
      "Keep this link: it's the only way to see your booking's status. Anyone with the link can see the status (not your contact details).",
    trackOpen: 'Open tracking page',
    copy: 'Copy link',
    copied: 'Link copied',
    copyFailed: 'Copy failed: select the link and copy it by hand.',
    demo: 'Because this is a demo, nothing has been sent. You can email the request to us instead: your email app will open with everything filled in.',
    reference: 'Your reference: {reference}',
    summary: 'Your details',
    mailto: 'Send by email',
    again: 'New request',
    notGiven: 'Not given',
    consentYes: 'Yes',
  },

  mail: {
    subject: 'Repair request: {service}',
  },

  fields: {
    name: { label: 'Your name' },
    email: { label: 'Email address' },
    phone: { label: 'Phone number (optional)' },
    service: { label: 'Service', placeholder: 'Choose a service' },
    bikeType: { label: 'Type of bike', placeholder: 'Choose a type' },
    date: { label: 'Preferred drop-off day', hint: 'Tuesday to Saturday, from tomorrow' },
    slot: { label: 'Drop-off time' },
    message: {
      label: "What's wrong with your bike?",
      hint: 'For example: rear brake squeaks, chain slips in 3rd gear',
      counter: '{count} of {max} characters',
    },
    consent: { label: "I'm happy for Spokehouse to contact me about this request." },
    contact: 'Contact about this request',
  },

  slots: {
    morning: 'Morning (opening–12:00)',
    afternoon: 'Afternoon (13:30–18:30)',
  },

  extraServices: {
    groupLabel: 'Other',
    'test-ride': 'Test ride (refurbished bike)',
    other: 'Something else / not sure',
  },

  testRideMessage: 'Test ride: {bike}',
  datePicked: 'Picked: {date}',
} as const;

/** "There is 1 problem with your request" / "There are 3 problems with your request". */
export function errorSummaryTitle(count: number): string {
  return count === 1
    ? 'There is 1 problem with your request'
    : `There are ${count} problems with your request`;
}

/**
 * Error messages per field, in priority order: the first key present in a
 * control's `errors` decides the message shown.
 */
export const BOOKING_ERRORS = {
  name: {
    required: 'Enter your name (at least 2 characters).',
    length: 'Enter your name (at least 2 characters).',
  },
  email: {
    required: 'Enter a valid email address, like name@example.com.',
    email: 'Enter a valid email address, like name@example.com.',
    emailDomain: 'Enter a valid email address, like name@example.com.',
  },
  phone: {
    phone: 'Enter a valid phone number, like 07700 900123.',
  },
  service: {
    required: 'Choose a service.',
    service: 'Choose a service.',
  },
  bikeType: {
    required: 'Choose your type of bike.',
    bikeType: 'Choose your type of bike.',
  },
  date: {
    required: 'Choose a preferred day.',
    dateFormat: 'Choose a preferred day.',
    dateTooEarly: 'Choose a day from tomorrow onwards.',
    dateTooLate: 'Choose a day within the next 60 days.',
    dateClosed: "We're closed on Sundays and Mondays – choose Tuesday to Saturday.",
  },
  slot: {
    required: 'Choose a drop-off time.',
    slot: 'Choose a drop-off time.',
    saturdayMorning: 'On Saturdays we only take bikes in the morning.',
  },
  message: {
    required: 'Describe the problem briefly (at least 10 characters).',
    messageTooShort: 'Describe the problem briefly (at least 10 characters).',
    messageTooLong: 'Keep it under 1000 characters.',
  },
  consent: {
    required: 'Tick the box so we can contact you about your request.',
  },
} as const;

export type BookingField = keyof typeof BOOKING_ERRORS;

/** Field order for the form and the error summary. */
export const BOOKING_FIELD_ORDER: readonly BookingField[] = [
  'name',
  'email',
  'phone',
  'service',
  'bikeType',
  'date',
  'slot',
  'message',
  'consent',
];

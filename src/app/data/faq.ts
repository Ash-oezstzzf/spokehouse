import { FaqItem } from './models';

export const FAQ: readonly FaqItem[] = [
  {
    id: 'appointment',
    question: 'Do I need an appointment?',
    answer:
      'Not for punctures and small fixes: just drop by. For servicing, e-bikes and fitting, please request a slot first.',
  },
  {
    id: 'duration',
    question: 'How long does a repair take?',
    answer:
      "Small repairs are usually done the same day; a service takes 1–3 working days. We'll give you an exact time when you drop off.",
  },
  {
    id: 'parts',
    question: 'What do parts cost?',
    answer:
      'Parts are added to the labour price at shop price. We always ask before replacing anything.',
  },
  {
    id: 'ebike-brands',
    question: 'Do you work on all e-bike brands?',
    answer:
      'The bike side, yes. For motors and batteries we cover the common mid-drive systems; please ask first about hub motors.',
  },
  {
    id: 'payment',
    question: 'How can I pay?',
    answer: 'Card, contactless or cash.',
  },
  {
    id: 'loan-bike',
    question: 'Can I borrow a bike while mine is in?',
    answer:
      'Yes. With a full service we lend you a town bike for free, while we have one available.',
  },
];

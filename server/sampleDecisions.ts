import type { Example } from './samples.ts'

export const decisions: Example[] = [
  {
    id: 6,
    company: 'Juniper Medical',
    title: 'Enable SSO with Microsoft Entra ID',
    notes: 'IT needs Entra ID for all employees. They already manage user accounts manually.',
    tags: ['SSO', 'SAML', 'Identity'],
    amount: 9_600_000,
    requester: 'Alex Morgan',
    assignee: 'Sam Rivera',
    dueInDays: -1,
    ageHours: 32,
    reviewHours: 3.5,
    decision: {
      verdict: 'conditional',
      reasoning:
        'The Business plan includes SAML. IT must supply identity provider metadata and a test account for sign-in verification.',
      reply:
        'Your Business plan includes single sign-on with Microsoft Entra ID. Please ask your IT team to share the identity provider metadata and set up a test account so we can verify sign-in.',
      evidence: '',
    },
  },
  {
    id: 5,
    company: 'Lattice Design',
    title: 'Sign in with Okta',
    notes: 'The customer wants to use Okta for single sign-on on their current Business plan.',
    tags: ['SSO', 'Okta'],
    amount: 3_500_000,
    requester: 'Maya Chen',
    assignee: 'Sam Rivera',
    dueInDays: -3,
    ageHours: 95,
    reviewHours: 1.5,
    decision: {
      verdict: 'approved',
      reasoning: 'The existing plan supports Okta. An administrator needs to register the app in Okta.',
      reply:
        'Your current plan supports Okta sign-in. We can walk your administrator through the app registration steps.',
      evidence: '',
    },
  },
  {
    id: 4,
    company: 'Reef Systems',
    title: 'Download admin activity as CSV',
    notes: 'The security team needs a record of settings changed by administrators.',
    tags: ['Audit logs', 'CSV'],
    amount: 6_100_000,
    requester: 'Jamie Brooks',
    assignee: 'Jordan Lee',
    dueInDays: -5,
    ageHours: 128,
    reviewHours: 6,
    decision: {
      verdict: 'approved',
      reasoning: 'The audit log export accepts a maximum date range of 90 days per file.',
      reply:
        'You can export admin activity as CSV from the audit log. Select up to 90 days per download.',
      evidence: '',
    },
  },
  {
    id: 3,
    company: 'Atlas Works',
    title: 'Update all sites simultaneously',
    notes: 'Stock counts must change at exactly the same time at every site.',
    tags: ['API', 'Integrations'],
    amount: 4_200_000,
    requester: 'Alex Morgan',
    assignee: 'Nina Patel',
    dueInDays: -7,
    ageHours: 175,
    reviewHours: 4.2,
    decision: {
      verdict: 'declined',
      reasoning: 'Our API processes updates asynchronously. Delivery times differ across sites.',
      reply:
        'We cannot guarantee that every site will update at the same instant. If a short delay is acceptable, we can discuss scheduled updates.',
      evidence: '',
    },
  },
]

import type { Example } from './samples.ts'

export const requests: Example[] = [
  {
    id: 12,
    company: 'Northstar Labs',
    title: 'SAML single sign-on with Microsoft Entra ID',
    notes:
      'Northstar wants all 500 employees across three offices to sign in with Microsoft Entra ID. Their IT lead can run a pilot next week.\n\nDoes their current plan cover SAML? What do we need from their team before the pilot?',
    tags: ['SAML', 'SSO', 'Identity'],
    amount: 12_000_000,
    requester: 'Alex Morgan',
    assignee: 'Sam Rivera',
    dueInDays: 0,
    ageHours: 3,
    reviewHours: 2.5,
  },
  {
    id: 11,
    company: 'Beacon Health',
    title: 'Export audit logs to CSV',
    notes:
      'Compliance needs a year of activity records for an audit. Can an admin export the entire year in one file? Which fields are included?',
    tags: ['Audit logs', 'CSV'],
    amount: 5_400_000,
    requester: 'Maya Chen',
    assignee: 'Jordan Lee',
    dueInDays: 1,
    ageHours: 2,
  },
  {
    id: 10,
    company: 'Foundry Supply',
    title: 'Sync orders with the warehouse API',
    notes:
      'The warehouse needs new orders before the next picking run. Can the current API keep up during peak hours?',
    tags: ['API', 'Integrations'],
    amount: 8_500_000,
    requester: 'Jamie Brooks',
    assignee: 'Nina Patel',
    dueInDays: 2,
    ageHours: 8,
    reviewHours: 5,
    question:
      'How many orders arrive in the busiest hour, and how long can the warehouse wait for each update?',
  },
  {
    id: 9,
    company: 'Pier Logistics',
    title: 'Restrict admin access by IP address',
    notes:
      'Admins should only sign in from the head office. Can we apply this restriction to individual departments?',
    tags: ['IP allowlist', 'Security'],
    amount: 3_100_000,
    requester: 'Alex Morgan',
    assignee: 'Jordan Lee',
    dueInDays: 3,
    ageHours: 6,
    reviewHours: 1,
  },
  {
    id: 8,
    company: 'Torch Studio',
    title: 'Send approval alerts to Slack',
    notes:
      'Each agency team wants approvals posted to its own Slack workspace. Can a single account connect to several workspaces?',
    tags: ['Slack', 'Notifications'],
    amount: 1_800_000,
    requester: 'Maya Chen',
    assignee: 'Sam Rivera',
    dueInDays: 4,
    ageHours: 10,
  },
  {
    id: 7,
    company: 'Cedar Trading',
    title: 'Update user roles in bulk',
    notes:
      'HR moves people between departments every quarter. Can an administrator update existing roles in a single upload?',
    tags: ['Permissions', 'CSV'],
    amount: 4_300_000,
    requester: 'Jamie Brooks',
    assignee: 'Nina Patel',
    dueInDays: 6,
    ageHours: 26,
  },
]

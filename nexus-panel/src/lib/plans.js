export const PLANS = [
  {
    id: 'free',
    name: 'Free',
    price: 0,
    days: 0,
    bots: 2,
    ram: '256 MB / slot',
    logs: '24h retention',
    badge: null,
    features: ['2 bot slots', 'Live telemetry', 'Watchdog restarts', '24h log retention', 'Community support'],
  },
  {
    id: 'starter',
    name: 'Starter',
    price: 15,
    days: 15,
    bots: 5,
    ram: '512 MB / slot',
    logs: '7d retention',
    features: ['5 bot slots', '7-day log retention', 'Priority deploy queue', 'Licence keys included', 'Email support'],
  },
  {
    id: 'pro',
    name: 'Pro',
    price: 100,
    days: 30,
    bots: 15,
    ram: '1 GB / slot',
    logs: '30d retention',
    badge: 'Most popular',
    features: ['15 bot slots', '30-day log retention', 'Zero-downtime restarts', 'Bulk licence issuing', 'Priority support'],
  },
  {
    id: 'lifetime',
    name: 'Lifetime',
    price: 600,
    days: 0,
    bots: 50,
    ram: '2 GB / slot',
    logs: 'unlimited',
    features: ['50 bot slots', 'Unlimited log retention', 'Dedicated node', 'Reseller licence engine', 'Direct line to the team'],
  },
];

export const LICENCE_PLANS = [
  { value: '1day', label: '1 day trial', days: 1 },
  { value: '7day', label: '7 days', days: 7 },
  { value: '30day', label: '30 days', days: 30 },
  { value: '90day', label: '90 days', days: 90 },
  { value: 'lifetime', label: 'Lifetime', days: 36500 },
];

export const BOT_LIMIT = 15;

export function planOf(name) {
  return PLANS.find((p) => p.id === name) || PLANS[0];
}

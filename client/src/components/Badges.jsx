import { STATUS_TONE, URGENCY_TONE } from '../constants';

export function UrgencyBadge({ urgency }) {
  return <span className={`badge capitalize ${URGENCY_TONE[urgency] || ''}`}>{urgency}</span>;
}

export function StatusBadge({ status }) {
  return <span className={`badge capitalize ${STATUS_TONE[status] || ''}`}>{status}</span>;
}

export function EligibilityBadge({ profile, eligibility }) {
  if (!profile.available) {
    return <span className="badge">Not available right now</span>;
  }
  if (eligibility.eligible) {
    return <span className="badge badge-green">Eligible to donate</span>;
  }
  const days = eligibility.daysUntilEligible;
  return (
    <span className="badge badge-amber">
      Eligible in {days} {days === 1 ? 'day' : 'days'}
    </span>
  );
}

import { useState } from 'react';
import { describeError } from '../api/client';
import { donors, requests } from '../api/endpoints';
import { EligibilityBadge, UrgencyBadge } from '../components/Badges';
import DonorProfileForm from '../components/DonorProfileForm';
import { ErrorMessage, Loading, Notice } from '../components/Feedback';
import { formatDateTime } from '../constants';
import useLoad from '../hooks/useLoad';

function MatchingRequest({ request, onResponded, onStale }) {
  const [error, setError] = useState(null);
  const [sending, setSending] = useState(false);

  async function respond() {
    setSending(true);
    setError(null);
    try {
      const result = await requests.respond(request.id);
      onResponded(result.request);
    } catch (err) {
      setError(describeError(err));
      setSending(false);
      // 409: the request closed, or this donor already responded, since the list loaded.
      if (err.response?.status === 409) onStale();
    }
  }

  return (
    <li className="list-item">
      <div className="list-item-body">
        <h3>
          {request.units} {request.units === 1 ? 'unit' : 'units'} of {request.bloodGroup} ·{' '}
          <span className="capitalize">{request.area}</span>
        </h3>
        <p className="muted">
          {request.hospitalName || 'A hospital'} · needed by {formatDateTime(request.neededBy)}
        </p>
        <div className="badge-group">
          <UrgencyBadge urgency={request.urgency} />
        </div>
        <ErrorMessage error={error} />
      </div>
      <div className="list-item-side">
        {request.hasResponded ? (
          <span className="badge badge-green">You offered to donate</span>
        ) : (
          <button type="button" onClick={respond} disabled={sending}>
            {sending ? 'Sending…' : 'I can donate'}
          </button>
        )}
      </div>
    </li>
  );
}

function MatchingRequests({ version, children }) {
  const { data, error, loading, reload, setData } = useLoad(donors.matchingRequests, [version]);

  const markResponded = (updated) =>
    setData((current) => ({
      requests: current.requests.map((request) => (request.id === updated.id ? updated : request)),
    }));

  return (
    <section className="card">
      <div className="section-header">
        <h2>Requests you can help with</h2>
        <button type="button" className="button-secondary button-small" onClick={reload} disabled={loading}>
          {loading ? 'Refreshing…' : 'Refresh'}
        </button>
      </div>
      {children}
      {loading && !data && <Loading label="Finding requests near you…" />}
      <ErrorMessage error={error} onRetry={reload} />
      {data?.requests.length === 0 && (
        <p className="empty">No open requests match you right now. Check back later.</p>
      )}
      {data?.requests.length > 0 && (
        <ul className="list">
          {data.requests.map((request) => (
            <MatchingRequest key={request.id} request={request} onResponded={markResponded} onStale={reload} />
          ))}
        </ul>
      )}
    </section>
  );
}

export default function DonorDashboard() {
  const { data, error, loading, reload, setData } = useLoad(donors.getProfile, []);
  // Changing this reloads the matching requests after the profile is saved.
  const [version, setVersion] = useState(0);

  if (loading && !data) return <Loading />;
  if (!data) return <ErrorMessage error={error} onRetry={reload} />;

  const { profile, eligibility } = data;

  return (
    <>
      <section className="card">
        <div className="section-header">
          <h1>Your donor profile</h1>
          {profile && <EligibilityBadge profile={profile} eligibility={eligibility} />}
        </div>
        {!profile && (
          <Notice>Fill in your profile so hospitals near you can find you when they need blood.</Notice>
        )}
        <DonorProfileForm
          profile={profile}
          onSaved={(saved) => {
            setData(saved);
            setVersion((v) => v + 1);
          }}
        />
      </section>

      {profile && (
        <MatchingRequests version={version}>
          {!eligibility.eligible && (
            <Notice tone="warning">
              {profile.available
                ? 'Requests will appear here once you are eligible to donate again.'
                : 'Mark yourself as available to see requests.'}
            </Notice>
          )}
        </MatchingRequests>
      )}
    </>
  );
}

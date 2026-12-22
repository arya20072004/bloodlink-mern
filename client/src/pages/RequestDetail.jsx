import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { describeError } from '../api/client';
import { requests } from '../api/endpoints';
import { StatusBadge, UrgencyBadge } from '../components/Badges';
import { ErrorMessage, Loading, Notice } from '../components/Feedback';
import { formatDateTime } from '../constants';
import useLoad from '../hooks/useLoad';

const loadRequest = (id) =>
  Promise.all([requests.get(id), requests.matches(id)]).then(([detail, found]) => ({
    request: detail.request,
    matches: found.matches,
  }));

function StatusActions({ request, onChanged, onStale }) {
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);

  async function setStatus(status, question) {
    if (!window.confirm(question)) return;
    setSaving(true);
    setError(null);
    try {
      onChanged((await requests.setStatus(request.id, status)).request);
    } catch (err) {
      setError(describeError(err));
      // 409: the request was closed elsewhere, e.g. in another tab, so show its current state.
      if (err.response?.status === 409) onStale();
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <ErrorMessage error={error} />
      <div className="actions">
        <button
          type="button"
          disabled={saving}
          onClick={() => setStatus('fulfilled', 'Mark this request as fulfilled? It cannot be reopened.')}
        >
          Mark fulfilled
        </button>
        <button
          type="button"
          className="button-secondary"
          disabled={saving}
          onClick={() => setStatus('cancelled', 'Cancel this request? It cannot be reopened.')}
        >
          Cancel request
        </button>
      </div>
    </>
  );
}

function Responders({ responders }) {
  if (responders.length === 0) {
    return <p className="empty">No one has responded yet. Matching donors see this request on their dashboard.</p>;
  }
  return (
    <ul className="list">
      {responders.map((donor) => (
        <li key={donor.id} className="list-item">
          <div className="list-item-body">
            <h3>{donor.name}</h3>
            <p className="muted">
              {donor.bloodGroup} · <span className="capitalize">{donor.area}</span> · responded{' '}
              {formatDateTime(donor.respondedAt)}
            </p>
          </div>
          <div className="list-item-side">
            <a href={`tel:${donor.phone}`}>Call {donor.phone}</a>
          </div>
        </li>
      ))}
    </ul>
  );
}

function Matches({ matches, responders }) {
  const responded = new Set(responders.map(({ id }) => id));
  if (matches.length === 0) {
    return (
      <p className="empty">
        No eligible donors with a compatible blood group are registered in this area right now.
      </p>
    );
  }
  return (
    <ul className="list">
      {matches.map((donor) => (
        <li key={donor.id} className="list-item">
          <div className="list-item-body">
            <h3>{donor.name}</h3>
            <p className="muted">
              <span className="capitalize">{donor.area}</span>
            </p>
          </div>
          <div className="list-item-side">
            {responded.has(donor.id) ? (
              <span className="badge badge-green">Responded</span>
            ) : (
              <span className="badge">Not responded yet</span>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}

export default function RequestDetail() {
  const { id } = useParams();
  const { data, error, loading, reload, setData } = useLoad(() => loadRequest(id), [id]);

  if (loading && !data) return <Loading />;
  if (!data) {
    return (
      <section className="card">
        <ErrorMessage error={error} onRetry={reload} />
        <p>
          <Link to="/hospital">Back to your requests</Link>
        </p>
      </section>
    );
  }

  const { request, matches } = data;
  const isOpen = request.status === 'open';

  return (
    <>
      <Link to="/hospital" className="back-link">
        ← Back to your requests
      </Link>
      <section className="card">
        <div className="section-header">
          <h1>
            {request.units} {request.units === 1 ? 'unit' : 'units'} of {request.bloodGroup}
          </h1>
          <div className="badge-group">
            <StatusBadge status={request.status} />
            <UrgencyBadge urgency={request.urgency} />
          </div>
        </div>
        <dl className="details">
          <dt>Area</dt>
          <dd className="capitalize">{request.area}</dd>
          <dt>Needed by</dt>
          <dd>{formatDateTime(request.neededBy)}</dd>
          <dt>Created</dt>
          <dd>{formatDateTime(request.createdAt)}</dd>
          {request.rawText && (
            <>
              <dt>Original text</dt>
              <dd>
                “{request.rawText}”{' '}
                <span className="muted">{request.parsedByAI ? '(filled in by AI, then checked)' : ''}</span>
              </dd>
            </>
          )}
        </dl>
        {isOpen && (
          <StatusActions
            request={request}
            onChanged={(updated) => setData({ ...data, request: updated })}
            onStale={reload}
          />
        )}
        {!isOpen && <Notice>This request is {request.status} and can no longer change.</Notice>}
      </section>

      <section className="card">
        <h2>Donors who responded</h2>
        <Responders responders={request.responders} />
      </section>

      <section className="card">
        <div className="section-header">
          <h2>Matching donors</h2>
          <button type="button" className="button-secondary button-small" onClick={reload} disabled={loading}>
            {loading ? 'Refreshing…' : 'Refresh'}
          </button>
        </div>
        <p className="muted">
          Eligible donors with a compatible blood group in this area. Their phone number appears
          above once they respond.
        </p>
        <ErrorMessage error={error} />
        <Matches matches={matches} responders={request.responders} />
      </section>
    </>
  );
}

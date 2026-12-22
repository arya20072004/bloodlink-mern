import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { describeError } from '../api/client';
import { requests } from '../api/endpoints';
import { StatusBadge, UrgencyBadge } from '../components/Badges';
import { ErrorMessage, Loading, Notice } from '../components/Feedback';
import RequestForm from '../components/RequestForm';
import { formatDateTime } from '../constants';
import useLoad from '../hooks/useLoad';

const RAW_TEXT_MAX_LENGTH = 1000;
const EMPTY_DRAFT = { bloodGroup: null, units: null, area: null, urgency: null, neededBy: null };

function NewRequest() {
  const navigate = useNavigate();
  const [rawText, setRawText] = useState('');
  // { draft, parsedByAI, message, rawText, id }. rawText is the text as it was when the form was
  // filled in, so editing the box afterwards can't save text the AI never read.
  const [review, setReview] = useState(null);
  const [error, setError] = useState(null);
  const [parsing, setParsing] = useState(false);

  async function readRequest(event) {
    event.preventDefault();
    setParsing(true);
    setError(null);
    const text = rawText.trim();
    try {
      const result = await requests.parse(text);
      setReview({ ...result, rawText: text, id: Date.now() });
    } catch (err) {
      setError(describeError(err));
    } finally {
      setParsing(false);
    }
  }

  const fillInByHand = () =>
    setReview({ draft: EMPTY_DRAFT, parsedByAI: false, message: null, rawText: rawText.trim(), id: Date.now() });

  return (
    <section className="card">
      <h1>Request blood</h1>
      <form onSubmit={readRequest} noValidate>
        <label>
          Describe what you need
          <textarea
            value={rawText}
            maxLength={RAW_TEXT_MAX_LENGTH}
            placeholder="need 2 units O negative near Kothrud by tonight"
            onChange={(event) => setRawText(event.target.value)}
          />
          <span className="hint">
            This text is sent to Google Gemini to fill in the form. Do not include patient names or
            other personal details.
          </span>
        </label>
        <ErrorMessage error={error} />
        <div className="actions">
          <button type="submit" disabled={parsing || rawText.trim() === ''}>
            {parsing ? 'Reading your request…' : 'Fill in the form for me'}
          </button>
          <button type="button" className="button-secondary" onClick={fillInByHand} disabled={parsing}>
            Fill in the form myself
          </button>
        </div>
      </form>

      {review && (
        <>
          <hr className="divider" />
          <h2>Check the details</h2>
          {review.message && (
            <Notice tone={review.parsedByAI ? 'info' : 'warning'}>{review.message}</Notice>
          )}
          <RequestForm
            key={review.id}
            draft={review.draft}
            rawText={review.rawText}
            parsedByAI={review.parsedByAI}
            onCreated={({ request }) => navigate(`/requests/${request.id}`)}
          />
        </>
      )}
    </section>
  );
}

function MyRequests() {
  const { data, error, loading, reload } = useLoad(requests.mine, []);

  return (
    <section className="card">
      <h2>Your requests</h2>
      {loading && !data && <Loading />}
      <ErrorMessage error={error} onRetry={reload} />
      {data?.requests.length === 0 && <p className="empty">You have not made any requests yet.</p>}
      {data?.requests.length > 0 && (
        <ul className="list">
          {data.requests.map((request) => (
            <li key={request.id} className="list-item">
              <div className="list-item-body">
                <h3>
                  <Link to={`/requests/${request.id}`}>
                    {request.units} {request.units === 1 ? 'unit' : 'units'} of {request.bloodGroup} ·{' '}
                    <span className="capitalize">{request.area}</span>
                  </Link>
                </h3>
                <p className="muted">Created {formatDateTime(request.createdAt)}</p>
              </div>
              <div className="list-item-side">
                <UrgencyBadge urgency={request.urgency} />
                <StatusBadge status={request.status} />
                <span className="badge">
                  {request.responderCount} {request.responderCount === 1 ? 'responder' : 'responders'}
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default function HospitalDashboard() {
  return (
    <>
      <NewRequest />
      <MyRequests />
    </>
  );
}

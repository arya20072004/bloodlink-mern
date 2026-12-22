import { useState } from 'react';
import { describeError } from '../api/client';
import { requests } from '../api/endpoints';
import { BLOOD_GROUPS, URGENCY_LEVELS } from '../constants';
import { ErrorMessage } from './Feedback';

// <input type="datetime-local"> works in the browser's own time zone, without one in the value.
function toLocalInput(iso) {
  if (!iso) return '';
  const date = new Date(iso);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

const toForm = (draft) => ({
  bloodGroup: draft.bloodGroup || '',
  units: draft.units ?? '',
  area: draft.area || '',
  urgency: draft.urgency || '',
  neededBy: toLocalInput(draft.neededBy),
});

// The editable request form, filled in from the AI's draft or empty for manual entry.
export default function RequestForm({ draft, rawText, parsedByAI, onCreated }) {
  const [form, setForm] = useState(() => toForm(draft));
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);

  const update = (event) => setForm({ ...form, [event.target.name]: event.target.value });

  async function submit(event) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const result = await requests.create({
        ...form,
        units: form.units === '' ? null : Number(form.units),
        // A value without a time zone is read as local time, then sent with one.
        neededBy: form.neededBy ? new Date(form.neededBy).toISOString() : null,
        rawText,
        parsedByAI,
      });
      onCreated(result);
    } catch (err) {
      setError(describeError(err));
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate>
      <div className="form-grid three">
        <label>
          Blood group needed
          <select name="bloodGroup" value={form.bloodGroup} onChange={update} required>
            <option value="" disabled>
              Choose…
            </option>
            {BLOOD_GROUPS.map((group) => (
              <option key={group}>{group}</option>
            ))}
          </select>
        </label>
        <label>
          Units
          <input name="units" type="number" min="1" step="1" value={form.units} onChange={update} required />
        </label>
        <label>
          Urgency
          <select name="urgency" value={form.urgency} onChange={update} required>
            <option value="" disabled>
              Choose…
            </option>
            {URGENCY_LEVELS.map((level) => (
              <option key={level} value={level}>
                {level[0].toUpperCase() + level.slice(1)}
              </option>
            ))}
          </select>
        </label>
        <label className="span-2">
          Area
          <input name="area" placeholder="For example, Kothrud" value={form.area} onChange={update} required />
          <span className="hint">Donors registered in exactly this area are matched.</span>
        </label>
        <label>
          <span>
            Needed by <span className="hint">(optional)</span>
          </span>
          <input name="neededBy" type="datetime-local" value={form.neededBy} onChange={update} />
        </label>
      </div>
      <ErrorMessage error={error} />
      <button type="submit" disabled={saving}>
        {saving ? 'Creating request…' : 'Create request and find donors'}
      </button>
    </form>
  );
}

import { useState } from 'react';
import { describeError } from '../api/client';
import { donors } from '../api/endpoints';
import { BLOOD_GROUPS, todayInputValue } from '../constants';
import { ErrorMessage, Notice } from './Feedback';

const toForm = (profile) => ({
  bloodGroup: profile?.bloodGroup || '',
  area: profile?.area || '',
  city: profile?.city || '',
  phone: profile?.phone || '',
  lastDonationDate: profile?.lastDonationDate || '',
  available: profile ? profile.available : true,
});

export default function DonorProfileForm({ profile, onSaved }) {
  const [form, setForm] = useState(() => toForm(profile));
  const [error, setError] = useState(null);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  const update = (event) => {
    const { name, type, checked, value } = event.target;
    setForm({ ...form, [name]: type === 'checkbox' ? checked : value });
    setSaved(false);
  };

  async function submit(event) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const result = await donors.saveProfile({
        ...form,
        lastDonationDate: form.lastDonationDate || null,
      });
      setForm(toForm(result.profile));
      setSaved(true);
      onSaved(result);
    } catch (err) {
      setError(describeError(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate>
      <div className="form-grid">
        <label>
          Blood group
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
          Phone
          <input
            name="phone"
            type="tel"
            inputMode="numeric"
            autoComplete="tel-national"
            placeholder="10 digits"
            value={form.phone}
            onChange={update}
            required
          />
          <span className="hint">Shared only with a hospital after you respond to its request.</span>
        </label>
        <label>
          Area
          <input name="area" placeholder="For example, Kothrud" value={form.area} onChange={update} required />
          <span className="hint">You are matched with requests for exactly this area.</span>
        </label>
        <label>
          City
          <input name="city" autoComplete="address-level2" value={form.city} onChange={update} />
        </label>
        <label>
          Last donation date
          <input
            name="lastDonationDate"
            type="date"
            max={todayInputValue()}
            value={form.lastDonationDate}
            onChange={update}
          />
          <span className="hint">Leave empty if you have never donated.</span>
        </label>
        <label className="checkbox-cell">
          <input name="available" type="checkbox" checked={form.available} onChange={update} />
          I am available to donate
        </label>
      </div>
      <ErrorMessage error={error} />
      {saved && <Notice tone="success">Profile saved.</Notice>}
      <button type="submit" disabled={saving}>
        {saving ? 'Saving…' : profile ? 'Save changes' : 'Save profile'}
      </button>
    </form>
  );
}

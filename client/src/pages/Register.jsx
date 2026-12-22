import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { describeError } from '../api/client';
import { ErrorMessage } from '../components/Feedback';
import { homeFor, useAuth } from '../context/AuthContext';

const ROLES = [
  { value: 'donor', label: 'I want to donate blood' },
  { value: 'hospital', label: 'I am requesting blood for a hospital' },
];

export default function Register() {
  const { user, register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'donor' });
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  if (user) return <Navigate to={homeFor(user)} replace />;

  const update = (event) => setForm({ ...form, [event.target.name]: event.target.value });

  async function submit(event) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const signedIn = await register(form);
      navigate(homeFor(signedIn), { replace: true });
    } catch (err) {
      setError(describeError(err));
      setSubmitting(false);
    }
  }

  return (
    <section className="card narrow">
      <h1>Create an account</h1>
      <form onSubmit={submit} noValidate>
        <fieldset>
          <legend>Account type</legend>
          {ROLES.map(({ value, label }) => (
            <label key={value} className="choice">
              <input type="radio" name="role" value={value} checked={form.role === value} onChange={update} />
              {label}
            </label>
          ))}
        </fieldset>
        <label>
          {form.role === 'hospital' ? 'Hospital name' : 'Your name'}
          <input name="name" autoComplete="name" value={form.name} onChange={update} required maxLength={100} />
        </label>
        <label>
          Email
          <input name="email" type="email" autoComplete="email" value={form.email} onChange={update} required />
        </label>
        <label>
          Password
          <input
            name="password"
            type="password"
            autoComplete="new-password"
            value={form.password}
            onChange={update}
            required
            minLength={8}
          />
          <span className="hint">At least 8 characters.</span>
        </label>
        <ErrorMessage error={error} />
        <button type="submit" disabled={submitting}>
          {submitting ? 'Creating account…' : 'Create account'}
        </button>
      </form>
      <p className="muted">
        Already registered? <Link to="/login">Log in</Link>
      </p>
    </section>
  );
}

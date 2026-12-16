import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth.js';
import Spinner from '../components/common/Spinner.jsx';
import ErrorState from '../components/common/ErrorState.jsx';

const MESSAGES = {
  access_denied: 'You cancelled Google sign-in. You can try again whenever you like.',
  INVALID_OAUTH_STATE: 'Your sign-in session expired. Please start again.',
  ACCOUNT_CONFLICT: 'This email is already linked to a different Google account.',
  EMAIL_NOT_VERIFIED: 'Your Google account email is not verified.',
};
// Only same-site paths are allowed as a destination.
const safeNext = (p) => (typeof p === 'string' && p.startsWith('/') && !p.startsWith('//') && !p.includes('\\') ? p : '/dashboard');

export default function AuthCallbackPage() {
  const [params] = useSearchParams();
  const { refresh, login } = useAuth();
  const navigate = useNavigate();
  const [failed, setFailed] = useState(null);
  const ran = useRef(false);

  useEffect(() => {
    if (ran.current) return;
    ran.current = true;
    const error = params.get('error');
    if (error) { setFailed(MESSAGES[error] || 'Sign-in did not complete. Please try again.'); return; }
    refresh().then((user) => {
      if (user) navigate(safeNext(params.get('next')), { replace: true });
      else setFailed('We could not start your session. Please try again.');
    });
  }, [params, refresh, navigate]);

  if (failed) {
    return (
      <div className="mx-auto max-w-md space-y-4">
        <ErrorState title="Sign-in failed" message={failed} onRetry={() => login('/dashboard')} />
        <Link to="/" className="text-sm font-semibold text-pine-dark underline">Back to home</Link>
      </div>
    );
  }
  return <div className="py-24 text-center"><Spinner label="Signing you in" /></div>;
}

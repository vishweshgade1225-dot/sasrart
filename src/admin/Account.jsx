import { useAuth } from '../context/AuthContext.jsx';
import { useUi } from '../context/UiContext.jsx';
import { PasswordForm } from './AuthPages.jsx';

export default function Account() {
  const { session } = useAuth();
  const { toast } = useUi();
  return (
    <>
      <div className="a-pagehead"><div><h1 className="a-title">Account</h1><p className="a-hint">Signed in as {session?.user?.email}</p></div></div>
      <section className="a-card">
        <h2>Change password</h2>
        <PasswordForm submitLabel="Update password" onDone={() => toast('Password updated.')} />
      </section>
      <section className="a-card">
        <h2>Security</h2>
        <ul className="a-bullets">
          <li>Only accounts listed as administrators in the database can open this dashboard.</li>
          <li>Public sign-up is turned off — nobody can create an admin account from the website.</li>
          <li>Forgot your password? Use “Forgot password?” on the login page to get a reset email.</li>
        </ul>
      </section>
    </>
  );
}

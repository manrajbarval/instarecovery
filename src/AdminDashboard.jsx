import { useEffect, useMemo, useState } from 'react';
import './admin.css';

const adminLogoUrl = `${import.meta.env.BASE_URL}logo.jpeg`;
const statusOptions = ['Needs review', 'In progress', 'Resolved'];
const paymentStatusOptions = ['Pending', 'Confirmed', 'Rejected'];

async function apiRequest(path, options = {}) {
  const response = await fetch(path, {
    credentials: 'same-origin',
    ...options
  });
  const contentType = response.headers.get('content-type') || '';
  const data = response.status === 204
    ? {}
    : contentType.includes('application/json')
      ? await response.json().catch(() => ({}))
      : {};
  if (!response.ok) {
    throw new Error(data.error || 'The server could not complete the request.');
  }
  if (response.status !== 204 && !contentType.includes('application/json')) {
    throw new Error('API response was not JSON. Check Vercel API routing and environment variables.');
  }
  return data;
}

function Icon({ name, size = 18 }) {
  const paths = {
    overview: <><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></>,
    requests: <><path d="M5 4.5h14A1.5 1.5 0 0 1 20.5 6v12a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 18V6A1.5 1.5 0 0 1 5 4.5Z" /><path d="M7.5 9h9M7.5 13h9M7.5 17h5" /></>,
    search: <><circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 4.3 4.3" /></>,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M7 3v4m10-4v4M3 10h18" /></>,
    arrow: <><path d="M5 12h14m-6-6 6 6-6 6" /></>,
    shield: <><path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z" /><path d="m9 12 2 2 4-4" /></>,
    clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
    check: <path d="m5 12 4 4L19 6" />,
    payment: <><rect x="2.5" y="5" width="19" height="14" rx="2" /><path d="M2.5 9h19M6 14h4" /></>,
    settings: <><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.88l.06.06-2.86 2.86-.06-.06A1.7 1.7 0 0 0 15 19.4a1.7 1.7 0 0 0-1 .6 1.7 1.7 0 0 0-.4 1.1V21H9.55v-.1A1.7 1.7 0 0 0 8.1 19.4a1.7 1.7 0 0 0-1.88.34l-.06.06-2.86-2.86.06-.06A1.7 1.7 0 0 0 3.7 15a1.7 1.7 0 0 0-.6-1 1.7 1.7 0 0 0-1.1-.4H2V9.55h.1A1.7 1.7 0 0 0 3.6 8.1a1.7 1.7 0 0 0-.34-1.88l-.06-.06L6.06 3.3l.06.06A1.7 1.7 0 0 0 8 3.7a1.7 1.7 0 0 0 1-.6 1.7 1.7 0 0 0 .4-1.1V2h4.05v.1A1.7 1.7 0 0 0 14.9 3.6a1.7 1.7 0 0 0 1.88-.34l.06-.06 2.86 2.86-.06.06A1.7 1.7 0 0 0 19.3 8a1.7 1.7 0 0 0 .6 1 1.7 1.7 0 0 0 1.1.4h.1v4.05h-.1A1.7 1.7 0 0 0 19.4 15Z" /></>
  };

  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      {paths[name]}
    </svg>
  );
}

function AdminLogin({ onLogin, error, submitting }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const submit = (event) => {
    event.preventDefault();
    onLogin({ email, password });
  };

  return (
    <main className="admin-login-page">
      <section className="admin-login-card">
        <a className="admin-brand admin-login-brand" href="/" aria-label="RecoveryHub home">
          <span className="admin-brand-mark"><img src={adminLogoUrl} alt="" /></span>
          <span>Recovery<span>Hub</span></span>
        </a>
        <p className="admin-kicker">SECURE WORKSPACE</p>
        <h1>Admin sign in</h1>
        <p className="admin-login-subtitle">Sign in to review submitted support requests.</p>
        <form className="admin-login-form" onSubmit={submit}>
          <label htmlFor="admin-email">Admin email</label>
          <input
            id="admin-email"
            autoComplete="username"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
          <label htmlFor="admin-password">Password</label>
          <input
            id="admin-password"
            autoComplete="current-password"
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
          />
          {error && <p className="admin-login-error" role="alert">{error}</p>}
          <button type="submit" disabled={submitting}>{submitting ? 'Signing in…' : 'Sign in securely'}</button>
        </form>
        <p className="admin-login-safety"><Icon name="shield" size={15} /> Password is checked on the server and is never stored in the browser.</p>
      </section>
    </main>
  );
}

function LoadingView() {
  return (
    <main className="admin-loading-page">
      <span className="admin-loading-mark"><Icon name="shield" size={21} /></span>
      <p>Checking secure admin session…</p>
    </main>
  );
}

function formattedDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Unknown' : new Intl.DateTimeFormat('en', {
    dateStyle: 'medium',
    timeStyle: 'short'
  }).format(date);
}

export default function AdminDashboard() {
  const [authState, setAuthState] = useState('checking');
  const [adminUser, setAdminUser] = useState(null);
  const [authError, setAuthError] = useState('');
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [requests, setRequests] = useState([]);
  const [isLoadingRequests, setIsLoadingRequests] = useState(false);
  const [requestError, setRequestError] = useState('');
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('All statuses');
  const [activeSection, setActiveSection] = useState('Overview');
  const [savingId, setSavingId] = useState('');
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [settings, setSettings] = useState({
    whatsappNumber: '',
    whatsappMessage: '',
    telegramUrl: '',
    upiId: '',
    paymentAmount: '',
    merchantName: ''
  });
  const [savingSettings, setSavingSettings] = useState(false);

  useEffect(() => {
    let active = true;
    apiRequest('/api/auth/me', { method: 'POST' })
      .then(({ user }) => {
        if (!active) return;
        setAdminUser(user);
        setAuthState('signed-in');
      })
      .catch((error) => {
        if (!active) return;
        if (!error.message.includes('Sign in')) setAuthError(error.message);
        setAuthState('signed-out');
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (authState !== 'signed-in') return undefined;
    let active = true;
    setIsLoadingRequests(true);
    setRequestError('');
    apiRequest('/api/requests')
      .then(({ requests: loadedRequests }) => {
        if (active) setRequests(loadedRequests);
      })
      .catch((error) => {
        if (active) setRequestError(error.message);
      })
      .finally(() => {
        if (active) setIsLoadingRequests(false);
      });
    return () => { active = false; };
  }, [authState]);

  useEffect(() => {
    if (authState !== 'signed-in') return;
    apiRequest('/api/settings')
      .then(({ settings: loadedSettings }) => setSettings(loadedSettings))
      .catch((error) => setRequestError(error.message));
  }, [authState]);

  const filteredRequests = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return requests.filter((request) => {
      const matchesQuery = !normalizedQuery || [
        request.id,
        request.username,
        request.platform,
        request.issue
      ].some((value) => value.toLowerCase().includes(normalizedQuery));
      const matchesStatus = statusFilter === 'All statuses' || request.status === statusFilter;
      return matchesQuery && matchesStatus;
    });
  }, [query, requests, statusFilter]);

  const counts = {
    total: requests.length,
    review: requests.filter((request) => request.status === 'Needs review').length,
    progress: requests.filter((request) => request.status === 'In progress').length,
    resolved: requests.filter((request) => request.status === 'Resolved').length
  };
  const payments = requests.filter((request) => Boolean(request.utr));
  const paymentCounts = {
    total: payments.length,
    pending: payments.filter((request) => request.paymentStatus === 'Pending').length,
    confirmed: payments.filter((request) => request.paymentStatus === 'Confirmed').length,
    rejected: payments.filter((request) => request.paymentStatus === 'Rejected').length
  };
  const paymentAmount = Number.parseFloat(settings.paymentAmount || '0');
  const confirmedAmount = Number.isFinite(paymentAmount)
    ? paymentAmount * paymentCounts.confirmed
    : 0;
  const formatAmount = (amount) => new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2
  }).format(amount);

  const signIn = async (credentials) => {
    setIsSigningIn(true);
    setAuthError('');
    try {
      const { user } = await apiRequest('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(credentials)
      });
      setAdminUser(user);
      setAuthState('signed-in');
    } catch (error) {
      setAuthError(error.message);
    } finally {
      setIsSigningIn(false);
    }
  };

  const signOut = async () => {
    try {
      await apiRequest('/api/auth/logout', { method: 'POST' });
      setAdminUser(null);
      setRequests([]);
      setAuthState('signed-out');
    } catch (error) {
      setRequestError(error.message);
    }
  };

  const updateStatus = async (id, status) => {
    setSavingId(id);
    setRequestError('');
    try {
      await apiRequest(`/api/request-status?id=${encodeURIComponent(id)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status })
      });
      setRequests((current) => current.map((item) => item.id === id ? { ...item, status } : item));
      setSelectedRequest((current) => current?.id === id ? { ...current, status } : current);
    } catch (error) {
      setRequestError(error.message);
    } finally {
      setSavingId('');
    }
  };

  const updatePaymentStatus = async (id, paymentStatus) => {
    setSavingId(id);
    setRequestError('');
    try {
      await apiRequest(`/api/payment-status?id=${encodeURIComponent(id)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ paymentStatus })
      });
      setRequests((current) => current.map((item) => item.id === id ? { ...item, paymentStatus } : item));
      setSelectedRequest((current) => current?.id === id ? { ...current, paymentStatus } : current);
    } catch (error) {
      setRequestError(error.message);
    } finally {
      setSavingId('');
    }
  };

  const saveSettings = async (event) => {
    event.preventDefault();
    setSavingSettings(true);
    setRequestError('');
    try {
      const { settings: savedSettings } = await apiRequest('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(settings)
      });
      setSettings(savedSettings);
    } catch (error) {
      setRequestError(error.message);
    } finally {
      setSavingSettings(false);
    }
  };

  if (authState === 'checking') return <LoadingView />;
  if (authState !== 'signed-in') {
    return <AdminLogin onLogin={signIn} error={authError} submitting={isSigningIn} />;
  }

  const title = activeSection === 'Payments' ? 'Payments' : activeSection === 'Requests' ? 'Requests' : activeSection === 'Settings' ? 'Settings' : 'Overview';
  const avatarLetter = adminUser?.email?.charAt(0).toUpperCase() || 'A';

  return (
    <div className="admin-page">
      {sidebarOpen && <button className="admin-sidebar-overlay" type="button" aria-label="Close sidebar" onClick={() => setSidebarOpen(false)} />}
      <aside className={`admin-sidebar${sidebarOpen ? ' open' : ''}`}>
        <button className="admin-sidebar-close" type="button" aria-label="Close sidebar" onClick={() => setSidebarOpen(false)}>×</button>
        <a className="admin-brand" href="/" aria-label="RecoveryHub home">
          <span className="admin-brand-mark"><img src={adminLogoUrl} alt="" /></span>
          <span>Recovery<span>Hub</span></span>
        </a>

        <div className="admin-workspace-label">WORKSPACE</div>
        <nav className="admin-nav" aria-label="Admin navigation">
          {['Overview', 'Requests', 'Payments', 'Settings'].map((section) => (
            <button
              className={`admin-nav-link${activeSection === section ? ' active' : ''}`}
              key={section}
              onClick={() => {
                setActiveSection(section);
                setSidebarOpen(false);
              }}
              type="button"
            >
              <Icon name={section === 'Overview' ? 'overview' : section === 'Requests' ? 'requests' : section === 'Payments' ? 'payment' : 'settings'} />
              <span>{section}</span>
              {(section === 'Requests' || section === 'Payments') && (
                <span className="admin-nav-count">{section === 'Requests' ? counts.total : paymentCounts.total}</span>
              )}
            </button>
          ))}
        </nav>

        <div className="admin-sidebar-bottom">
          <div className="admin-sidebar-note">
            <span className="admin-note-icon"><Icon name="shield" size={16} /></span>
            <strong>Privacy first</strong>
            <p>Only platform, username and issue are saved. Never request passwords or OTPs.</p>
          </div>
          <div className="admin-profile">
            <div className="admin-avatar">{avatarLetter}</div>
            <div><strong>{adminUser.email}</strong><span>Administrator</span></div>
            <button className="admin-logout" type="button" onClick={signOut}>Log out</button>
          </div>
        </div>
      </aside>

      <main className="admin-main">
        <header className="admin-topbar">
          <div className="admin-topbar-left">
            <button className="admin-menu-button" type="button" aria-label="Open sidebar" onClick={() => setSidebarOpen(true)}>☰</button>
            <div className="admin-breadcrumb">Workspace <span>/</span> <strong>{title}</strong></div>
          </div>
          <div className="admin-topbar-right">
            <span className="admin-demo-chip"><span /> Live data</span>
            <div className="admin-top-avatar">{avatarLetter}</div>
          </div>
        </header>

        <div className="admin-content">
          <section className="admin-heading-row">
            <div>
              <p className="admin-kicker">RECOVERYHUB ADMIN</p>
              <h1>{title}</h1>
              <p className="admin-heading-subtitle">Review and manage submitted support requests.</p>
            </div>
            <div className="admin-date-chip"><Icon name="calendar" size={16} />{new Intl.DateTimeFormat('en', { dateStyle: 'medium' }).format(new Date())}</div>
          </section>

          <div className="admin-demo-banner" role="note">
            <span className="admin-banner-icon"><Icon name="shield" size={17} /></span>
            <p><strong>Request data is limited</strong> — the dashboard stores platform, username, issue, status and submission time. Passwords, OTPs, recovery codes and payment details are not part of the admin API.</p>
          </div>

          {requestError && <p className="admin-request-error" role="alert">{requestError}</p>}

          {activeSection === 'Settings' ? (
            <section className="admin-settings-panel">
              <div className="admin-panel-heading">
                <div><h2>Public site settings</h2><p>Update WhatsApp support and payment details.</p></div>
              </div>
              <form className="admin-settings-form" onSubmit={saveSettings}>
                <label>WhatsApp number with country code<input value={settings.whatsappNumber} onChange={(event) => setSettings((current) => ({ ...current, whatsappNumber: event.target.value }))} inputMode="tel" placeholder="919982706764" /></label>
                <label>WhatsApp default message<textarea value={settings.whatsappMessage} onChange={(event) => setSettings((current) => ({ ...current, whatsappMessage: event.target.value }))} rows={4} /></label>
                <label>Telegram link<input value={settings.telegramUrl} onChange={(event) => setSettings((current) => ({ ...current, telegramUrl: event.target.value }))} inputMode="url" placeholder="https://t.me/PriyaIDHelp" /></label>
                <label>UPI ID<input value={settings.upiId} onChange={(event) => setSettings((current) => ({ ...current, upiId: event.target.value }))} placeholder="example@upi" /></label>
                <label>Payment amount<input value={settings.paymentAmount} onChange={(event) => setSettings((current) => ({ ...current, paymentAmount: event.target.value }))} inputMode="decimal" placeholder="499" /></label>
                <label>Merchant name<input value={settings.merchantName} onChange={(event) => setSettings((current) => ({ ...current, merchantName: event.target.value }))} placeholder="RECOVERY HUB" /></label>
                <button type="submit" disabled={savingSettings}>{savingSettings ? 'Saving…' : 'Save settings'}</button>
              </form>
            </section>
          ) : activeSection === 'Payments' ? (
            <>
              <section className="admin-stat-grid" aria-label="Payment summary">
                <article className="admin-stat-card"><div className="admin-stat-top"><span>Payment requests</span><span className="admin-stat-icon violet"><Icon name="payment" size={18} /></span></div><strong>{paymentCounts.total}</strong><small>UTRs submitted</small></article>
                <article className="admin-stat-card"><div className="admin-stat-top"><span>Pending</span><span className="admin-stat-icon amber"><Icon name="clock" size={18} /></span></div><strong>{paymentCounts.pending}</strong><small>Awaiting verification</small></article>
                <article className="admin-stat-card"><div className="admin-stat-top"><span>Confirmed</span><span className="admin-stat-icon green"><Icon name="check" size={18} /></span></div><strong>{paymentCounts.confirmed}</strong><small>Payment confirmed</small></article>
                <article className="admin-stat-card"><div className="admin-stat-top"><span>Rejected</span><span className="admin-stat-icon blue"><Icon name="shield" size={18} /></span></div><strong>{paymentCounts.rejected}</strong><small>Payment rejected</small></article>
              </section>

              <section className="admin-requests-panel">
                <div className="admin-panel-heading">
                  <div><h2>Payment verification</h2><p>Review submitted UTRs and update payment status.</p></div>
                </div>
                <div className="admin-table-wrap">
                  <table className="admin-table">
                    <thead><tr><th>REQUEST</th><th>UTR / TRANSACTION ID</th><th>SUBMITTED</th><th>STATUS</th></tr></thead>
                    <tbody>
                      {payments.map((request) => (
                        <tr key={request.id}>
                          <td><div className="admin-request-id">{request.id.slice(-8).toUpperCase()}</div><div className="admin-username">@{request.username} · {request.fullName}</div></td>
                          <td className="admin-utr">{request.utr}</td>
                          <td className="admin-submitted">{formattedDate(request.paymentSubmittedAt || request.createdAt)}</td>
                          <td>
                            <label className="admin-status-control">
                              <span className="admin-sr-only">Update payment status for request {request.id}</span>
                              <select
                                disabled={savingId === request.id || ['Confirmed', 'Rejected'].includes(request.paymentStatus)}
                                onChange={(event) => updatePaymentStatus(request.id, event.target.value)}
                                value={request.paymentStatus || 'Pending'}
                              >
                                {paymentStatusOptions.map((status) => <option key={status}>{status}</option>)}
                              </select>
                            </label>
                            {['Confirmed', 'Rejected'].includes(request.paymentStatus) && <div className="admin-final-status-note">Final — cannot be changed</div>}
                          </td>
                        </tr>
                      ))}
                      {payments.length === 0 && <tr><td className="admin-empty" colSpan="4">No payment requests have been submitted yet.</td></tr>}
                    </tbody>
                  </table>
                </div>
                <div className="admin-table-footer">Showing <strong>{payments.length}</strong> payment requests <span>UTR verification</span></div>
              </section>
            </>
          ) : (
            <>
              <section className="admin-stat-grid" aria-label="Request summary">
                <article className="admin-stat-card admin-stat-card-highlight">
                  <div className="admin-stat-top"><span>Confirmed revenue</span><span className="admin-stat-icon green"><Icon name="check" size={18} /></span></div>
                  <strong>{formatAmount(confirmedAmount)}</strong><small>{paymentCounts.confirmed} payment{paymentCounts.confirmed === 1 ? '' : 's'} confirmed</small>
                </article>
                <article className="admin-stat-card">
                  <div className="admin-stat-top"><span>Pending payments</span><span className="admin-stat-icon amber"><Icon name="clock" size={18} /></span></div>
                  <strong>{paymentCounts.pending}</strong><small>{formatAmount((Number.isFinite(paymentAmount) ? paymentAmount : 0) * paymentCounts.pending)} awaiting verification</small>
                </article>
                <article className="admin-stat-card">
                  <div className="admin-stat-top"><span>Total requests</span><span className="admin-stat-icon violet"><Icon name="requests" size={18} /></span></div>
                  <strong>{counts.total}</strong><small>Saved support requests</small>
                </article>
                <article className="admin-stat-card">
                  <div className="admin-stat-top"><span>Resolved</span><span className="admin-stat-icon green"><Icon name="check" size={18} /></span></div>
                  <strong>{counts.resolved}</strong><small>Marked complete</small>
                </article>
              </section>

              <section className="admin-requests-panel">
            <div className="admin-panel-heading">
              <div>
                <h2>{activeSection === 'Overview' ? 'Recent requests' : 'All requests'}</h2>
                <p>Search records and update their status.</p>
              </div>
              <button className="admin-view-all" type="button" onClick={() => setActiveSection(activeSection === 'Overview' ? 'Requests' : 'Overview')}>
                {activeSection === 'Overview' ? 'View all' : 'Back to overview'} <Icon name="arrow" size={15} />
              </button>
            </div>

            <div className="admin-toolbar">
              <label className="admin-search">
                <Icon name="search" size={17} />
                <input
                  aria-label="Search requests"
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search by ID, username, platform..."
                  value={query}
                />
              </label>
              <label className="admin-filter">
                <span className="admin-sr-only">Filter by status</span>
                <select onChange={(event) => setStatusFilter(event.target.value)} value={statusFilter}>
                  <option>All statuses</option>
                  {statusOptions.map((status) => <option key={status}>{status}</option>)}
                </select>
              </label>
            </div>

            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr><th>REQUEST</th><th>PLATFORM</th><th>ISSUE</th><th>SUBMITTED</th><th>STATUS</th></tr>
                </thead>
                <tbody>
                  {filteredRequests.map((request) => (
                    <tr key={request.id}>
                      <td>
                        <div className="admin-request-id">{request.id.slice(-8).toUpperCase()}</div>
                        <div className="admin-username">@{request.username}</div>
                        <button className="admin-details-button" type="button" onClick={() => setSelectedRequest(request)}>View details</button>
                      </td>
                      <td><span className={`admin-platform-mark ${request.platform.toLowerCase()}`}>{request.platform === 'Instagram' ? 'IG' : 'f'}</span><span className="admin-platform-name">{request.platform}</span></td>
                      <td>{request.issue}</td>
                      <td className="admin-submitted">{formattedDate(request.createdAt)}</td>
                      <td>
                        <label className="admin-status-control">
                          <span className="admin-sr-only">Update status for request {request.id}</span>
                          <select
                            disabled={savingId === request.id}
                            onChange={(event) => updateStatus(request.id, event.target.value)}
                            value={request.status}
                          >
                            {statusOptions.map((status) => <option key={status}>{status}</option>)}
                          </select>
                        </label>
                      </td>
                    </tr>
                  ))}
                  {!isLoadingRequests && filteredRequests.length === 0 && (
                    <tr><td className="admin-empty" colSpan="5">{requests.length ? 'No requests match your search.' : 'No requests have been submitted yet.'}</td></tr>
                  )}
                  {isLoadingRequests && <tr><td className="admin-empty" colSpan="5">Loading requests…</td></tr>}
                </tbody>
              </table>
            </div>
            <div className="admin-table-footer">Showing <strong>{filteredRequests.length}</strong> of <strong>{requests.length}</strong> requests <span>MongoDB-backed</span></div>
          </section>
            </>
          )}
          <footer className="admin-footer"><span>RecoveryHub · Admin workspace</span><span>Authenticated · Request fields only</span></footer>
        </div>
      </main>
      {selectedRequest && (
        <div className="admin-modal-backdrop">
          <section className="admin-details-modal" role="dialog" aria-modal="true" aria-labelledby="admin-details-title">
            <div className="admin-modal-heading">
              <div><p className="admin-kicker">REQUEST {selectedRequest.id.slice(-8).toUpperCase()}</p><h2 id="admin-details-title">Account details</h2></div>
              <button className="admin-modal-close" type="button" onClick={() => setSelectedRequest(null)} aria-label="Close request details">×</button>
            </div>
            <dl className="admin-details-list">
              <div><dt>Full name</dt><dd>{selectedRequest.fullName}</dd></div>
              <div><dt>Mobile number</dt><dd>{selectedRequest.mobileNumber}</dd></div>
              <div><dt>Username</dt><dd>@{selectedRequest.username}</dd></div>
              <div><dt>Platform</dt><dd>{selectedRequest.platform}</dd></div>
              <div><dt>Issue</dt><dd>{selectedRequest.issue}</dd></div>
              <div><dt>Suspended on</dt><dd>{selectedRequest.suspendedDate}</dd></div>
              <div><dt>Approx. followers</dt><dd>{selectedRequest.followersRange}</dd></div>
              <div><dt>Verified blue tick</dt><dd>{selectedRequest.verified}</dd></div>
              <div><dt>Payment status</dt><dd>{selectedRequest.paymentStatus || 'Not submitted'}</dd></div>
              <div><dt>UTR / transaction ID</dt><dd>{selectedRequest.utr || 'Not submitted'}</dd></div>
              <div><dt>Submitted</dt><dd>{formattedDate(selectedRequest.createdAt)}</dd></div>
            </dl>
            <p className="admin-details-safety">Do not ask users for passwords, OTPs, or recovery codes.</p>
          </section>
        </div>
      )}
    </div>
  );
}

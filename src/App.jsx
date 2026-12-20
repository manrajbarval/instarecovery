import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import AdminDashboard from './AdminDashboard.jsx';

const appBase = import.meta.env.BASE_URL;
const routeUrl = (path) => `${appBase}${path.replace(/^\//, '')}`;
const assetUrl = (path) => `${appBase}assets/${path}`;
const logoUrl = `${appBase}logo.jpeg`;
const requestHistoryKey = 'recoveryhub-request-history';

const readRequestHistory = () => {
  try {
    const stored = JSON.parse(localStorage.getItem(requestHistoryKey) || '[]');
    if (Array.isArray(stored) && stored.length > 0) return stored;
  } catch {}

  try {
    const lastRequest = JSON.parse(localStorage.getItem('recoveryhub-last-request') || '{}');
    const paymentRequest = JSON.parse(localStorage.getItem('recoveryhub-payment-status') || '{}');
    const legacyRequest = paymentRequest.requestId ? paymentRequest : lastRequest;
    const legacyHistory = legacyRequest.requestId ? [legacyRequest] : [];
    if (legacyHistory.length > 0) {
      localStorage.setItem(requestHistoryKey, JSON.stringify(legacyHistory));
    }
    return legacyHistory;
  } catch {
    return [];
  }
};

const saveRequestToHistory = (request) => {
  if (!request.requestId) return;
  const history = readRequestHistory().filter((item) => item.requestId !== request.requestId);
  history.unshift(request);
  localStorage.setItem(requestHistoryKey, JSON.stringify(history));
};

const updateRequestInHistory = (requestId, updates) => {
  const history = readRequestHistory().map((item) =>
    item.requestId === requestId ? { ...item, ...updates } : item
  );
  localStorage.setItem(requestHistoryKey, JSON.stringify(history));
};

const ShieldIcon = () => <img className="shield-mark logo-mark" src={logoUrl} alt="" />;
const InstagramIcon = () => <img className="instagram-mark" src={assetUrl('insta.jpg')} alt="Instagram" />;
const LockIcon = () => <span className="lock-mark" aria-hidden="true">⌑</span>;
const MenuIcon = () => <span aria-hidden="true">☰</span>;
const CloseIcon = () => <span aria-hidden="true">×</span>;

function QRPaymentPage() {
  const [upiId, setUpiId] = useState('bharatpe2e0n0z8f9n94389@unitype');
  const [merchantName, setMerchantName] = useState('RECOVER HUB');
  const [amount, setAmount] = useState('499');
  useEffect(() => {
    fetch(routeUrl('api/settings'))
      .then((response) => response.json())
      .then((result) => {
        const settings = result.settings;
        if (!settings) return;
        setUpiId(settings.upiId || upiId);
        setMerchantName(settings.merchantName || merchantName);
        setAmount(settings.paymentAmount || amount);
      })
      .catch(() => {});
  }, []);
  const upiParams = new URLSearchParams({
    pa: upiId,
    pn: merchantName,
    am: amount,
    cu: 'INR',
    tn: 'BHARAT PAY'
  });
  const upiDeepLink = `upi://pay?${upiParams.toString()}`;
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [secondsLeft, setSecondsLeft] = useState(7 * 60);
  const [utr, setUtr] = useState('');
  const [utrError, setUtrError] = useState('');
  const [utrSubmitted, setUtrSubmitted] = useState(false);
  const [copied, setCopied] = useState(false);
  const [successPopup, setSuccessPopup] = useState(false);

  const copyUpiId = async () => {
    await navigator.clipboard.writeText(upiId);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  useEffect(() => {
    QRCode.toDataURL(upiDeepLink, {
      width: 520,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: { dark: '#111111', light: '#FFFFFF' }
    }).then(setQrDataUrl).catch(() => setQrDataUrl(''));
  }, [upiDeepLink]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setSecondsLeft((current) => Math.max(0, current - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const minutes = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const seconds = String(secondsLeft % 60).padStart(2, '0');

  const submitUtr = async (event) => {
    event.preventDefault();
    const cleanUtr = utr.trim().toUpperCase();
    if (secondsLeft <= 0) {
      setUtrError('Payment time has expired. Please return and start again.');
      return;
    }
    if (!/^[A-Z0-9]{6,35}$/.test(cleanUtr)) {
      setUtrError('Enter a valid UTR or transaction reference ID.');
      return;
    }
    setUtrError('');
    let draft = {};
    try {
      draft = JSON.parse(localStorage.getItem('recoveryhub-request-draft') || '{}');
    } catch {
      draft = {};
    }
    if (!draft.platform || !draft.username || !draft.issue) {
      setUtrError('Request details are missing. Please fill the account form again.');
      return;
    }

    let submitResult = {};
    try {
      const response = await fetch(routeUrl('api/submit-request'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...draft, utr: cleanUtr })
      });
      const contentType = response.headers.get('content-type') || '';
      submitResult = contentType.includes('application/json')
        ? await response.json().catch(() => ({}))
        : {};
      if (!response.ok) {
        throw new Error(
          submitResult.error ||
          (contentType.includes('text/html') ? 'Payment API route is not deployed correctly.' : 'Unable to submit payment verification.')
        );
      }
    } catch (submitError) {
      setUtrError(submitError instanceof Error ? submitError.message : 'Unable to submit payment verification.');
      return;
    }

    setUtrSubmitted(true);
    const currentRequest = {
      ...draft,
      requestId: submitResult.request?.id,
      createdAt: submitResult.request?.createdAt
    };
    const paymentReceipt = {
      ...currentRequest,
      utr: cleanUtr,
      paymentStatus: 'Pending',
      submittedAt: new Date().toISOString()
    };
    localStorage.removeItem('recoveryhub-request-draft');
    localStorage.setItem('recoveryhub-payment-status', JSON.stringify(paymentReceipt));
    localStorage.setItem('recoveryhub-last-request', JSON.stringify(paymentReceipt));
    saveRequestToHistory(paymentReceipt);
    updateRequestInHistory(currentRequest.requestId, paymentReceipt);
    setSuccessPopup(true);
  };

  const continueToStatus = () => {
    setSuccessPopup(false);
    window.location.assign(routeUrl('payment-status'));
  };

  return (
    <div className="qr-payment-page">
      <main className="qr-payment-main">
        <section className="qr-payment-card">
          <h1 className="qr-page-title">Secure Payment</h1>
          <p className="qr-page-subtitle">Scan the QR code using your supported UPI app</p>
          <div
            className="qr-progress"
            role="progressbar"
            aria-label="Payment time remaining"
            aria-valuemin={0}
            aria-valuemax={420}
            aria-valuenow={secondsLeft}
          >
            <span style={{ width: `${(secondsLeft / 420) * 100}%` }} />
          </div>
          <time className="qr-countdown" aria-live="polite">{minutes}:{seconds}</time>
          <strong className="qr-amount">₹{amount} <small>INR</small></strong>
          <div className="qr-frame">{qrDataUrl ? <img src={qrDataUrl} alt={`UPI payment QR code with ₹${amount} prefilled`} /> : <span className="qr-loading">Generating QR...</span>}</div>
          <p className="qr-apps">Open Google Pay, PhonePe, Paytm or another UPI app.</p>
          <p className="qr-instruction">Scan this QR to view the ₹{amount} payment request.</p>
          <div className="upi-id"><span>UPI ID:</span><strong>{upiId}</strong><button type="button" onClick={copyUpiId}>{copied ? 'Copied' : 'Copy UPI ID'}</button></div>
          <a className="upi-deep-link" href={upiDeepLink}>Open in UPI App</a>
          {qrDataUrl && <a className="qr-download" href={qrDataUrl} download="recoveryhub-payment-499-qr.png">Download Payment QR</a>}
          <form className="utr-form" onSubmit={submitUtr}>
            <label htmlFor="utr">Enter UTR / Transaction ID</label>
            <input
              id="utr"
              value={utr}
              onChange={(event) => setUtr(event.target.value)}
              placeholder="Example: 412345678901"
              disabled={secondsLeft <= 0 || utrSubmitted}
              autoComplete="off"
            />
            {utrError && <p className="utr-error" role="alert">{utrError}</p>}
            {utrSubmitted ? <p className="utr-success">UTR submitted for verification.</p> : <button type="submit" disabled={secondsLeft <= 0}>Submit UTR</button>}
          </form>
          <div className="qr-verification"><span /><small>{secondsLeft <= 0 ? 'payment time expired' : 'payment verification'}</small></div>
        </section>
      </main>
      {successPopup && (
        <div className="success-popup-backdrop" role="presentation">
          <div className="success-popup" role="alertdialog" aria-modal="true" aria-labelledby="success-popup-title">
            <div className="success-popup-icon" aria-hidden="true">✓</div>
            <h2 id="success-popup-title">Request Sent Successfully</h2>
            <p>Your payment request has been submitted for verification.</p>
            <button type="button" onClick={continueToStatus}>Continue</button>
          </div>
        </div>
      )}
    </div>
  );
}

function Logo() {
  return (
    <a className="brand" href="#home" aria-label="RecoveryHub Home">
      <span className="brand-icon"><ShieldIcon /></span>
      <span>Recovery <b>Hub</b></span>
    </a>
  );
}

function AssistanceCard({ platform, icon, href }) {
  return (
    <a className="assistance-link" href={href}>
      <span className="platform-icon">{icon}</span>
      <span>{platform} Account Assistance</span>
      <span className="arrow">→</span>
    </a>
  );
}

function AssistancePage({ platform }) {
  const [username, setUsername] = useState('');
  const [fullName, setFullName] = useState('');
  const [issue, setIssue] = useState('');
  const [suspendedDate, setSuspendedDate] = useState('');
  const [followersRange, setFollowersRange] = useState('');
  const [verified, setVerified] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [consent, setConsent] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [paymentAmount, setPaymentAmount] = useState('499');
  useEffect(() => {
    fetch(routeUrl('api/settings'))
      .then((response) => response.json())
      .then((result) => {
        if (result.settings?.paymentAmount) setPaymentAmount(result.settings.paymentAmount);
      })
      .catch(() => {});
  }, []);
  const isInstagram = platform === 'Instagram';
  const detailsReady = username.trim().replace(/^@/, '').length >= (isInstagram ? 3 : 5)
    && fullName.trim().length >= 2
    && Boolean(issue)
    && Boolean(suspendedDate)
    && Boolean(followersRange)
    && Boolean(verified)
    && /^\+?\d{8,15}$/.test(mobileNumber.trim())
    && consent;
  const issues = isInstagram
    ? ['Disabled Account', 'Suspended Account', 'Blocked / Restricted Account', 'Deleted Account', 'Hacked Account', 'Locked Account', 'Temporarily Deactivated Account', 'Unable to Log In', 'Other Account Issue']
    : ['Disabled Account', 'Suspended Account', 'Blocked / Restricted Account', 'Deleted Account', 'Hacked Account', 'Locked Account', 'Deactivated Account', 'Unable to Log In', 'Other Account Issue'];

  const submit = async (event) => {
    event.preventDefault();
    const cleanUsername = username.trim().replace(/^@/, '');
    if (cleanUsername.length < (isInstagram ? 3 : 5)) {
      setError(`Enter a valid ${platform} username.`);
      return;
    }
    if (!issue) {
      setError('Please select an account issue.');
      return;
    }
    if (fullName.trim().length < 2) {
      setError('Enter your full name.');
      return;
    }
    if (!suspendedDate || suspendedDate > new Date().toISOString().slice(0, 10)) {
      setError('Enter a valid account suspension date.');
      return;
    }
    if (!followersRange || !verified) {
      setError('Complete the remaining account details.');
      return;
    }
    if (!/^\+?\d{8,15}$/.test(mobileNumber.trim())) {
      setError('Enter a valid mobile number with country code.');
      return;
    }
    if (!consent) {
      setError('Consent is required to submit these details.');
      return;
    }
    setError('');
    const draft = {
      platform,
      username: cleanUsername,
      issue,
      fullName: fullName.trim(),
      suspendedDate,
      followersRange,
      verified,
      mobileNumber: mobileNumber.trim(),
      consent
    };
    localStorage.setItem('recoveryhub-request-draft', JSON.stringify(draft));
    localStorage.setItem('recoveryhub-last-request', JSON.stringify(draft));
    window.location.assign(routeUrl('qr-payment'));
  };

  if (submitted) {
    const officialUrl = 'https://www.instagram.com/accounts/password/reset/';
    return (
      <div className="assistance-page">
        <header className="assistance-header"><a href={routeUrl('')} className="assistance-brand"><ShieldIcon /> <span>RecoveryHub.</span></a></header>
        <main className="assistance-main">
          <section className="assistance-card success-card">
            <div className="success-icon">✓</div>
            <h1>Information Request Ready</h1>
            <p>Your account issue has been reviewed locally.</p>
            <dl>
              <div><dt>Platform</dt><dd>{platform}</dd></div>
              <div><dt>Username</dt><dd>@{username.trim().replace(/^@/, '')}</dd></div>
              <div><dt>Issue</dt><dd>{issue}</dd></div>
            </dl>
            <a className="submit-assistance" href={officialUrl} target="_blank" rel="noreferrer">Continue with Official Instagram Recovery</a>
            <button className="back-button" onClick={() => setSubmitted(false)}>Edit Details</button>
            <p className="safety-note">Never share passwords, OTPs, recovery codes, or PINs. Only the official platform can restore account access.</p>
          </section>
        </main>
        <footer className="assistance-footer">RecoveryHub · Independent Account Assistance</footer>
      </div>
    );
  }

  return (
    <div className="assistance-page">
      <header className="assistance-header"><a href={routeUrl('')} className="assistance-brand"><ShieldIcon /> <span>RecoveryHub.</span></a></header>
      <main className="assistance-main">
        <form className="assistance-card" onSubmit={submit}>
          <div className="assistance-logo instagram"><InstagramIcon /></div>
          <h1>{platform} Account Assistance</h1>
          <p className="service-subtitle">{isInstagram ? 'Account assistance service' : 'Independent assistance service'}</p>
          <div className="service-badge">INDEPENDENT SUPPORT SERVICE</div>
          <label>{platform} Username
            <div className="input-wrap"><span>@</span><input value={username} onChange={(event) => setUsername(event.target.value)} placeholder={`Enter your ${platform} username`} /></div>
          </label>
          <label>{isInstagram ? 'Select Account Issue' : 'Choose Account Issue'}
            <select value={issue} onChange={(event) => setIssue(event.target.value)}>
              <option value="">-- {isInstagram ? 'Choose' : 'Select'} your account issue --</option>
              {issues.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </label>
          <label>{platform} Account Full Name
            <input className="request-field" autoComplete="name" value={fullName} onChange={(event) => setFullName(event.target.value)} placeholder="Enter your full name" maxLength={100} />
          </label>
          <label>Mobile Number (with country code)
            <input className="request-field" type="tel" inputMode="tel" autoComplete="tel" value={mobileNumber} onChange={(event) => setMobileNumber(event.target.value)} placeholder="+91 9876543210" maxLength={18} />
          </label>
          <label>When was your account suspended?
            <input className="request-field" type="date" value={suspendedDate} onChange={(event) => setSuspendedDate(event.target.value)} max={new Date().toISOString().slice(0, 10)} />
          </label>
          <label>How many followers did you have? (Approx)
            <select className="request-field" value={followersRange} onChange={(event) => setFollowersRange(event.target.value)}>
              <option value="">Choose a follower range</option>
              <option value="0-1,000">0–1,000</option>
              <option value="1,001-10,000">1,001–10,000</option>
              <option value="10,001-50,000">10,001–50,000</option>
              <option value="50,001-100,000">50,001–100,000</option>
              <option value="100,000+">100,000+</option>
            </select>
          </label>
          <fieldset className="verified-field">
            <legend>Did your account have a verified blue tick?</legend>
            <div className="verified-options">
              {['Yes', 'No'].map((option) => (
                <label key={option}><input type="radio" name="verified" value={option} checked={verified === option} onChange={(event) => setVerified(event.target.value)} />{option}</label>
              ))}
            </div>
          </fieldset>
          {error && <p className="form-error" role="alert">{error}</p>}
          <p className="independent-warning">RecoveryHub is independent and is not affiliated with Instagram or Meta. Recovery decisions are made only by the official platform. Never share your password, OTP, or recovery codes.</p>
          <p className="request-data-notice">Your name, username and account details will be sent to RecoveryHub to process this request. Do not enter passwords, OTPs, or recovery codes.</p>
          <label className="request-consent"><input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} />I agree to share these details for this support request.</label>
          <div className="fee-box"><span>{isInstagram ? 'Service Fee' : 'Independent Service Fee'}</span><strong>₹{paymentAmount} <small>INR</small></strong></div>
          {detailsReady && <button className="payment-button" type="submit" disabled={isSubmitting}><span aria-hidden="true">▣</span> {isSubmitting ? 'Saving request…' : `Continue to Payment · ₹${paymentAmount}`}</button>}
          <p className="selection-status">{detailsReady ? 'Username and account issue selected.' : 'Enter username and select account issue to continue.'}</p>
          <p className="safety-note">
            Never share your password, OTP, recovery codes or UPI PIN. A fee does not guarantee account recovery.
          </p>
        </form>
      </main>
      <footer className="assistance-footer">RecoveryHub · Independent Instagram Assistance</footer>
    </div>
  );
}

function PaymentStatusPage() {
  let payment = {};
  try {
    payment = JSON.parse(localStorage.getItem('recoveryhub-payment-status') || '{}');
  } catch {
    payment = {};
  }
  const [paymentStatus, setPaymentStatus] = useState(payment.paymentStatus || 'Pending');
  const [paymentAmount, setPaymentAmount] = useState('499');

  useEffect(() => {
    fetch(routeUrl('api/settings'))
      .then((response) => response.json())
      .then((result) => {
        if (result.settings?.paymentAmount) setPaymentAmount(result.settings.paymentAmount);
      })
      .catch(() => {});
    if (!payment.requestId) return undefined;
    let active = true;
    fetch(routeUrl(`api/request-status?id=${encodeURIComponent(payment.requestId)}`))
      .then((response) => response.json())
      .then((result) => {
        if (active && result.request?.paymentStatus) setPaymentStatus(result.request.paymentStatus);
      })
      .catch(() => {});
    return () => { active = false; };
  }, [payment.requestId]);

  const username = payment.username || 'Not available';
  const issue = payment.issue || 'Not available';
  const platform = payment.platform || 'Not available';
  const submittedAt = payment.submittedAt
    ? new Date(payment.submittedAt).toLocaleString()
    : 'Not available';

  return (
    <div className="payment-status-page">
      <header className="status-header">
        <a href={routeUrl('')} className="assistance-brand"><ShieldIcon /> <span>RecoveryHub.</span></a>
      </header>
      <main className="status-main">
        <section className="status-card">
          <div className="status-orbit" aria-hidden="true"><span /></div>
          <p className="status-eyebrow">Payment Verification</p>
          <h1>Request Status</h1>
          <div className={`status-badge status-${paymentStatus.toLowerCase()}`}><span /> {paymentStatus}</div>
          <dl className="status-details">
            <div><dt>Platform</dt><dd>{platform}</dd></div>
            <div><dt>Username</dt><dd>@{username}</dd></div>
            <div><dt>Issue</dt><dd>{issue}</dd></div>
            <div><dt>Amount</dt><dd>₹{paymentAmount}</dd></div>
            <div><dt>Submitted</dt><dd>{submittedAt}</dd></div>
          </dl>
          <p className="status-note">
            {paymentStatus === 'Confirmed'
              ? 'Your payment has been confirmed.'
              : paymentStatus === 'Rejected'
                ? 'Your payment was not confirmed. Please contact support.'
                : 'Your request has been submitted and is currently under verification.'}
          </p>
          <a className="status-home-button" href={routeUrl('')}>Back to Home</a>
        </section>
      </main>
      <footer className="status-footer">RecoveryHub · Independent Account Assistance</footer>
    </div>
  );
}

function MyRequestPage() {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    const localRequests = readRequestHistory();
    setRequests(localRequests);
    if (localRequests.length === 0) {
      setLoading(false);
      setError('No request is saved in this browser.');
      return undefined;
    }

    Promise.all(localRequests.map(async (localRequest) => {
      try {
        const response = await fetch(routeUrl(`api/request-status?id=${encodeURIComponent(localRequest.requestId)}`));
        const result = await response.json().catch(() => ({}));
        if (!response.ok) return localRequest;
        return { ...localRequest, ...result.request };
      } catch {
        return localRequest;
      }
    })).then((liveRequests) => {
      if (active) {
        setRequests(liveRequests);
        setLoading(false);
      }
    });
    return () => { active = false; };
  }, []);

  return (
    <div className="payment-status-page my-request-page">
      <header className="status-header">
        <a href={routeUrl('')} className="assistance-brand"><ShieldIcon /> <span>RecoveryHub.</span></a>
        <a className="my-request-header-link" href={routeUrl('my-request')}>My Request</a>
      </header>
      <main className="status-main">
        <section className="status-card my-request-card">
          <p className="status-eyebrow">Saved in this browser</p>
          <h1>My Request</h1>
          {loading ? <p className="status-note">Loading live request status…</p> : error ? (
            <p className="status-note" role="alert">{error}</p>
          ) : (
            <div className="my-request-list">
              {requests.map((request) => {
                const serviceStatus = request.serviceStatus || request.status || 'Needs review';
                const paymentStatus = request.paymentStatus || 'Not submitted';
                return (
                  <article className="my-request-item" key={request.requestId || request.id}>
                    <div className="my-request-status-grid">
                      <div><span>Service status</span><strong>{serviceStatus}</strong></div>
                      <div><span>Payment status</span><strong>{paymentStatus}</strong></div>
                    </div>
                    <dl className="status-details">
                      <div><dt>Request ID</dt><dd>{request.id || request.requestId || 'Not available'}</dd></div>
                      <div><dt>Platform</dt><dd>{request.platform || 'Not available'}</dd></div>
                      <div><dt>Username</dt><dd>{request.username ? `@${request.username}` : 'Not available'}</dd></div>
                      <div><dt>Issue</dt><dd>{request.issue || 'Not available'}</dd></div>
                      <div><dt>UTR / transaction ID</dt><dd>{request.utr || 'Not submitted'}</dd></div>
                    </dl>
                  </article>
                );
              })}
            </div>
          )}
          <a className="status-home-button" href={routeUrl('')}>Back to Home</a>
        </section>
      </main>
      <footer className="status-footer">RecoveryHub · Request Status</footer>
    </div>
  );
}

export default function App() {
  const [menuOpen, setMenuOpen] = useState(false);
  let path = window.location.pathname.replace(/\.html$/, '').replace(/\/$/, '');
  if (appBase !== '/' && path.startsWith(appBase.replace(/\/$/, ''))) {
    path = path.slice(appBase.replace(/\/$/, '').length) || '/';
  }
  if (path === '/admin') return <AdminDashboard />;
  if (path === '/qr-payment') return <QRPaymentPage />;
  if (path === '/payment-status') return <PaymentStatusPage />;
  if (path === '/my-request') return <MyRequestPage />;
  if (path === '/instagram-recovery') return <AssistancePage platform="Instagram" />;

  const closeMenu = () => setMenuOpen(false);

  return (
    <div className="site-shell" id="home">
      <header className="header">
        <div className="nav-wrap">
          <Logo />
          <button className="menu-button" onClick={() => setMenuOpen(!menuOpen)} aria-label="Toggle navigation">
            {menuOpen ? <CloseIcon /> : <MenuIcon />}
          </button>
          <nav className={menuOpen ? 'nav-links open' : 'nav-links'}>
            <a className="active" href="#home" onClick={closeMenu}>Home</a>
            <a href="#services" onClick={closeMenu}>Services</a>
            <a href="#about" onClick={closeMenu}>About Us</a>
            <a href="#contact" onClick={closeMenu}>Contact</a>
            <a href={routeUrl('my-request')} onClick={closeMenu}>My Request</a>
          </nav>
        </div>
      </header>

      <main>
        <section className="hero">
          <div className="hero-inner">
            <div className="hero-copy">
              <div className="eyebrow">DEPENDENT ACCOUNT ASSISTANCE</div>
              <h1>Get Help With Your<br />Account Recovery</h1>
              <p className="lead">Need guidance with an Instagram account issue? RecoveryHub helps you understand the available account access and official recovery steps.</p>
              <div className="hero-actions">
                <a className="button instagram-button" href={routeUrl('instagram-recovery')}><InstagramIcon />Instagram Recovery</a>
              </div>
              <p className="trust-line">Independent guidance <span>·</span> Transparent process <span>·</span> Official recovery resources</p>
            </div>

            <aside className="assistance-panel">
              <div className="panel-lock"><LockIcon /></div>
              <h2>Account Assistance Center</h2>
              <p>Select Instagram for account assistance.</p>
              <div className="assistance-list">
                <AssistanceCard platform="Instagram" icon={<InstagramIcon />} href={routeUrl('instagram-recovery')} />
             

              </div>
            </aside>
          </div>
        </section>

        <section className="stats" aria-label="Service statistics">
          <div><strong>4,520</strong><span>Account Records</span></div>
          <div><strong>1</strong><span>Platform Covered</span></div>
          <div><strong>24/7</strong><span>Website Access</span></div>
        </section>

        <section className="services-section" id="services">
          <div className="section-heading">
            <h2>Our Services</h2>
            <p>Instagram account access and recovery guidance.</p>
          </div>
          <div className="service-grid">
            <article className="service-card" id="instagram">
              <InstagramIcon />
              <h3>Instagram Account Assistance</h3>
              <p>Guidance for disabled, suspended, inaccessible, or login-related Instagram account issues.</p>
              <a href={routeUrl('instagram-recovery')}>Explore Instagram Assistance <span>→</span></a>
            </article>
         
          </div>
        </section>

        <section className="about-section" id="about">
          <h2>About RecoveryHub</h2>
          <p>RecoveryHub is an independent account assistance website. We provide information and guidance for people experiencing Instagram account access problems. RecoveryHub is not affiliated with or endorsed by Instagram or Meta.</p>
          <div className="feature-row">
            <span>✓ Independent guidance</span>
            <span>✓ Clear service information</span>
            <span>✓ Transparent limitations</span>
            <span>✓ Official recovery resources</span>
          </div>
        </section>

        <section className="contact-section" id="contact">
          <div className="contact-heading">
            <h2>Contact RecoveryHub</h2>
            <p>Need information about our dependent assistance service?</p>
          </div>
          <div className="contact-grid">
            <article><h3>Get in Touch</h3><p>For service-related questions, use the official contact details published by RecoveryHub.</p><div>Contact email or phone details have not been configured on this page.</div></article>
            <article><h3>Before You Request Assistance</h3><p>Never share your password, OTP, two-factor authentication code, recovery code, or payment PIN with anyone.</p></article>
          </div>
        </section>
      </main>

      <footer><span>© 2026 RecoveryHub. All rights reserved.</span><span>Instagram Account Assistance Service</span></footer>
    </div>
  );
}

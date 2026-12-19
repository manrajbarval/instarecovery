import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './styles.css';

function WhatsAppSupport() {
  const [settings, setSettings] = React.useState({
    whatsappNumber: '919982706764',
    whatsappMessage: 'Hi RecoveryHub support, mujhe apni account request/payment ke baare mein help chahiye.',
    telegramUrl: 'https://t.me/PriyaIDHelp'
  });

  React.useEffect(() => {
    fetch('/api/settings')
      .then((response) => response.json())
      .then((result) => {
        if (result.settings) setSettings(result.settings);
      })
      .catch(() => {});
  }, []);

  const path = window.location.pathname.replace(/\/$/, '');
  if (path === '/admin') return null;

  const whatsappNumber = (settings.whatsappNumber || '').replace(/\D/g, '');
  const supportUrl = `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(settings.whatsappMessage)}`;

  return (
    <div className="support-buttons">
      <a
        className="support-button whatsapp-support"
        href={supportUrl}
        target="_blank"
        rel="noreferrer"
        aria-label="Chat with RecoveryHub support on WhatsApp"
        title="WhatsApp Support"
      >
        <svg viewBox="0 0 32 32" aria-hidden="true">
          <path d="M16.04 3.2A12.77 12.77 0 0 0 5.3 22.58L3.5 28.8l6.37-1.67A12.79 12.79 0 1 0 16.04 3.2Zm7.49 18.19c-.31.88-1.84 1.68-2.56 1.79-.66.1-1.52.14-2.45-.15-.57-.18-1.3-.43-2.23-.84-3.92-1.69-6.48-5.65-6.68-5.91-.19-.26-1.59-2.12-1.59-4.04 0-1.92 1.01-2.86 1.37-3.25.36-.39.79-.49 1.06-.49h.76c.25 0 .58-.09.91.69.34.82 1.15 2.81 1.25 3.02.1.2.16.44.03.7-.13.26-.2.42-.39.65-.2.23-.41.52-.59.69-.2.2-.4.41-.17.8.23.39 1.02 1.68 2.19 2.72 1.5 1.34 2.77 1.75 3.16 1.95.39.2.62.16.85-.1.23-.26.98-1.14 1.24-1.53.26-.39.52-.33.88-.2.36.13 2.28 1.08 2.67 1.27.39.2.65.29.75.46.1.16.1.94-.21 1.82Z" />
        </svg>
        <span>WhatsApp Support</span>
      </a>
      <a
        className="support-button telegram-support"
        href={settings.telegramUrl || 'https://t.me/PriyaIDHelp'}
        target="_blank"
        rel="noreferrer"
        aria-label="Chat with RecoveryHub support on Telegram"
        title="Telegram Support"
      >
        <svg viewBox="0 0 32 32" aria-hidden="true"><path d="M28.5 5.2 24.7 27c-.29 1.27-1.05 1.58-2.13.98l-5.88-4.33-2.84 2.73c-.31.31-.58.58-1.19.58l.42-6 10.93-9.87c.48-.42-.1-.65-.74-.24L8.1 18.76l-5.82-1.82c-1.27-.4-1.29-1.27.26-1.88L26.7 7.08c1.06-.39 1.99.24 1.65 2.12Z" /></svg>
        <span>Telegram Support</span>
      </a>
    </div>
  );
}

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <>
      <App />
      <WhatsAppSupport />
    </>
  </React.StrictMode>
);

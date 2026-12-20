import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';

const UiContext = createContext(null);

export function UiProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const [dialog, setDialog] = useState(null);

  const toast = useCallback((message, type = 'success') => {
    const id = Math.random().toString(36).slice(2);
    setToasts((t) => [...t, { id, message, type }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), type === 'error' ? 7000 : 3500);
  }, []);

  const confirm = useCallback((opts) => new Promise((resolve) => {
    setDialog({ title: 'Are you sure?', confirmLabel: 'Confirm', danger: false, ...opts, resolve });
  }), []);

  const close = (value) => { dialog?.resolve(value); setDialog(null); };

  return (
    <UiContext.Provider value={{ toast, confirm }}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast toast--${t.type}`}>
            <span aria-hidden="true">{t.type === 'error' ? '!' : '✓'}</span>
            <p>{t.message}</p>
            <button type="button" aria-label="Dismiss" onClick={() => setToasts((x) => x.filter((y) => y.id !== t.id))}>×</button>
          </div>
        ))}
      </div>
      {dialog && <ConfirmDialog {...dialog} onClose={close} />}
    </UiContext.Provider>
  );
}

function ConfirmDialog({ title, message, confirmLabel, danger, onClose }) {
  const btn = useRef(null);
  useEffect(() => {
    const prev = document.activeElement;
    btn.current?.focus();
    const onKey = (e) => { if (e.key === 'Escape') onClose(false); };
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('keydown', onKey); prev?.focus?.(); };
  }, [onClose]);
  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose(false)}>
      <div className="modal modal--small" role="alertdialog" aria-modal="true" aria-labelledby="confirm-title" aria-describedby="confirm-msg">
        <h2 id="confirm-title">{title}</h2>
        {message && <p id="confirm-msg">{message}</p>}
        <div className="modal__actions">
          <button type="button" className="a-btn a-btn--ghost" onClick={() => onClose(false)}>Cancel</button>
          <button type="button" ref={btn} className={`a-btn ${danger ? 'a-btn--danger' : ''}`} onClick={() => onClose(true)}>{confirmLabel}</button>
        </div>
      </div>
    </div>
  );
}

export const useUi = () => useContext(UiContext);

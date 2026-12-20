import { useState } from 'react';
import { api } from '../lib/api.js';
import { useAsync } from '../lib/hooks.js';
import { useUi } from '../context/UiContext.jsx';
import { UpIcon, DownIcon } from '../components/Icons.jsx';

function FaqForm({ initial, onCancel, onSaved }) {
  const { toast } = useUi();
  const [f, setF] = useState({ question: initial?.question || '', answer: initial?.answer || '', is_visible: initial?.is_visible !== false });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    if (!f.question.trim() || !f.answer.trim()) return setError('Please fill in both the question and the answer.');
    if (f.question.length > 300 || f.answer.length > 2000) return setError('The question or answer is too long.');
    setBusy(true);
    try { await api.saveFaq({ ...f, id: initial?.id }); toast(initial ? 'FAQ updated.' : 'FAQ added.'); onSaved(); } catch (err) { setError(err.message); } finally { setBusy(false); }
  };
  return (
    <form className="a-card a-form" onSubmit={submit} noValidate>
      <div className="a-field">
        <label htmlFor="faq-q">Question *</label>
        <input id="faq-q" value={f.question} onChange={(e) => setF({ ...f, question: e.target.value })} maxLength={300} autoFocus />
      </div>
      <div className="a-field">
        <label htmlFor="faq-a">Answer *</label>
        <textarea id="faq-a" rows={4} value={f.answer} onChange={(e) => setF({ ...f, answer: e.target.value })} maxLength={2000} />
      </div>
      <label className="a-check"><input type="checkbox" checked={f.is_visible} onChange={(e) => setF({ ...f, is_visible: e.target.checked })} /> Show on website</label>
      {error && <p className="a-error" role="alert">{error}</p>}
      <div className="a-actions">
        <button type="button" className="a-btn a-btn--ghost" onClick={onCancel}>Cancel</button>
        <button className="a-btn" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>
      </div>
    </form>
  );
}

export default function Faqs() {
  const { toast, confirm } = useUi();
  const { data, loading, reload } = useAsync(() => api.listFaqs({ includeHidden: true }), []);
  const [editing, setEditing] = useState(null);

  const move = async (i, d) => {
    const list = [...data];
    const j = i + d;
    if (j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j], list[i]];
    try { await api.reorder('faqs', list.map((x) => x.id)); reload(); } catch (e) { toast(e.message, 'error'); }
  };
  const remove = async (f) => {
    const ok = await confirm({ title: 'Delete this question?', message: `“${f.question}” will be removed from the website.`, confirmLabel: 'Delete', danger: true });
    if (!ok) return;
    try { await api.deleteFaq(f.id); toast('FAQ deleted.'); reload(); } catch (e) { toast(e.message, 'error'); }
  };

  return (
    <>
      <div className="a-pagehead">
        <div><h1 className="a-title">FAQs</h1><p className="a-hint">Shown on the Contact & FAQ page.</p></div>
        {editing === null && <button type="button" className="a-btn" onClick={() => setEditing('new')}>+ Add question</button>}
      </div>
      {editing === 'new' && <FaqForm onCancel={() => setEditing(null)} onSaved={() => { setEditing(null); reload(); }} />}
      {loading ? <p className="a-hint">Loading…</p> : (
        <ul className="a-cats">
          {data.map((f, i) => (
            <li key={f.id}>
              {editing?.id === f.id ? <FaqForm initial={f} onCancel={() => setEditing(null)} onSaved={() => { setEditing(null); reload(); }} /> : (
                <div className={`a-cat ${f.is_visible ? '' : 'is-hidden'}`}>
                  <div className="a-order">
                    <button type="button" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Move up"><UpIcon width={16} height={16} /></button>
                    <button type="button" onClick={() => move(i, 1)} disabled={i === data.length - 1} aria-label="Move down"><DownIcon width={16} height={16} /></button>
                  </div>
                  <div className="a-cat__main">
                    <strong>{f.question}</strong>
                    <small>{f.answer.slice(0, 120)}{f.answer.length > 120 ? '…' : ''}{f.is_visible ? '' : ' · Hidden'}</small>
                  </div>
                  <div className="a-cat__actions">
                    <button type="button" className="a-btn a-btn--small a-btn--ghost" onClick={() => setEditing(f)}>Edit</button>
                    <button type="button" className="a-btn a-btn--small a-btn--danger-ghost" onClick={() => remove(f)}>Delete</button>
                  </div>
                </div>
              )}
            </li>
          ))}
          {!data.length && <li className="a-hint">No questions yet.</li>}
        </ul>
      )}
    </>
  );
}

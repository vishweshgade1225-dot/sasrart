import { useEffect, useRef, useState } from 'react';
import { api, imageUrl } from '../lib/api.js';
import { ACCEPT_ATTR, compressImage, validateImageFile } from '../lib/image.js';
import { useUi } from '../context/UiContext.jsx';
import { ArrowLeftIcon, ArrowIcon, CloseIcon, PlusIcon } from '../components/Icons.jsx';

let keySeq = 0;
export const toItems = (paths = []) => paths.filter(Boolean).map((p) => ({ key: `k${keySeq++}`, path: typeof p === 'string' ? p : p.path, alt: p.alt }));

/** Compresses and uploads any new files; returns [{ path, alt }] in order. */
export async function uploadPending(items, folder, onProgress) {
  const out = [];
  let done = 0;
  const pending = items.filter((i) => i.file).length;
  for (const item of items) {
    if (item.file) {
      onProgress?.(`Optimising & uploading image ${done + 1} of ${pending}…`);
      const blob = await compressImage(item.file);
      const path = await api.uploadImage(blob, folder);
      done++;
      out.push({ path, alt: item.alt });
    } else out.push({ path: item.path, alt: item.alt });
  }
  return out;
}

/**
 * Select, preview, reorder and remove images. Nothing is uploaded until the form is saved.
 * items: [{ key, path?, file?, preview? }]
 */
export default function ImageManager({ items, onChange, max = 10, label = 'Images', help, id = 'images' }) {
  const input = useRef(null);
  const { toast } = useUi();
  const [dragKey, setDragKey] = useState(null);
  const [over, setOver] = useState(false);

  useEffect(() => () => items.forEach((i) => i.preview && URL.revokeObjectURL(i.preview)), []); // eslint-disable-line

  const add = (fileList) => {
    const files = [...fileList];
    const room = max - items.length;
    if (room <= 0) { toast(`You can add up to ${max} image${max > 1 ? 's' : ''}.`, 'error'); return; }
    const accepted = [];
    for (const f of files.slice(0, room)) {
      const err = validateImageFile(f);
      if (err) toast(err, 'error');
      else accepted.push({ key: `k${keySeq++}`, file: f, preview: URL.createObjectURL(f) });
    }
    if (files.length > room) toast(`Only ${room} more image${room > 1 ? 's' : ''} can be added.`, 'error');
    if (max === 1 && accepted.length) onChange(accepted.slice(0, 1));
    else onChange([...items, ...accepted]);
  };

  const move = (from, to) => {
    if (to < 0 || to >= items.length) return;
    const next = [...items];
    const [x] = next.splice(from, 1);
    next.splice(to, 0, x);
    onChange(next);
  };
  const remove = (key) => {
    const it = items.find((i) => i.key === key);
    if (it?.preview) URL.revokeObjectURL(it.preview);
    onChange(items.filter((i) => i.key !== key));
  };

  return (
    <div className="imgmgr">
      <div className="imgmgr__head">
        <span className="a-label" id={`${id}-label`}>{label}</span>
        <span className="a-hint">{items.length}/{max}</span>
      </div>
      {help && <p className="a-hint">{help}</p>}
      <ul className="imgmgr__list" aria-labelledby={`${id}-label`}>
        {items.map((it, i) => (
          <li
            key={it.key}
            className={`imgmgr__item ${dragKey === it.key ? 'is-dragging' : ''}`}
            draggable={items.length > 1}
            onDragStart={() => setDragKey(it.key)}
            onDragEnd={() => setDragKey(null)}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              if (dragKey) move(items.findIndex((x) => x.key === dragKey), i);
              setDragKey(null);
            }}
          >
            <img src={it.preview || imageUrl(it.path)} alt={`Image ${i + 1}`} />
            {i === 0 && max > 1 && <span className="imgmgr__cover">Main</span>}
            {it.file && <span className="imgmgr__new">New</span>}
            <div className="imgmgr__tools">
              {max > 1 && (
                <>
                  <button type="button" onClick={() => move(i, i - 1)} disabled={i === 0} aria-label={`Move image ${i + 1} earlier`}><ArrowLeftIcon width={16} height={16} /></button>
                  <button type="button" onClick={() => move(i, i + 1)} disabled={i === items.length - 1} aria-label={`Move image ${i + 1} later`}><ArrowIcon width={16} height={16} /></button>
                </>
              )}
              <button type="button" onClick={() => remove(it.key)} aria-label={`Remove image ${i + 1}`} className="danger"><CloseIcon width={16} height={16} /></button>
            </div>
          </li>
        ))}
        {items.length < max && (
          <li>
            <button
              type="button"
              className={`imgmgr__add ${over ? 'is-over' : ''}`}
              onClick={() => input.current?.click()}
              onDragOver={(e) => { e.preventDefault(); setOver(true); }}
              onDragLeave={() => setOver(false)}
              onDrop={(e) => { e.preventDefault(); setOver(false); if (e.dataTransfer.files?.length) add(e.dataTransfer.files); }}
            >
              <PlusIcon width={28} height={28} />
              <span>{max === 1 && items.length ? 'Replace' : 'Add photo'}</span>
              <small>JPG, PNG, WebP · up to 15 MB</small>
            </button>
          </li>
        )}
        {max === 1 && items.length === 1 && (
          <li>
            <button type="button" className="imgmgr__add" onClick={() => input.current?.click()}>
              <PlusIcon width={28} height={28} /><span>Replace</span>
            </button>
          </li>
        )}
      </ul>
      <input
        ref={input} id={id} type="file" accept={ACCEPT_ATTR} multiple={max > 1} hidden
        onChange={(e) => { add(e.target.files); e.target.value = ''; }}
      />
      {max > 1 && items.length > 1 && <p className="a-hint">The first image is the main photo. Use the arrows (or drag) to change the order.</p>}
    </div>
  );
}

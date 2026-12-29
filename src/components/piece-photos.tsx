import { useRef, useState, type PointerEvent } from 'react';
import type { Crop, PiecePhoto, View } from '@/lib/pieces';

type ImagesProps = {
  photos: PiecePhoto[];
  views: View[];
  creating?: boolean;
  onChange?: (next: View[]) => void;
};

function Photo({ photo, crop, onCrop }: {
  photo: PiecePhoto; crop: Crop | null; onCrop: ((next: Crop | null) => void) | undefined;
}) {
  const [ratio, setRatio] = useState(0);
  const [failed, setFailed] = useState(false);
  const [original, setOriginal] = useState(false);
  const [drawing, setDrawing] = useState(false);
  const start = useRef<{ x: number; y: number; id: number } | null>(null);
  const shown = crop && !onCrop && !original && ratio ? crop : null;
  const aspect = shown ? ratio * shown.width / shown.height : ratio;
  const percent = (v: number) => Math.max(0, Math.min(100, Math.round(v * 100)));
  function point(event: PointerEvent<HTMLDivElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    return { x: percent((event.clientX - box.left) / box.width), y: percent((event.clientY - box.top) / box.height) };
  }
  function draw(event: PointerEvent<HTMLDivElement>) {
    const a = start.current;
    if (!a || a.id !== event.pointerId || !onCrop) return;
    const b = point(event);
    if (a.x === b.x || a.y === b.y) return;
    onCrop({ x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), width: Math.abs(a.x - b.x), height: Math.abs(a.y - b.y) });
  }
  if (!photo.preview || failed) return <p className="piece-placeholder">
    {photo.retained ? 'Preview unavailable. Reopen the study to refresh it.' : 'Link only · no retained image to crop.'}
  </p>;
  return <>
    <div className="piece-photo-stage">
      <div className="piece-photo-frame" data-draw={drawing}
        style={aspect ? { aspectRatio: String(aspect), width: 'min(100%, ' + (aspect * 40) + 'dvh)' } : undefined}
        onPointerDown={event => {
          if (!drawing || !onCrop || !event.isPrimary || event.button !== 0 || !ratio) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          start.current = { ...point(event), id: event.pointerId };
        }}
        onPointerMove={draw}
        onPointerUp={event => {
          if (event.pointerId !== start.current?.id) return;
          draw(event); start.current = null; setDrawing(false);
        }}
        onLostPointerCapture={() => { start.current = null; }}>
        <img src={photo.preview} alt={photo.title} draggable={false}
          onLoad={event => setRatio(event.currentTarget.naturalWidth / event.currentTarget.naturalHeight)}
          onError={() => setFailed(true)}
          style={shown ? { position: 'absolute', width: (10000 / shown.width) + '%',
            left: (-100 * shown.x / shown.width) + '%', top: (-100 * shown.y / shown.height) + '%' } : undefined} />
        {onCrop && crop && <span className="piece-photo-mark" style={{
          left: crop.x + '%', top: crop.y + '%', width: crop.width + '%', height: crop.height + '%',
        }} />}
      </div>
    </div>
    {onCrop ? <>
      <div className="harvester-actions">
        <button className="secondary-button" type="button" aria-pressed={drawing}
          onClick={() => setDrawing(!drawing)}>{drawing ? 'Drag on the photo · cancel' : 'Draw crop'}</button>
        {crop
          ? <button type="button" className="secondary-button" onClick={() => { onCrop(null); setDrawing(false); }}>Clear crop</button>
          : <button type="button" className="secondary-button" onClick={() => onCrop({ x: 25, y: 25, width: 50, height: 50 })}>Set by percentage</button>}
      </div>
      {crop && <div className="piece-sliders">
        {(['x', 'y', 'width', 'height'] as const).map((field, i) => {
          const max = { x: 100 - crop.width, y: 100 - crop.height, width: 100 - crop.x, height: 100 - crop.y };
          return <label key={field}>{['Left', 'Top', 'Width', 'Height'][i]} · {crop[field]}%
            <input type="range" min={i < 2 ? 0 : 1} max={max[field]} value={crop[field]}
              onChange={event => onCrop({ ...crop, [field]: Number(event.target.value) })} />
          </label>;
        })}
      </div>}
    </> : crop && <button type="button" className="secondary-button" onClick={() => setOriginal(!original)}>
      {original ? 'Show crop' : 'Show full photo'}
    </button>}
  </>;
}

export function PiecePhotos({ photos, views, onChange, creating }: ImagesProps) {
  const [selected, setSelected] = useState(views[0]?.referenceId);
  const ids = views.map(v => v.referenceId);
  const available = onChange ? [...new Set([...ids, ...photos.map(p => p.id)])] : ids;
  const id = selected && available.includes(selected) ? selected : available[0];
  const photo = photos.find(p => p.id === id);
  const view = views.find(v => v.referenceId === id);
  const primary = id === ids[0];
  if (!id) return null;
  return <section className="piece-images" aria-label="Piece photographs">
    <div className="piece-image-strip">
      {available.map((key, i) => {
        const item = photos.find(p => p.id === key);
        return <button type="button" key={key} aria-pressed={key === id} onClick={() => setSelected(key)}
          aria-label={'Photograph ' + (i + 1) + (key === ids[0] ? ', primary' : ids.includes(key) ? ', linked' : ', available')}>
          {item?.preview ? <img src={item.preview} loading="lazy" alt="" /> : <span>{i + 1}</span>}
          <small>{key === ids[0] ? 'Primary' : ids.includes(key) ? 'Linked' : 'View ' + (i + 1)}</small>
        </button>;
      })}
    </div>
    {onChange && !primary && <div className="harvester-actions">
      <button type="button" className="secondary-button" disabled={!view && (!photo || views.length >= 40)}
        onClick={() => onChange(view ? views.filter(v => v.referenceId !== id) : [...views, { referenceId: id, crop: null }])}>
        {view ? 'Unlink this view' : 'Link this view'}
      </button>
      {creating && photo && <button type="button" className="secondary-button"
        onClick={() => onChange([view ?? { referenceId: id, crop: null }, ...views.slice(1).filter(v => v.referenceId !== id)])}>
        Replace primary
      </button>}
    </div>}
    {photo ? <>
      <Photo key={id + (photo.preview ?? '')} photo={photo} crop={view?.crop ?? null}
        onCrop={onChange && view ? crop => onChange(views.map(v => v.referenceId === id ? { ...v, crop } : v)) : undefined} />
      <p><strong>{photo.title}</strong><br />{photo.attribution || 'Credit not documented'} · {photo.rights}
        {photo.license && <> · {photo.license}</>}</p>
      <div className="harvester-actions">
        {photo.source && <a href={photo.source} className="harvester-link" target="_blank" rel="noopener noreferrer">Source photograph</a>}
        {photo.licenseUrl && <a href={photo.licenseUrl} className="harvester-link" target="_blank" rel="noopener noreferrer">License</a>}
      </div>
    </> : <p role="alert">This linked photograph is unavailable. You can unlink it while editing.</p>}
  </section>;
}

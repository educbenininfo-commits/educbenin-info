'use client';

import { useEffect, useId, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Camera,
  Check,
  Eye,
  FileText,
  FileUp,
  Images,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { checkPdf, formatBytes, MAX_UPLOAD_BYTES, MAX_UPLOAD_MB } from '@/lib/upload-limits';
import { moveItem, photosToPdf, preparePhoto } from '@/lib/photos-to-pdf';
import { UploadHint } from './UploadHint';

const NO_PHOTOS: Blob[] = [];

function openFile(file: File) {
  const url = URL.createObjectURL(file);
  window.open(url, '_blank', 'noopener');
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

function PhotoRow({
  photo,
  index,
  count,
  onMove,
  onRemove,
}: {
  photo: Blob;
  index: number;
  count: number;
  onMove: (by: number) => void;
  onRemove: () => void;
}) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    const u = URL.createObjectURL(photo);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [photo]);
  const n = index + 1;
  return (
    <li className="photo-row">
      {url && <img src={url} alt={`Photo de la page ${n}`} />}
      <span className="grow">Page {n}</span>
      <button
        type="button"
        className="btn-icon"
        aria-label={`Monter la page ${n}`}
        disabled={index === 0}
        onClick={() => onMove(-1)}
      >
        <ArrowUp />
      </button>
      <button
        type="button"
        className="btn-icon"
        aria-label={`Descendre la page ${n}`}
        disabled={index === count - 1}
        onClick={() => onMove(1)}
      >
        <ArrowDown />
      </button>
      <button
        type="button"
        className="btn-icon"
        aria-label={`Retirer la page ${n}`}
        onClick={onRemove}
      >
        <Trash2 />
      </button>
    </li>
  );
}

/** One PDF: chosen from the phone, or made on the spot from photos. */
export function PdfField({
  file,
  onFile,
  photos = NO_PHOTOS,
  onPhotos,
  error,
  emptyLabel = 'Aucun PDF ajouté pour le moment',
  photoMaxBytes = MAX_UPLOAD_BYTES,
}: {
  file: File | null;
  onFile: (file: File | null) => void;
  photos?: Blob[];
  /** Leave out to offer the PDF only. */
  onPhotos?: (photos: Blob[]) => void;
  error?: string | null;
  emptyLabel?: string;
  /** Smaller when several files leave in the same sending. */
  photoMaxBytes?: number;
}) {
  const [localError, setLocalError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [photoMode, setPhotoMode] = useState(false);
  const pdfInput = useRef<HTMLInputElement>(null);
  const cameraInput = useRef<HTMLInputElement>(null);
  const galleryInput = useRef<HTMLInputElement>(null);
  const errorId = useId();
  const shownError = localError ?? error;
  const showPhotos = photoMode || photos.length > 0;

  async function choosePdf(chosen: File | undefined) {
    if (!chosen) return;
    const problem = await checkPdf(chosen);
    setLocalError(problem);
    if (!problem) onFile(chosen);
  }

  async function addPhotos(list: FileList | null) {
    if (!list?.length || !onPhotos) return;
    setLocalError(null);
    const next = [...photos];
    let refused = 0;
    // One at a time: several big photos at once can crash a small phone.
    for (const [i, photo] of [...list].entries()) {
      setBusy(`Préparation de la photo ${i + 1} sur ${list.length}…`);
      try {
        next.push(await preparePhoto(photo));
      } catch {
        refused++;
      }
    }
    setBusy(null);
    onPhotos(next);
    if (refused)
      setLocalError(
        `${refused} photo${refused > 1 ? 's' : ''} illisible${refused > 1 ? 's' : ''} sur cet appareil. Reprenez-la avec le bouton « Prendre une photo ».`,
      );
  }

  async function makePdf() {
    setLocalError(null);
    setBusy('Création de votre PDF…');
    try {
      const pdf = await photosToPdf(photos, photoMaxBytes);
      if (pdf) {
        onFile(pdf);
        setPhotoMode(false);
      } else
        setLocalError(
          `Vos ${photos.length} photos dépassent ${Math.floor((photoMaxBytes / 1024 / 1024) * 10) / 10} Mo, même allégées. Retirez les pages en trop, ou envoyez un PDF compressé.`,
        );
    } catch {
      setLocalError('Le PDF n’a pas pu être créé sur cet appareil. Choisissez plutôt un PDF.');
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="pdf-field" aria-describedby={shownError ? errorId : undefined}>
      <div
        className={`pdf-file${file ? '' : ' empty'}${shownError ? ' err' : ''}`}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          void choosePdf(e.dataTransfer.files[0]);
        }}
      >
        <span className="pdf-thumb" aria-hidden="true">
          <FileText size={22} />
        </span>
        <div className="grow">
          <div className="pdf-name">{file ? file.name : emptyLabel}</div>
          <div className="hint">
            {file ? formatBytes(file.size) : `Un seul PDF, ${MAX_UPLOAD_MB} Mo au maximum`}
          </div>
          {file && (
            <span className="pill ok">
              <Check size={13} aria-hidden="true" />
              Prêt
            </span>
          )}
        </div>
      </div>

      {shownError && (
        <p className="err-msg" id={errorId} role="alert">
          {shownError}
        </p>
      )}

      <div className="pdf-actions">
        {file && (
          <button type="button" className="btn btn-outline" onClick={() => openFile(file)}>
            <Eye size={17} /> Voir
          </button>
        )}
        <button type="button" className="btn btn-outline" onClick={() => pdfInput.current?.click()}>
          {file ? <RefreshCw size={17} /> : <FileUp size={17} />}
          {file ? 'Remplacer' : 'Choisir mon PDF'}
        </button>
        {onPhotos && !showPhotos && (
          <button type="button" className="btn btn-outline wide" onClick={() => setPhotoMode(true)}>
            <Camera size={17} /> Photographier mes pièces
          </button>
        )}
      </div>

      {onPhotos && showPhotos && (
        <div className="photo-box">
          <strong>Mes photos</strong>
          <p className="hint">
            Une photo par page, à la lumière du jour, page entière. Elles seront réunies en un seul
            PDF{file ? ', qui remplacera celui déjà ajouté' : ''}.
          </p>
          {photos.length > 0 && (
            <ul>
              {photos.map((p, i) => (
                <PhotoRow
                  key={i}
                  photo={p}
                  index={i}
                  count={photos.length}
                  onMove={(by) => onPhotos(moveItem(photos, i, by))}
                  onRemove={() => onPhotos(photos.filter((_, j) => j !== i))}
                />
              ))}
            </ul>
          )}
          <div className="pdf-actions">
            <button
              type="button"
              className="btn btn-outline"
              disabled={busy !== null}
              onClick={() => cameraInput.current?.click()}
            >
              <Camera size={17} /> Prendre une photo
            </button>
            <button
              type="button"
              className="btn btn-outline"
              disabled={busy !== null}
              onClick={() => galleryInput.current?.click()}
            >
              <Images size={17} /> Choisir des photos
            </button>
            {photos.length > 0 && (
              <button
                type="button"
                className="btn btn-soft wide"
                disabled={busy !== null}
                onClick={() => void makePdf()}
              >
                <FileText size={17} /> Créer mon PDF ({photos.length} page
                {photos.length > 1 ? 's' : ''})
              </button>
            )}
          </div>
        </div>
      )}
      <p className="hint" role="status">
        {busy}
      </p>
      <UploadHint />

      <input
        ref={pdfInput}
        type="file"
        accept="application/pdf"
        aria-label="Choisir un PDF"
        hidden
        onChange={(e) => {
          void choosePdf(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
      {onPhotos && (
        <>
          <input
            ref={cameraInput}
            type="file"
            accept="image/*"
            capture="environment"
            aria-label="Prendre une photo"
            hidden
            onChange={(e) => {
              const input = e.target;
              void addPhotos(input.files).finally(() => (input.value = ''));
            }}
          />
          <input
            ref={galleryInput}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            aria-label="Choisir des photos"
            multiple
            hidden
            onChange={(e) => {
              const input = e.target;
              void addPhotos(input.files).finally(() => (input.value = ''));
            }}
          />
        </>
      )}
    </div>
  );
}

import axios from 'axios';
import { ImagePlus } from 'lucide-react';
import { useRef, useState, type DragEvent } from 'react';
import { useParams } from 'react-router-dom';
import { uploadAsset } from '../api/assets';
import { apiError } from '../api/errors';
import { preloadImage } from './imageCache';
import { ACCEPTED_TYPES, prepareImage } from './imageFiles';
import { useEditorUi } from './useEditorUi';
import { useElements } from './useElements';

const MAX_FILES = 10;

export function UploadPanel() {
  const { id: designId } = useParams<{ id: string }>();
  const inputRef = useRef<HTMLInputElement>(null);
  const addImage = useElements((s) => s.addImage);
  const select = useEditorUi((s) => s.select);
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState('');

  async function handleFiles(files: File[]) {
    if (files.length === 0 || !designId) return;
    setBusy(true);
    setError('');
    const problems: string[] = [];
    let lastId: string | null = null;

    for (const file of files.slice(0, MAX_FILES)) {
      try {
        const image = await prepareImage(file); // check and shrink in the browser
        const url = await uploadAsset(designId, image.blob, image.fileName); // save on the server
        await preloadImage(url); // ready before it appears
        lastId = addImage(url, image.width, image.height);
      } catch (err) {
        const message = axios.isAxiosError(err)
          ? apiError(err)
          : err instanceof Error
            ? err.message
            : 'Could not add this image.';
        problems.push(`${file.name}: ${message}`);
      }
    }
    if (files.length > MAX_FILES) problems.push(`Only the first ${MAX_FILES} images were added.`);

    if (lastId) select(lastId);
    setError(problems.join('\n'));
    setBusy(false);
  }

  function onDrop(e: DragEvent) {
    e.preventDefault();
    setDragging(false);
    void handleFiles(Array.from(e.dataTransfer.files));
  }

  return (
    <div className="mt-4">
      <input
        ref={inputRef}
        type="file"
        accept={ACCEPTED_TYPES.join(',')}
        multiple
        className="hidden"
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          e.target.value = ''; // so choosing the same file again still works
          void handleFiles(files);
        }}
      />

      <button
        type="button"
        disabled={busy}
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={`flex w-full flex-col items-center gap-2 rounded-xl border border-dashed px-3 py-8 text-center text-sm transition-colors disabled:opacity-60 ${
          dragging ? 'border-accent bg-bg' : 'border-line hover:border-accent'
        }`}
      >
        <ImagePlus size={28} />
        <span className="font-medium">{busy ? 'Uploading...' : 'Upload images'}</span>
        <span className="text-xs text-muted">Click to choose, or drop files here</span>
      </button>

      <p className="mt-2 text-xs text-muted">PNG, JPG or WebP, up to 10 MB each.</p>

      {error && (
        <p role="alert" className="mt-3 whitespace-pre-line text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
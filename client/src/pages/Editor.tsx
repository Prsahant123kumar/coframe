import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { getDesign, type Design } from '../api/documents';
import { apiError } from '../api/errors';

// Placeholder: the canvas arrives in Milestone 2.
export default function Editor() {
  const { id } = useParams<{ id: string }>();
  const [design, setDesign] = useState<Design | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!id) return;
    getDesign(id).then(setDesign).catch((e) => setError(apiError(e)));
  }, [id]);

  return (
    <div className="grid min-h-screen place-items-center px-6">
      <div className="max-w-md text-center">
        {error ? (
          <p role="alert" className="text-danger">{error}</p>
        ) : design ? (
          <>
            <h1 className="font-display text-3xl font-bold">{design.title}</h1>
            <p className="mt-2 text-muted">You have {design.role} access. The canvas editor arrives in Milestone 2.</p>
          </>
        ) : (
          <p className="text-muted">Opening design...</p>
        )}
        <Link to="/" className="mt-6 inline-block font-semibold text-accent underline-offset-4 hover:underline">
          Back to your designs
        </Link>
      </div>
    </div>
  );
}
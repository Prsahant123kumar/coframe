import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { getDesign, renameDesign, type Design } from '../api/documents';
import { apiError } from '../api/errors';
import { CanvasStage } from '../editor/CanvasStage';
import { LeftSidebar } from '../editor/LeftSidebar';
import { RightPanel } from '../editor/RightPanel';
import { TopToolbar } from '../editor/TopToolbar';
import { useEditorUi } from '../editor/useEditorUi';
import { useElements } from '../editor/useElements';

export default function Editor() {
  const { id } = useParams<{ id: string }>();
  const [design, setDesign] = useState<Design | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!id) return;
    getDesign(id)
      .then((d) => {
        useEditorUi.getState().setCanEdit(d.role !== 'viewer');
        setDesign(d);
      })
      .catch((e) => setError(apiError(e)));
  }, [id]);

  useEffect(() => {
    useElements.getState().reset();
    useEditorUi.getState().select(null);
    useEditorUi.getState().resetView();
    useEditorUi.getState().setCanEdit(false); // unknown role until the design loads
  }, [id]);

  if (error || !design) {
    return (
      <div className="grid min-h-screen place-items-center px-6 text-center">
        <div>
          {error ? (
            <p role="alert" className="text-danger">{error}</p>
          ) : (
            <p className="text-muted">Opening design...</p>
          )}
          {error && (
            <Link to="/" className="mt-6 inline-block font-semibold text-accent underline-offset-4 hover:underline">
              Back to your designs
            </Link>
          )}
        </div>
      </div>
    );
  }

  // Saves the new name on the server, then replaces our copy of the design.
  // If the server refuses, the error goes back to the title box.
  const onRename = async (title: string) => {
    const updated = await renameDesign(design.id, title);
    setDesign(updated);
  };

  return (
    <div className="flex h-screen flex-col">
      <TopToolbar design={design} onRename={onRename} />
      <div className="flex min-h-0 flex-1">
        <LeftSidebar />
        <CanvasStage />
        <RightPanel />
      </div>
    </div>
  );
}
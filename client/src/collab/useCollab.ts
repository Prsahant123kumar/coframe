import { useEffect } from 'react';
import { getDesignDoc, useElements } from '../editor/useElements';
import { useEditorUi } from '../editor/useEditorUi';
import { useAuth } from '../store/auth';
import { connectDesign } from './connection';
import { tokenExpiresWithin } from './token';
import { readPeople, samePeople } from './presence';
// In development the Vite dev server forwards /collab to the backend, so we
// connect to our own address. In production set VITE_WS_URL to the API's
// address, for example wss://your-api.onrender.com/collab
const protocol = window.location.protocol === 'https:' ? 'wss' : 'ws';
const WS_URL = import.meta.env.VITE_WS_URL || `${protocol}://${window.location.host}/collab`;

// Opens the shared document for a design and keeps it connected while the
// editor is on screen.
export function useCollab(designId: string | undefined) {
  useEffect(() => {
    if (!designId) return;

    // A fresh, empty document for this design. The server then sends the real contents.
    useElements.getState().reset();
    useEditorUi.getState().setCollab('connecting');

    const connection = connectDesign({
      serverUrl: WS_URL,
      designId,
      doc: getDesignDoc().doc,
      getToken: () => useAuth.getState().accessToken,
      // Login tokens last 15 minutes. Before reconnecting, get a new one if it is about to run out.
      refreshTokenIfNeeded: () => {
        if (tokenExpiresWithin(useAuth.getState().accessToken, 60_000)) return useAuth.getState().refresh();
      },
      onStatus: (status, message) => {
        useEditorUi.getState().setCollab(status, message);
        // When the server ends the session, the canvas becomes read-only.
        if (status === 'ended') useEditorUi.getState().setCanEdit(false);
      },
    });
    const { awareness } = connection.provider;
// The server writes our name and colour. The state only needs a clock above 0,
// so set any field before the socket opens.
awareness.setLocalStateField('cursor', null);

const updatePeople = () => {
  const next = readPeople(awareness.getStates(), awareness.clientID);
  if (!samePeople(useEditorUi.getState().people, next)) {
    useEditorUi.getState().setPeople(next);
  }
};
awareness.on('change', updatePeople);
updatePeople();

  awareness.off('change', updatePeople);

    return () => connection.destroy();
  }, [designId]);
}
import { initialOf } from '../collab/presence';
import { useEditorUi } from './useEditorUi';

const MAX_SHOWN = 4;

export function PresenceAvatars() {
  const people = useEditorUi((s) => s.people);
  if (people.length === 0) return null;
  const shown = people.slice(0, MAX_SHOWN);
  const hidden = people.slice(MAX_SHOWN);

  return (
    <ul
      className="flex items-center -space-x-2"
      aria-label={people.length === 1 ? '1 other person is here' : `${people.length} other people are here`}
    >
      {shown.map((person) => (
        <li
          key={person.clientId}
          title={person.name}
          className="grid size-8 place-items-center rounded-full text-sm font-semibold text-white ring-2 ring-surface"
          style={{ background: person.color }}
        >
          <span aria-hidden="true">{initialOf(person.name)}</span>
          <span className="sr-only">{person.name}</span>
        </li>
      ))}
      {hidden.length > 0 && (
        <li
          title={hidden.map((p) => p.name).join(', ')}
          className="grid size-8 place-items-center rounded-full bg-bg text-xs font-semibold text-muted ring-2 ring-surface"
        >
          +{hidden.length}
        </li>
      )}
    </ul>
  );
}
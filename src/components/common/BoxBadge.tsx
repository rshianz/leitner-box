import type { BoxNumber } from '../../domain/models';

export function BoxBadge({ box }: { box: BoxNumber }) {
  return (
    <span className={`box-badge box-${box}`}>
      <span className="visually-hidden">Leitner box </span>
      Box {box}
    </span>
  );
}

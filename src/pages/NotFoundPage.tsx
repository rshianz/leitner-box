import { Link } from 'react-router-dom';
import { EmptyState } from '../components/common/EmptyState';

export function NotFoundPage() {
  return (
    <div className="page">
      <EmptyState
        title="Page not found"
        description="The page you tried to open does not exist. Your decks and study progress are unaffected."
        action={
          <Link className="button button-primary" to="/">
            Back to dashboard
          </Link>
        }
      />
    </div>
  );
}

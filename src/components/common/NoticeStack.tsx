import { useEffect } from 'react';
import type { Notice } from '../../state/store';
import { useApp } from '../../state/store';

function NoticeItem({ notice }: { notice: Notice }) {
  const { dispatch } = useApp();

  useEffect(() => {
    if (notice.tone === 'error' || notice.tone === 'warning') {
      return;
    }
    const timeout = window.setTimeout(() => {
      dispatch({ type: 'dismiss-notice', noticeId: notice.id });
    }, 5000);
    return () => window.clearTimeout(timeout);
  }, [notice, dispatch]);

  const role = notice.tone === 'error' || notice.tone === 'warning' ? 'alert' : 'status';

  return (
    <div className={`notice notice-${notice.tone}`} role={role}>
      <span className="notice-text">{notice.message}</span>
      <button
        type="button"
        className="notice-close"
        onClick={() => dispatch({ type: 'dismiss-notice', noticeId: notice.id })}
        aria-label="Dismiss message"
      >
        ✕
      </button>
    </div>
  );
}

export function NoticeStack() {
  const { state } = useApp();
  if (state.notices.length === 0) {
    return null;
  }
  return (
    <div className="notice-stack" aria-live="polite">
      {state.notices.map((notice) => (
        <NoticeItem key={notice.id} notice={notice} />
      ))}
    </div>
  );
}

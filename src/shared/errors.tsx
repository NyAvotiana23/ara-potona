import { useIonToast } from '@ionic/react';
import { Component, type ReactNode } from 'react';
import { t } from '@/shared/i18n';

export type ErrorCode =
  | 'db_init'
  | 'db_query'
  | 'validation'
  | 'not_found'
  | 'permission_denied'
  | 'storage'
  | 'unsupported'
  | 'unknown';

export class AppError extends Error {
  constructor(
    readonly code: ErrorCode,
    message: string,
    options?: { cause?: unknown },
  ) {
    super(message, options);
    this.name = 'AppError';
  }
}

/**
 * Single place errors are reported. Logs only the code and error class/message, never user
 * content (memories, descriptions): callers must keep personal data out of `message`.
 */
export function reportError(error: unknown): AppError {
  const appError =
    error instanceof AppError
      ? error
      : new AppError('unknown', error instanceof Error ? error.name : 'Unknown error', {
          cause: error,
        });
  if (import.meta.env.DEV) console.error(`[${appError.code}]`, appError.message, appError.cause);
  else console.error(`[${appError.code}]`, appError.message);
  return appError;
}

/** For a failed write: reports it and tells the user nothing was saved. */
export function useSaveFailed() {
  const [toast] = useIonToast();
  return (error: unknown) => {
    reportError(error);
    void toast({ message: t('error.save'), duration: 4000, color: 'danger' });
  };
}

export function installGlobalErrorHandlers(): void {
  window.addEventListener('unhandledrejection', (e) => reportError(e.reason));
  window.addEventListener('error', (e) => reportError(e.error));
}

export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    reportError(error);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="ap-empty" role="alert">
        <h2>{t('error.title')}</h2>
        <p>{t('error.body')}</p>
        <button type="button" className="ap-btn ap-btn--tonal" onClick={() => location.reload()}>
          {t('error.retry')}
        </button>
      </div>
    );
  }
}

// Sends the feedback that waits for a connection (state/feedback): when the app starts, when it is
// opened again, and each minute while it is open, since the system does not say when a connection
// is back.

import { useEffect } from 'react';
import { AppState } from 'react-native';

import { sendWaiting } from '@/state/feedback';

export function FeedbackSync() {
  useEffect(() => {
    void sendWaiting();
    const timer = setInterval(() => void sendWaiting(), 60_000);
    const opened = AppState.addEventListener('change', (state) => {
      if (state === 'active') void sendWaiting();
    });
    return () => {
      clearInterval(timer);
      opened.remove();
    };
  }, []);
  return null;
}

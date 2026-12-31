import { useCallback, useState } from "react";

/**
 * Marks the time a paid action waits for the server. `booking(action)` is the same action; `busy` is true from the click
 * until every running one has ended, however it ended. Display only: it neither blocks nor repeats anything.
 */
export function useBooking() {
  const [running, setRunning] = useState(0);
  const booking = useCallback(
    <A extends unknown[], R>(action: (...a: A) => Promise<R>) =>
      async (...a: A): Promise<R> => {
        setRunning((n) => n + 1);
        try {
          return await action(...a);
        } finally {
          setRunning((n) => n - 1);
        }
      },
    [],
  );
  return { busy: running > 0, booking };
}

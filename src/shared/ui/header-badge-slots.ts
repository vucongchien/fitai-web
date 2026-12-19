type Listener = () => void;

/** A header element that other features portal into, announced when it mounts or goes away. */
function createHeaderSlot() {
  let element: HTMLElement | null = null;
  const listeners = new Set<Listener>();
  const set = (next: HTMLElement | null) => {
    element = next;
    for (const listener of listeners) {
      listener();
    }
  };

  return {
    ref: (node: HTMLElement | null) => {
      if (!node) {
        return undefined;
      }
      set(node);
      return () => {
        // A replacement header may have registered before this one is cleaned up.
        if (element === node) {
          set(null);
        }
      };
    },
    subscribe: (listener: Listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    getSnapshot: () => element,
  };
}

export const todayHeaderSlot = createHeaderSlot();
export const appHeaderSlot = createHeaderSlot();

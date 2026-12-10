import { afterEach } from 'vitest';
import { userEvent } from 'vitest/browser';

const EDGE_OFFSET = 1;

afterEach(async () => {
  await userEvent.hover(document.documentElement, {
    position: { x: window.innerWidth - EDGE_OFFSET, y: 0 },
  });
});

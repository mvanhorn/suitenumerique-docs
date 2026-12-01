import { render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { HeaderIcon } from '../HeaderIcon';

const { setWasmUrl } = vi.hoisted(() => ({
  setWasmUrl: vi.fn(),
}));

vi.mock('@lottiefiles/dotlottie-react', () => ({
  DotLottieReact: () => <div data-testid="dotlottie-mock" />,
  setWasmUrl,
}));

describe('<HeaderIcon />', () => {
  it('points dotlottie at the self-hosted wasm once at module load', () => {
    const { unmount } = render(<HeaderIcon />);
    unmount();
    render(<HeaderIcon />);

    expect(setWasmUrl).toHaveBeenCalledTimes(1);
    expect(setWasmUrl).toHaveBeenCalledWith('/dotlottie-player.wasm');
  });
});

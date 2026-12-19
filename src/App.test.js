import { render, screen, fireEvent } from '@testing-library/react';
import App from './App';

test('the title screen offers the times-table levels and one can be picked', () => {
  render(<App />);
  expect(screen.getByText('Dragon Math')).toBeInTheDocument();
  for (const name of ['×0 ×1 ×2 ×5 ×10', '×3 ×4', '×6 ×7 ×8 ×9', 'All Times 0-9', 'All Times to 10']) {
    expect(screen.getByRole('button', { name })).toBeInTheDocument();
  }
  const pick = screen.getByRole('button', { name: 'All Times 0-9' });
  fireEvent.click(pick);
  // the picked level turns white on orange; the others stay grey
  expect(pick).toHaveStyle({ color: '#fff' });
  expect(screen.getByRole('button', { name: 'Addition 0-9' })).toHaveStyle({ color: '#888' });
});

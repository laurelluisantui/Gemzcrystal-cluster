import { render, screen, fireEvent, within } from '@testing-library/react';
import App from '@/App';
import { ClubStore, MemoryStorage } from '@/data/store';

beforeAll(() => {
  // jsdom lacks these
  window.matchMedia ??= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, onchange: null, addListener() {}, removeListener() {}, dispatchEvent: () => false })) as unknown as typeof window.matchMedia;
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) { this.setAttribute('open', ''); };
  HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) { this.removeAttribute('open'); };
});

describe('Clubhouse (smoke)', () => {
  it('renders the calendar homepage with demo data and creates an event via quick add', () => {
    const store = new ClubStore('ui-test', new MemoryStorage(), 'America/Chicago', 'demo');
    render(<App store={store} />);
    expect(screen.getByRole('heading', { name: 'The Clubhouse' })).toBeInTheDocument();
    expect(screen.getAllByTestId('event-card').length).toBeGreaterThan(5);
    fireEvent.click(screen.getAllByRole('button', { name: /Quick add Collab/i })[0]);
    const dialog = screen.getByRole('dialog', { name: /Add to your calendar/i });
    fireEvent.change(within(dialog).getByLabelText('Name'), { target: { value: 'Test collab call' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Add to calendar' }));
    expect(store.getState().events.some((e) => e.title === 'Test collab call' && e.category === 'collab')).toBe(true);
  });
});

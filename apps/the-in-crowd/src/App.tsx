import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { ClubProvider } from '@/data/ClubProvider';
import type { ClubStore } from '@/data/store';
import { ToastProvider } from '@/components/ui/primitives';
import { EditorProvider } from '@/components/calendar/EventEditor';
import { AppShell } from '@/components/shell/AppShell';
import Clubhouse from '@/pages/Clubhouse';
import TheGirls from '@/pages/TheGirls';
import Lineup from '@/pages/Lineup';
import Privileges from '@/pages/Privileges';
import GirlTalk from '@/pages/GirlTalk';
import Lookbook from '@/pages/Lookbook';
import GuestList, { GuestPortal } from '@/pages/GuestList';
import Insights from '@/pages/Insights';
import Settings from '@/pages/Settings';

export default function App({ store }: { store?: ClubStore }) {
  return (
    <ClubProvider store={store}>
      <ToastProvider>
        <EditorProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/guest/:token" element={<GuestPortal />} />
              <Route element={<AppShell />}>
                <Route index element={<Clubhouse />} />
                <Route path="agenda" element={<Clubhouse key="agenda" initialView="agenda" />} />
                <Route path="the-girls" element={<TheGirls />} />
                <Route path="the-girls/:id" element={<TheGirls />} />
                <Route path="lineup" element={<Lineup />} />
                <Route path="privileges" element={<Privileges />} />
                <Route path="girl-talk" element={<GirlTalk />} />
                <Route path="lookbook" element={<Lookbook />} />
                <Route path="guest-list" element={<GuestList />} />
                <Route path="insights" element={<Insights />} />
                <Route path="settings" element={<Settings />} />
                <Route path="*" element={<Clubhouse />} />
              </Route>
            </Routes>
          </BrowserRouter>
        </EditorProvider>
      </ToastProvider>
    </ClubProvider>
  );
}

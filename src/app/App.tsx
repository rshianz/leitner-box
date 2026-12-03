import { Navigate, Route, Routes } from 'react-router-dom';
import { AppLayout } from '../components/layout/AppLayout';
import { DashboardPage } from '../pages/DashboardPage';
import { DecksPage } from '../pages/DecksPage';
import { DeckDetailPage } from '../pages/DeckDetailPage';
import { AllCardsPage } from '../pages/AllCardsPage';
import { StudyHubPage } from '../pages/StudyHubPage';
import { StudyPage } from '../pages/StudyPage';
import { SessionResultPage } from '../pages/SessionResultPage';
import { WrittenTestPage } from '../pages/WrittenTestPage';
import { SettingsPage } from '../pages/SettingsPage';
import { NotFoundPage } from '../pages/NotFoundPage';

export function App() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route index element={<DashboardPage />} />
        <Route path="decks" element={<DecksPage />} />
        <Route path="decks/:deckId" element={<DeckDetailPage />} />
        <Route path="cards" element={<AllCardsPage />} />
        <Route path="study" element={<StudyHubPage />} />
        <Route path="study/current" element={<StudyPage />} />
        <Route path="study/results" element={<SessionResultPage />} />
        <Route path="tests" element={<WrittenTestPage />} />
        <Route path="settings" element={<SettingsPage />} />
        <Route path="*" element={<NotFoundPage />} />
        <Route path="dashboard" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}

import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';
import { Layout } from './components/layout/Layout';
import Dashboard from './pages/Dashboard';
import DailyPlanner from './pages/DailyPlanner';
import Calendar from './pages/Calendar';
import Routines from './pages/Routines';
import Goals from './pages/Goals';
import Weekly from './pages/Weekly';
import Monthly from './pages/Monthly';
import Yearly from './pages/Yearly';
import Projects from './pages/Projects';
import ProjectDetail from './pages/ProjectDetail';
import Learning from './pages/Learning';
import Atlas from './pages/Atlas';
import Journal from './pages/Journal';
import Proof from './pages/Proof';
import Reminders from './pages/Reminders';
import Surprise from './pages/Surprise';
import Settings from './pages/Settings';
import NotFound from './pages/NotFound';

const Analytics = lazy(() => import('./pages/Analytics'));

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<Dashboard />} />
        <Route path="/daily" element={<DailyPlanner />} />
        <Route path="/calendar" element={<Calendar />} />
        <Route path="/routines" element={<Routines />} />
        <Route path="/goals" element={<Goals />} />
        <Route path="/weekly" element={<Weekly />} />
        <Route path="/monthly" element={<Monthly />} />
        <Route path="/yearly" element={<Yearly />} />
        <Route path="/projects" element={<Projects />} />
        <Route path="/projects/:projectId" element={<ProjectDetail />} />
        <Route path="/learning" element={<Learning />} />
        <Route path="/atlas" element={<Atlas />} />
        <Route path="/journal" element={<Journal />} />
        <Route path="/proof" element={<Proof />} />
        <Route
          path="/analytics"
          element={
            <Suspense fallback={<div className="flex min-h-[40vh] items-center justify-center text-sm text-plum-400">Preparing your charts…</div>}>
              <Analytics />
            </Suspense>
          }
        />
        <Route path="/reminders" element={<Reminders />} />
        <Route path="/surprise" element={<Surprise />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}

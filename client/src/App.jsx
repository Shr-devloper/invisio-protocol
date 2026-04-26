import { Routes, Route, Navigate } from 'react-router-dom';
import { Layout } from './components/Layout';
import { PageShell } from './components/PageShell';
import { Landing } from './pages/Landing';
import { InputPage } from './pages/InputPage';
import { Processing } from './pages/Processing';
import { Results } from './pages/Results';
import { Identity } from './pages/Identity';

export default function App() {
  return (
    <Layout>
      <Routes>
        <Route element={<PageShell />}>
          <Route path="/" element={<Landing />} />
          <Route path="/input" element={<InputPage />} />
          <Route path="/processing" element={<Processing />} />
          <Route path="/results" element={<Results />} />
          <Route path="/card/:id" element={<Identity />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Layout>
  );
}

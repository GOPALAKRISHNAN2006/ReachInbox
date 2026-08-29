import { Routes, Route, Navigate } from 'react-router-dom';
import DashboardLayout from './layouts/DashboardLayout';
import Login from './pages/Login';
import ScheduledList from './pages/ScheduledList';
import SentList from './pages/SentList';
import Compose from './pages/Compose';
import EmailDetail from './pages/EmailDetail';

function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/compose" element={<Compose />} />
      <Route path="/dashboard" element={<DashboardLayout />}>
        <Route index element={<Navigate to="/dashboard/scheduled" replace />} />
        <Route path="scheduled" element={<ScheduledList />} />
        <Route path="sent" element={<SentList />} />
        <Route path="emails/:id" element={<EmailDetail />} />
      </Route>
      <Route path="*" element={<Navigate to="/dashboard/scheduled" replace />} />
    </Routes>
  );
}

export default App;

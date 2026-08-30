import { useState } from 'react';
import { Outlet, NavLink, useNavigate, useSearchParams, Navigate } from 'react-router-dom';
import { useAuth, useLogout } from '../hooks/useAuth';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import api from '../services/api';

export default function DashboardLayout() {
  const { data: user, isLoading } = useAuth();
  const logout = useLogout();
  const navigate = useNavigate();
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();
  const searchVal = searchParams.get('q') || '';
  const filterVal = searchParams.get('filter') || '';
  const queryClient = useQueryClient();

  const { data: scheduledData } = useQuery({
    queryKey: ['emails', 'scheduled'],
    queryFn: async () => {
      const res = await api.get('/api/emails/scheduled');
      return res.data;
    },
  });

  const { data: sentData } = useQuery({
    queryKey: ['emails', 'sent'],
    queryFn: async () => {
      const res = await api.get('/api/emails/sent');
      return res.data;
    },
  });

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    const newParams = new URLSearchParams(searchParams);
    if (val) {
      newParams.set('q', val);
    } else {
      newParams.delete('q');
    }
    setSearchParams(newParams);
  };

  const toggleFilter = () => {
    const newParams = new URLSearchParams(searchParams);
    if (filterVal === 'failed') {
      newParams.delete('filter');
    } else {
      newParams.set('filter', 'failed');
    }
    setSearchParams(newParams);
  };

  const triggerRefresh = () => {
    queryClient.invalidateQueries({ queryKey: ['emails'] });
  };

  const { data: slackStatus, refetch: refetchSlack } = useQuery({
    queryKey: ['slackStatus'],
    queryFn: async () => {
      const res = await api.get('/integrations/slack/status');
      return res.data;
    },
  });

  const handleSlackConnect = () => {
    window.location.href = `${import.meta.env.VITE_API_URL || 'http://localhost:5001'}/integrations/slack/connect`;
  };

  const handleSlackDisconnect = async () => {
    try {
      await api.post('/integrations/slack/disconnect');
      refetchSlack();
    } catch (err) {
      console.error('Failed to disconnect Slack', err);
    }
  };

  const renderProfileDropdown = () => (
    <div className="absolute right-4 top-14 w-56 bg-white rounded-lg shadow-lg border border-gray-100 z-50 py-1">
      <div className="px-4 py-2 border-b border-gray-100 mb-1">
        <p className="text-xs font-semibold text-gray-500 uppercase">Integrations</p>
      </div>
      {slackStatus?.connected ? (
        <button
          onClick={handleSlackDisconnect}
          className="w-full text-left px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors flex items-center gap-2"
        >
          <svg className="w-4 h-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
          </svg>
          Disconnect Slack ({slackStatus.teamName})
        </button>
      ) : (
        <button
          onClick={handleSlackConnect}
          className="w-full text-left px-4 py-2 text-sm font-medium text-[#0F9D58] hover:bg-green-50 transition-colors flex items-center gap-2"
        >
          <svg className="w-4 h-4 text-[#0F9D58]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
          </svg>
          Connect Slack
        </button>
      )}
      <div className="border-t border-gray-100 mt-1 pt-1">
        <button
          onClick={() => logout.mutate()}
          className="w-full text-left px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-50 transition-colors flex items-center gap-2"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
          </svg>
          Logout
        </button>
      </div>
    </div>
  );

  if (isLoading) {
    return <div className="min-h-screen bg-white flex items-center justify-center">Loading...</div>;
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return (
    <div className="flex h-screen bg-white overflow-hidden font-sans">
      {/* Sidebar */}
      <aside className="w-64 flex-shrink-0 border-r border-gray-100 flex flex-col bg-white">
        {/* Logo */}
        <div className="h-16 flex items-center px-6 gap-2">
          <div className="w-8 h-8 rounded-lg bg-[#0F9D58] flex items-center justify-center text-white font-bold text-lg shadow-sm">
            R
          </div>
          <h1 className="text-xl font-bold tracking-tight text-gray-900">ReachInbox</h1>
        </div>

        {/* User Profile Dropdown Simulator */}
        <div className="px-4 py-2 mb-4 relative">
          <div
            onClick={() => setIsProfileOpen(!isProfileOpen)}
            className="flex items-center justify-between p-2 rounded-lg bg-[#F9FAFB] cursor-pointer hover:bg-gray-100 transition-colors"
          >
            <div className="flex items-center gap-3">
              <img
                src={user?.avatarUrl || `https://ui-avatars.com/api/?name=${user?.name || 'User'}&background=random`}
                alt="Profile"
                className="w-8 h-8 rounded-full"
              />
              <div className="overflow-hidden">
                <p className="text-sm font-medium text-gray-900 truncate">{user?.name || 'Oliver Brown'}</p>
                <p className="text-xs text-gray-500 truncate">{user?.email || 'oliver.brown@domain.io'}</p>
              </div>
            </div>
            <svg className="w-4 h-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          </div>

          {isProfileOpen && renderProfileDropdown()}
        </div>

        {/* Compose Button */}
        <div className="px-4 mb-8">
          <button
            onClick={() => navigate('/compose')}
            className="w-full flex justify-center py-2 px-4 border border-[#0F9D58] rounded-full shadow-sm text-sm font-medium text-[#0F9D58] bg-white hover:bg-green-50 transition-colors"
          >
            Compose
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 px-4 space-y-1">
          <p className="px-3 text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">
            CORE
          </p>
          <NavLink
            to="/dashboard/scheduled"
            className={({ isActive }) =>
              `group flex items-center justify-between px-3 py-2 text-sm font-medium rounded-lg ${isActive ? 'bg-[#E8F5E9] text-gray-900' : 'text-gray-600 hover:bg-gray-50'
              }`
            }
          >
            <div className="flex items-center">
              <svg className="mr-3 flex-shrink-0 h-5 w-5 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              Scheduled
            </div>
            <span className="text-xs text-gray-500">{scheduledData?.total ?? 0}</span>
          </NavLink>

          <NavLink
            to="/dashboard/sent"
            className={({ isActive }) =>
              `group flex items-center justify-between px-3 py-2 text-sm font-medium rounded-lg ${isActive ? 'bg-[#E8F5E9] text-gray-900' : 'text-gray-600 hover:bg-gray-50'
              }`
            }
          >
            <div className="flex items-center">
              <svg className="mr-3 flex-shrink-0 h-5 w-5 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
              </svg>
              Sent
            </div>
            <span className="text-xs text-gray-500">{sentData?.total ?? 0}</span>
          </NavLink>

          <p className="px-3 text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2 mt-6">
            MONITORING
          </p>
          <a
            href={`${import.meta.env.VITE_API_URL || 'http://localhost:5001'}/admin/queues`}
            target="_blank"
            rel="noopener noreferrer"
            className="group flex items-center justify-between px-3 py-2 text-sm font-medium rounded-lg text-gray-600 hover:bg-gray-50 transition-colors"
          >
            <div className="flex items-center">
              <svg className="mr-3 flex-shrink-0 h-5 w-5 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 002 2h2a2 2 0 002-2z" />
              </svg>
              Queue Dashboard
            </div>
          </a>
        </nav>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0 bg-white">
        {/* Top Header / Search */}
        <header className="h-16 flex items-center justify-between px-8 border-b border-gray-100">
          <div className="flex-1 flex items-center max-w-2xl">
            <div className="relative w-full">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <svg className="h-4 w-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
              </div>
              <input
                type="text"
                placeholder="Search recipient or subject..."
                value={searchVal}
                onChange={handleSearchChange}
                className="block w-full pl-10 pr-3 py-2 border-0 rounded-full leading-5 bg-[#F9FAFB] placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-gray-300 sm:text-sm text-gray-900"
              />
            </div>
          </div>
          <div className="flex items-center gap-4 ml-6 text-gray-400">
            <button
              onClick={toggleFilter}
              title={filterVal === 'failed' ? "Show All Emails" : "Show Only Failed Emails"}
              className={`p-1.5 rounded-full hover:bg-gray-100 transition-colors ${filterVal === 'failed' ? 'text-red-500 bg-red-50' : 'text-gray-400 hover:text-gray-600'}`}
            >
              <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" />
              </svg>
            </button>
            <button
              onClick={triggerRefresh}
              title="Refresh Queue"
              className="p-1.5 rounded-full hover:bg-gray-100 text-gray-400 hover:text-gray-600 transition-colors active:scale-95"
            >
              <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
            </button>
          </div>
        </header>

        {/* Page Content */}
        <div className="flex-1 overflow-auto">
          <Outlet />
        </div>
      </main>
    </div>
  );
}

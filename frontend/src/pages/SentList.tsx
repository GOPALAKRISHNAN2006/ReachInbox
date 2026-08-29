import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useSearchParams, useNavigate } from 'react-router-dom';
import api from '../services/api';

const formatSentTime = (dateStr: string) => {
  const date = new Date(dateStr);
  const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const w = weekdays[date.getDay()];
  let h = date.getHours();
  const ampm = h >= 12 ? 'PM' : 'AM';
  h = h % 12;
  h = h ? h : 12;
  const m = String(date.getMinutes()).padStart(2, '0');
  const s = String(date.getSeconds()).padStart(2, '0');
  return `${w} ${h}:${m}:${s} ${ampm}`;
};

const stripHtml = (html: string) => {
  if (!html) return '';
  return html.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').trim();
};

export default function SentList() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const search = searchParams.get('q') || '';
  const filter = searchParams.get('filter') || '';

  const [starredIds, setStarredIds] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('starred_emails') || '[]');
    } catch {
      return [];
    }
  });

  const { data, isLoading } = useQuery({
    queryKey: ['emails', 'sent', search, filter],
    queryFn: async () => {
      const res = await api.get('/api/emails/sent', { params: { search } });
      return res.data;
    },
  });

  const toggleStar = (emailId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    let nextStarred;
    if (starredIds.includes(emailId)) {
      nextStarred = starredIds.filter(id => id !== emailId);
    } else {
      nextStarred = [...starredIds, emailId];
    }
    setStarredIds(nextStarred);
    localStorage.setItem('starred_emails', JSON.stringify(nextStarred));
  };

  if (isLoading) return <div className="p-8 text-gray-400">Loading sent emails...</div>;

  let emails = data?.emails || [];
  if (filter === 'failed') {
    emails = emails.filter((email: any) => email.status === 'FAILED');
  }

  if (!isLoading && emails.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-gray-400">
        <svg className="w-12 h-12 mb-4 text-gray-300" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
        </svg>
        <p>No sent emails found.</p>
      </div>
    );
  }

  return (
    <ul className="divide-y divide-gray-100 font-sans text-gray-900">
      {emails.map((email: any) => {
        const isStarred = starredIds.includes(email.id);
        return (
          <li
            key={email.id}
            onClick={() => navigate(`/dashboard/emails/${email.id}`)}
            className="group flex items-center justify-between px-8 py-4 hover:bg-[#F9FAFB] cursor-pointer transition-colors"
          >
            <div className="flex-1 min-w-0 flex items-center gap-6">
              <p className="text-sm font-medium text-gray-900 w-48 truncate">
                To: {email.recipient}
              </p>
              <div className="flex items-center gap-3">
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-600">
                  <svg className="mr-1 h-3.5 w-3.5 text-gray-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                  {email.sentAt ? formatSentTime(email.sentAt) : email.status}
                </span>
                <p className="text-sm text-gray-900 truncate">
                  <span className="font-semibold text-gray-900">{email.subject}</span>
                  <span className="text-gray-400"> - {stripHtml(email.body)}</span>
                </p>
              </div>
            </div>
            <button
              onClick={(e) => toggleStar(email.id, e)}
              className={`ml-4 transition-colors ${isStarred ? 'text-yellow-400 hover:text-yellow-500' : 'text-gray-300 hover:text-yellow-400'}`}
            >
              <svg className="h-5 w-5" fill={isStarred ? "currentColor" : "none"} viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" />
              </svg>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../services/api';

const formatDetailTime = (dateStr: string) => {
  const date = new Date(dateStr);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const m = months[date.getMonth()];
  const d = date.getDate();
  let h = date.getHours();
  const ampm = h >= 12 ? 'AM' : 'PM'; // Aligning with mockup formatting style
  h = h % 12;
  h = h ? h : 12;
  const min = String(date.getMinutes()).padStart(2, '0');
  return `${m} ${d}, ${h}:${min} ${ampm}`;
};

export default function EmailDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [starredIds, setStarredIds] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('starred_emails') || '[]');
    } catch {
      return [];
    }
  });

  const { data, isLoading, error } = useQuery({
    queryKey: ['email', id],
    queryFn: async () => {
      const res = await api.get(`/api/emails/${id}`);
      return res.data;
    },
    enabled: !!id,
  });

  const deleteMutation = useMutation({
    mutationFn: async () => {
      await api.delete(`/api/emails/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['emails'] });
      navigate('/dashboard/scheduled');
    },
  });

  const email = data?.email;
  const isStarred = id ? starredIds.includes(id) : false;

  const toggleStar = () => {
    if (!id) return;
    let nextStarred;
    if (starredIds.includes(id)) {
      nextStarred = starredIds.filter(item => item !== id);
    } else {
      nextStarred = [...starredIds, id];
    }
    setStarredIds(nextStarred);
    localStorage.setItem('starred_emails', JSON.stringify(nextStarred));
    queryClient.invalidateQueries({ queryKey: ['emails'] }); // refresh list view stars
  };

  if (isLoading) return <div className="p-8 text-gray-400">Loading email details...</div>;
  if (error || !email) {
    return (
      <div className="p-8 text-center text-red-500">
        <p>Error loading email details or email not found.</p>
        <button onClick={() => navigate(-1)} className="mt-4 text-[#0F9D58] font-semibold">
          Go Back
        </button>
      </div>
    );
  }

  // Get sender initials for avatar
  const senderName = email.sender?.displayName || email.campaign?.senderName || 'Sender';
  const senderEmail = email.sender?.email || email.campaign?.senderEmail || 'sender@example.com';
  const initial = senderName.charAt(0).toUpperCase();

  const attachments = email.attachments || [];

  return (
    <div className="flex flex-col h-full bg-white text-gray-900 font-sans">
      {/* Header */}
      <header className="h-16 flex items-center justify-between px-8 border-b border-gray-100 flex-shrink-0 select-none">
        <div className="flex items-center gap-4 flex-1 min-w-0">
          <button onClick={() => navigate(-1)} className="text-gray-500 hover:text-gray-900">
            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
            </svg>
          </button>
          <h2 className="text-lg font-semibold text-gray-950 truncate flex items-center gap-2">
            {email.subject}
            <span className="text-gray-400 font-normal">| {email.id.substring(0, 8).toUpperCase()}</span>
          </h2>
        </div>

        <div className="flex items-center gap-6 text-gray-400">
          <button
            onClick={toggleStar}
            className={`transition-colors ${isStarred ? 'text-yellow-400 hover:text-yellow-500' : 'text-gray-400 hover:text-gray-600'}`}
            title="Star Email"
          >
            <svg className="h-5 w-5" fill={isStarred ? "currentColor" : "none"} viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" />
            </svg>
          </button>

          <button className="hover:text-gray-600" title="Archive Email">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 4H6a2 2 0 00-2 2v12a2 2 0 002 2h12a2 2 0 002-2V6a2 2 0 00-2-2h-2m-4-1v8m0 0l3-3m-3 3L9 8m-5 5h2.586a1 1 0 01.707.293l2.414 2.414a1 1 0 00.707.293h3.172a1 1 0 00.707-.293l2.414-2.414a1 1 0 01.707-.293H20" />
            </svg>
          </button>

          <button
            onClick={() => {
              if (confirm('Are you sure you want to delete this email?')) {
                deleteMutation.mutate();
              }
            }}
            className="hover:text-red-600"
            title="Delete Email"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
            </svg>
          </button>
        </div>
      </header>

      {/* Detail Area */}
      <div className="flex-1 overflow-y-auto p-8 max-w-4xl w-full mx-auto space-y-8">
        {/* Sender details row */}
        <div className="flex items-start justify-between select-none">
          <div className="flex items-center gap-4">
            <div className="w-10 h-10 rounded-full bg-[#0F9D58] text-white flex items-center justify-center font-bold text-lg">
              {initial}
            </div>
            <div>
              <h3 className="font-semibold text-gray-900">{senderName}</h3>
              <p className="text-xs text-gray-500 flex items-center gap-1.5 mt-0.5">
                to me
                <svg className="w-3.5 h-3.5 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
                <span className="text-gray-400">({senderEmail})</span>
              </p>
            </div>
          </div>
          <span className="text-xs text-gray-400">
            {formatDetailTime(email.scheduledAt)}
          </span>
        </div>

        {/* HTML Email Body rendering */}
        <div
          className="prose max-w-none text-gray-900 text-sm leading-relaxed border-t border-gray-100 pt-6"
          dangerouslySetInnerHTML={{ __html: email.body }}
        />

        {/* Attachment preview list */}
        {attachments.length > 0 && (
          <div className="border-t border-gray-100 pt-6 space-y-4">
            <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
              Attachments ({attachments.length})
            </h4>
            <div className="flex flex-wrap gap-4 select-none">
              {attachments.map((file: any, idx: number) => {
                const fileUrl = `${import.meta.env.VITE_API_URL || 'http://localhost:5001'}/${file.path.replace(/\\/g, '/')}`;
                const isImage = file.mimetype?.startsWith('image/') || file.filename.match(/\.(jpeg|jpg|gif|png)$/i);
                
                return (
                  <div key={idx} className="flex flex-col w-48 border border-gray-200 rounded-xl overflow-hidden bg-white shadow-sm hover:shadow transition-shadow">
                    <div className="h-28 bg-gray-50 flex items-center justify-center border-b border-gray-100 overflow-hidden relative">
                      {isImage ? (
                        <img src={fileUrl} alt={file.filename} className="w-full h-full object-cover" />
                      ) : (
                        <svg className="w-8 h-8 text-gray-300" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                        </svg>
                      )}
                    </div>
                    <div className="p-3 flex items-center justify-between">
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-gray-900 truncate" title={file.filename}>
                          {file.filename}
                        </p>
                        <p className="text-[10px] text-gray-500 mt-0.5">{(file.size / (1024 * 1024)).toFixed(1)} MB</p>
                      </div>
                      <a href={fileUrl} download={file.filename} target="_blank" rel="noopener noreferrer" className="text-gray-400 hover:text-gray-600 ml-2" title="Download">
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                        </svg>
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

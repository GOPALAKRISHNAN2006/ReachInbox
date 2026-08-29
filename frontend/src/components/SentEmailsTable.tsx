import { useQuery } from '@tanstack/react-query';
import api from '../services/api';

export default function SentEmailsTable() {
  const { data, isLoading } = useQuery({
    queryKey: ['emails', 'sent'],
    queryFn: async () => {
      const res = await api.get('/api/emails/sent');
      return res.data;
    },
  });

  if (isLoading) return <div className="p-4 text-muted-foreground animate-pulse">Loading sent emails...</div>;

  const emails = data?.data || [];

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm text-left">
        <thead className="text-xs uppercase bg-accent/50 text-muted-foreground">
          <tr>
            <th className="px-4 py-3 rounded-tl-md">Recipient</th>
            <th className="px-4 py-3">Subject</th>
            <th className="px-4 py-3">Sent At</th>
            <th className="px-4 py-3 rounded-tr-md">Status</th>
          </tr>
        </thead>
        <tbody>
          {emails.length === 0 ? (
            <tr>
              <td colSpan={4} className="px-4 py-8 text-center text-muted-foreground border-b border-border">
                No sent emails found.
              </td>
            </tr>
          ) : (
            emails.map((email: any) => (
              <tr key={email.id} className="border-b border-border hover:bg-accent/20">
                <td className="px-4 py-3 font-medium">{email.recipient}</td>
                <td className="px-4 py-3 truncate max-w-[150px]">{email.subject}</td>
                <td className="px-4 py-3">{new Date(email.sentAt || email.updatedAt).toLocaleString()}</td>
                <td className="px-4 py-3">
                  <span className={`px-2 py-1 rounded-full text-xs font-medium border ${
                    email.status === 'SENT' 
                      ? 'bg-green-500/10 text-green-500 border-green-500/20' 
                      : 'bg-red-500/10 text-red-500 border-red-500/20'
                  }`}>
                    {email.status}
                  </span>
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}

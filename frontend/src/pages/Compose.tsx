import { useState, useRef } from 'react';
import { useNavigate, Navigate } from 'react-router-dom';
import Papa from 'papaparse';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../services/api';
import { useAuth } from '../hooks/useAuth';

const getLocalDatetimeString = (date: Date = new Date()) => {
  const pad = (num: number) => String(num).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

export default function Compose() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data: user, isLoading } = useAuth();
  
  if (isLoading) return <div className="flex h-screen items-center justify-center">Loading...</div>;
  if (!user) return <Navigate to="/login" replace />;
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  const attachInputRef = useRef<HTMLInputElement>(null);
  const editorRef = useRef<HTMLDivElement>(null);
  
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [startTime, setStartTime] = useState('');
  const [delay, setDelay] = useState(2000);
  const [hourlyLimit, setHourlyLimit] = useState(200);
  
  const [leads, setLeads] = useState<string[]>([]);
  const [manualLead, setManualLead] = useState('');
  const [isSchedulePopoverOpen, setIsSchedulePopoverOpen] = useState(false);
  const [attachments, setAttachments] = useState<{name: string, size: string, url: string, file?: File}[]>([]);

  const toggleSchedulePopover = () => {
    if (!isSchedulePopoverOpen && !startTime) {
      const oneHourLater = new Date();
      oneHourLater.setHours(oneHourLater.getHours() + 1);
      setStartTime(getLocalDatetimeString(oneHourLater));
    }
    setIsSchedulePopoverOpen(!isSchedulePopoverOpen);
  };

  const handleCancelSchedule = () => {
    setStartTime('');
    setIsSchedulePopoverOpen(false);
  };

  const handleAttachmentSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;
    const newAttach = Array.from(files).map(file => ({
      name: file.name,
      size: (file.size / (1024 * 1024)).toFixed(1) + ' MB',
      url: URL.createObjectURL(file),
      file: file
    }));
    setAttachments([...attachments, ...newAttach]);
  };

  const handleQuickPick = (timeOption: string) => {
    const date = new Date();
    date.setDate(date.getDate() + 1); // Tomorrow
    
    if (timeOption.includes('10:00 AM')) {
      date.setHours(10, 0, 0, 0);
    } else if (timeOption.includes('11:00 AM')) {
      date.setHours(11, 0, 0, 0);
    } else if (timeOption.includes('3:00 PM')) {
      date.setHours(15, 0, 0, 0);
    }
    
    const pad = (num: number) => String(num).padStart(2, '0');
    const formatted = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
    setStartTime(formatted);
  };

  const execCmd = (command: string, value: string = '') => {
    document.execCommand(command, false, value);
    if (editorRef.current) {
      setBody(editorRef.current.innerHTML);
    }
  };

  const handleEditorInput = (e: React.FormEvent<HTMLDivElement>) => {
    setBody(e.currentTarget.innerHTML);
  };

  const scheduleMutation = useMutation({
    mutationFn: async (data: any) => {
      const response = await api.post('/api/campaigns', data);
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['campaigns'] });
      queryClient.invalidateQueries({ queryKey: ['emails'] });
      navigate('/dashboard/scheduled');
    },
  });

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (file.name.endsWith('.txt')) {
      const reader = new FileReader();
      reader.onload = (e) => {
        const text = e.target?.result as string;
        const lines = text.split('\n').map(l => l.trim()).filter(l => l);
        setLeads(lines);
      };
      reader.readAsText(file);
      return;
    }

    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        let extracted: string[] = [];
        results.data.forEach((row: any) => {
          const emailCol = Object.keys(row).find(k => k.toLowerCase().includes('email'));
          if (emailCol && row[emailCol]) {
            extracted.push(row[emailCol].trim());
          } else if (row[Object.keys(row)[0]]) {
            extracted.push(row[Object.keys(row)[0]].trim());
          }
        });
        setLeads(extracted);
      }
    });
  };

  const handleManualLeadKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      const val = manualLead.trim();
      if (val && !leads.includes(val)) {
        setLeads([...leads, val]);
      }
      setManualLead('');
    }
  };

  const removeLead = (indexToRemove: number) => {
    setLeads(leads.filter((_, idx) => idx !== indexToRemove));
  };

  const handleSend = () => {
    if (leads.length === 0) return alert('Please upload at least one valid email lead or type it in.');
    if (!subject.trim() || !body.trim()) return alert('Subject and Body are required.');
    
    const formData = new FormData();
    formData.append('name', `Campaign ${new Date().toLocaleString()}`);
    formData.append('subject', subject);
    formData.append('body', body);
    formData.append('leads', JSON.stringify(leads));
    formData.append('startTime', startTime ? new Date(startTime).toISOString() : new Date().toISOString());
    formData.append('delayBetweenEmails', (delay / 1000).toString());
    formData.append('hourlyLimit', hourlyLimit.toString());
    formData.append('senderEmail', user?.email || '');
    formData.append('senderName', user?.name || 'Sender');
    
    attachments.forEach(att => {
      if (att.file) {
        formData.append('attachments', att.file);
      }
    });

    scheduleMutation.mutate(formData);
  };

  return (
    <div className="flex h-screen bg-white flex-col font-sans text-gray-900">
      <header className="h-16 flex items-center justify-between px-6 border-b border-gray-100">
        <div className="flex items-center gap-4">
          <button onClick={() => navigate(-1)} className="text-gray-500 hover:text-gray-900">
            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
            </svg>
          </button>
          <h1 className="text-xl font-medium text-gray-900">Compose New Email</h1>
        </div>
        <div className="flex items-center gap-4 relative">
          <button 
            className="text-gray-600 hover:text-gray-900 relative p-2 rounded-full hover:bg-gray-100 transition-colors"
            onClick={() => attachInputRef.current?.click()}
            title="Attach Files"
          >
            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13" />
            </svg>
            {attachments.length > 0 && (
              <span className="absolute 1 -right-0.5 bg-[#0F9D58] text-white text-[10px] w-5 h-5 rounded-full flex items-center justify-center font-bold border-2 border-white">
                {attachments.length}
              </span>
            )}
            <input type="file" ref={attachInputRef} onChange={handleAttachmentSelect} multiple className="hidden" />
          </button>
          
          <button 
            className="text-gray-600 hover:text-gray-900 p-2 rounded-full hover:bg-gray-100 transition-colors"
            onClick={toggleSchedulePopover}
            title="Schedule Send"
          >
            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </button>
          
          <button 
            onClick={handleSend}
            disabled={scheduleMutation.isPending}
            className="px-6 py-1.5 bg-[#0F9D58] text-white rounded-full font-semibold text-sm hover:bg-green-600 transition-colors disabled:opacity-50"
          >
            {scheduleMutation.isPending ? 'Sending...' : (startTime ? 'Send Later' : 'Send')}
          </button>
          <input type="file" ref={fileInputRef} onChange={handleFileUpload} accept=".csv,.txt" className="hidden" />

          {/* Send Later Popover */}
          {isSchedulePopoverOpen && (
            <div className="absolute top-12 right-0 w-72 bg-white rounded-xl shadow-lg border border-gray-100 z-50 p-4">
              <h3 className="font-semibold text-gray-900 mb-4">Send Later</h3>
              <input 
                type="datetime-local" 
                value={startTime}
                onChange={e => setStartTime(e.target.value)}
                className="w-full text-sm border border-gray-200 rounded-lg p-2 mb-4 focus:outline-none focus:ring-1 focus:ring-[#0F9D58] text-gray-900 bg-white"
              />
              <div className="space-y-2 mb-4">
                {['Tomorrow', 'Tomorrow, 10:00 AM', 'Tomorrow, 11:00 AM', 'Tomorrow, 3:00 PM'].map((time) => (
                  <div 
                    key={time} 
                    onClick={() => handleQuickPick(time)}
                    className="text-sm text-gray-600 hover:text-gray-900 cursor-pointer py-1 hover:bg-gray-50 px-2 rounded transition-colors"
                  >
                    {time}
                  </div>
                ))}
              </div>
              <div className="flex justify-between items-center mt-6">
                <button 
                  onClick={handleCancelSchedule}
                  className="text-sm font-medium text-gray-600 hover:text-gray-900"
                >
                  Cancel
                </button>
                <button 
                  onClick={() => setIsSchedulePopoverOpen(false)}
                  className="px-4 py-1.5 bg-[#0F9D58] text-white rounded-full text-sm font-medium hover:bg-green-600 transition-colors"
                >
                  Done
                </button>
              </div>
            </div>
          )}
        </div>
      </header>

      <main className="flex-1 max-w-4xl w-full mx-auto p-8 overflow-y-auto">
        <div className="space-y-6">
          <div className="flex items-center gap-4">
            <span className="text-sm font-medium text-gray-700 w-16">From</span>
            <div className="px-3 py-1.5 bg-[#F9FAFB] rounded-lg text-sm text-gray-900 border border-gray-200 flex items-center gap-2 font-medium">
              {user?.email || ''}
              <svg className="w-4 h-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
              </svg>
            </div>
          </div>
          
          <div className="flex items-center justify-between border-b border-gray-100 pb-2">
            <div className="flex items-center gap-4 flex-1">
              <span className="text-sm font-medium text-gray-700 w-16">To</span>
              
              <div className="flex flex-wrap items-center gap-2 flex-1">
                {leads.slice(0, 3).map((lead, idx) => (
                  <span key={idx} className="flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold text-green-800 bg-green-100 border border-green-200">
                    {lead}
                    <button onClick={() => removeLead(idx)} className="hover:text-green-950 ml-1 font-bold text-sm">
                      &times;
                    </button>
                  </span>
                ))}
                {leads.length > 3 && (
                  <span className="flex items-center px-3 py-1 rounded-full text-xs font-semibold text-green-800 bg-green-100 border border-green-200 select-none">
                    +{leads.length - 3}
                  </span>
                )}
                
                <input 
                  type="text" 
                  placeholder={leads.length === 0 ? "recipient@example.com (press Enter)" : "add another..."} 
                  value={manualLead}
                  onChange={(e) => setManualLead(e.target.value)}
                  onKeyDown={handleManualLeadKeyDown}
                  className="flex-1 bg-transparent text-sm text-gray-900 placeholder-gray-400 focus:outline-none min-w-[200px]" 
                />
              </div>
            </div>
            
            <button 
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center gap-2 text-sm text-[#0F9D58] hover:text-green-700 font-semibold whitespace-nowrap ml-4"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
              </svg>
              Upload List
            </button>
          </div>

          <div className="flex items-center gap-4 border-b border-gray-100 pb-2">
            <span className="text-sm font-medium text-gray-700 w-16">Subject</span>
            <input 
              type="text" 
              placeholder="Subject" 
              value={subject}
              onChange={e => setSubject(e.target.value)}
              className="flex-1 bg-transparent text-sm placeholder-gray-400 focus:outline-none font-semibold text-gray-900" 
            />
          </div>

          <div className="flex items-center gap-8 border-b border-gray-100 pb-4 pt-2">
            <div className="flex items-center gap-3">
              <span className="text-sm font-medium text-gray-700">Delay between 2 emails (ms)</span>
              <input 
                type="number" 
                value={delay}
                onChange={e => setDelay(Number(e.target.value))}
                className="w-24 px-3 py-1.5 border border-gray-200 rounded-lg text-sm text-center text-gray-900 focus:outline-none focus:ring-1 focus:ring-[#0F9D58]"
              />
            </div>
            <div className="flex items-center gap-3">
              <span className="text-sm font-medium text-gray-700">Hourly Limit</span>
              <input 
                type="number" 
                value={hourlyLimit}
                onChange={e => setHourlyLimit(Number(e.target.value))}
                className="w-24 px-3 py-1.5 border border-gray-200 rounded-lg text-sm text-center text-gray-900 focus:outline-none focus:ring-1 focus:ring-[#0F9D58]"
              />
            </div>
          </div>

          <div className="bg-[#F9FAFB] rounded-xl border border-gray-100 p-4 min-h-[400px] flex flex-col">
            <div 
              className="flex items-center gap-4 text-gray-400 border-b border-gray-200 pb-3 mb-4 select-none flex-wrap"
              onMouseDown={(e) => e.preventDefault()}
            >
              <button 
                type="button"
                onClick={() => execCmd('undo')}
                className="hover:text-gray-600 p-1 rounded hover:bg-gray-100"
                title="Undo"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6" /></svg>
              </button>
              <button 
                type="button"
                onClick={() => execCmd('redo')}
                className="hover:text-gray-600 p-1 rounded hover:bg-gray-100"
                title="Redo"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 10h-10a8 8 0 00-8 8v2M21 10l-6 6m6-6l-6-6" /></svg>
              </button>
              <div className="h-4 w-px bg-gray-300"></div>
              <button 
                type="button"
                onClick={() => execCmd('fontSize', '5')}
                className="font-serif font-bold hover:text-gray-600 p-1 rounded hover:bg-gray-100"
                title="Large Font Size"
              >
                T
              </button>
              <button 
                type="button"
                onClick={() => execCmd('fontSize', '3')}
                className="font-serif font-bold italic hover:text-gray-600 p-1 rounded hover:bg-gray-100 text-xs"
                title="Normal Font Size"
              >
                T
              </button>
              <div className="h-4 w-px bg-gray-300"></div>
              <button 
                type="button"
                onClick={() => execCmd('bold')}
                className="font-bold hover:text-gray-600 p-1 rounded hover:bg-gray-100"
                title="Bold"
              >
                B
              </button>
              <button 
                type="button"
                onClick={() => execCmd('italic')}
                className="italic hover:text-gray-600 p-1 rounded hover:bg-gray-100"
                title="Italic"
              >
                I
              </button>
              <button 
                type="button"
                onClick={() => execCmd('underline')}
                className="underline hover:text-gray-600 p-1 rounded hover:bg-gray-100"
                title="Underline"
              >
                U
              </button>
              
              <div className="h-4 w-px bg-gray-300"></div>
              <button 
                type="button"
                onClick={() => execCmd('justifyLeft')}
                className="hover:text-gray-600 p-1 rounded hover:bg-gray-100"
                title="Align Left"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" /></svg>
              </button>
              <button 
                type="button"
                onClick={() => execCmd('justifyCenter')}
                className="hover:text-gray-600 p-1 rounded hover:bg-gray-100"
                title="Align Center"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h7" /></svg>
              </button>
              
              <div className="h-4 w-px bg-gray-300"></div>
              <button 
                type="button"
                onClick={() => execCmd('insertOrderedList')}
                className="hover:text-gray-900 p-1 rounded hover:bg-gray-100 text-gray-500 transition-colors"
                title="Ordered List"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6h11M10 12h11M10 18h11M4 6h1v4m-1 0h2m0 8H4c0-1 2-2 2-3s-1-1.5-2-1" />
                </svg>
              </button>
              <button 
                type="button"
                onClick={() => execCmd('insertUnorderedList')}
                className="hover:text-gray-900 p-1 rounded hover:bg-gray-100 text-gray-500 transition-colors"
                title="Bullet List"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" />
                </svg>
              </button>
              
              <div className="h-4 w-px bg-gray-300"></div>
              <button 
                type="button"
                onClick={() => execCmd('strikeThrough')}
                className="hover:text-gray-900 p-1 rounded hover:bg-gray-100 text-gray-500 transition-colors"
                title="Strikethrough"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 12h14M15 8a3 3 0 00-6 0c0 1.5 1 2.5 3 3 2 .5 3 1.5 3 3a3 3 0 01-6 0" />
                </svg>
              </button>
              
              <div className="h-4 w-px bg-gray-300 ml-auto"></div>
              <button 
                type="button"
                onClick={() => attachInputRef.current?.click()}
                className="hover:text-gray-900 p-1.5 rounded hover:bg-gray-100 text-gray-500 transition-colors"
                title="Attach Files"
              >
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13" />
                </svg>
              </button>
              <button 
                type="button"
                onClick={() => attachInputRef.current?.click()}
                className="hover:text-gray-900 p-1.5 rounded hover:bg-gray-100 text-gray-500 transition-colors"
                title="Insert Image"
              >
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
              </button>
            </div>
            
            <div
              ref={editorRef}
              contentEditable
              onInput={handleEditorInput}
              {...{placeholder: "Type Your Reply..."}}
              className="flex-1 w-full bg-transparent resize-none focus:outline-none text-gray-900 text-sm min-h-[300px] overflow-y-auto"
              style={{ outline: 'none' }}
            />

            {/* Attachments previews */}
            {attachments.length > 0 && (
              <div className="flex flex-wrap gap-4 mt-6 border-t border-gray-100 pt-4 select-none">
                {attachments.map((file, idx) => (
                  <div key={idx} className="flex flex-col w-40 border border-gray-200 rounded-xl overflow-hidden bg-white shadow-sm relative group">
                    <div className="h-24 bg-gray-50 flex items-center justify-center border-b border-gray-100 relative overflow-hidden">
                      {file.name.match(/\.(jpeg|jpg|gif|png)$/i) ? (
                        <img src={file.url} alt={file.name} className="w-full h-full object-cover" />
                      ) : (
                        <svg className="w-8 h-8 text-gray-300" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                        </svg>
                      )}
                      <button 
                        type="button"
                        onClick={() => setAttachments(attachments.filter((_, i) => i !== idx))}
                        className="absolute top-1 right-1 p-1 rounded-full bg-red-50 text-red-500 hover:bg-red-100 opacity-0 group-hover:opacity-100 transition-opacity z-10"
                      >
                        <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                        </svg>
                      </button>
                    </div>
                    <div className="p-2">
                      <p className="text-[10px] font-semibold text-gray-900 truncate" title={file.name}>{file.name}</p>
                      <p className="text-[9px] text-gray-500 mt-0.5">{file.size}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}

import { useState } from 'react';
import { useAuth } from '../hooks/useAuth';
import { Navigate } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../services/api';

export default function Login() {
  const { data: user, isLoading } = useAuth();
  const queryClient = useQueryClient();

  const [isRegistering, setIsRegistering] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const loginMutation = useMutation({
    mutationFn: async (credentials: any) => {
      const res = await api.post('/auth/login', credentials);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['auth'] });
    },
    onError: (err: any) => {
      setErrorMsg(err.response?.data?.message || 'Login failed. Please try again.');
    }
  });

  const registerMutation = useMutation({
    mutationFn: async (details: any) => {
      const res = await api.post('/auth/register', details);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['auth'] });
    },
    onError: (err: any) => {
      setErrorMsg(err.response?.data?.message || 'Registration failed. Please try again.');
    }
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!email || !password) {
      setErrorMsg('Please fill in all fields');
      return;
    }

    if (isRegistering) {
      if (!name) {
        setErrorMsg('Name is required');
        return;
      }
      registerMutation.mutate({ name, email, password });
    } else {
      loginMutation.mutate({ email, password });
    }
  };

  const handleGoogleLogin = () => {
    window.location.href = `${import.meta.env.VITE_API_URL || 'http://localhost:5001'}/auth/google`;
  };

  if (isLoading) {
    return <div className="min-h-screen bg-white flex items-center justify-center">Loading...</div>;
  }

  if (user) {
    return <Navigate to="/dashboard" replace />;
  }

  return (
    <div className="min-h-screen bg-white flex flex-col justify-center py-12 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white py-12 px-10 shadow-[0_0_15px_rgba(0,0,0,0.05)] border border-gray-100 rounded-xl">
          <h2 className="text-center text-3xl font-bold tracking-tight text-gray-900 mb-8">
            {isRegistering ? 'Sign Up' : 'Login'}
          </h2>

          {errorMsg && (
            <div className="mb-4 p-3 bg-red-50 text-red-600 text-sm rounded-lg border border-red-100">
              {errorMsg}
            </div>
          )}

          <button
            onClick={handleGoogleLogin}
            className="w-full flex items-center justify-center gap-3 py-3 px-4 border border-transparent rounded-lg shadow-sm text-sm font-medium text-gray-700 bg-[#E8F5E9] hover:bg-[#C8E6C9] focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#0F9D58] transition-colors"
          >
            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor">
              <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
              <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
              <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
              <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
            </svg>
            {isRegistering ? 'Sign up with Google' : 'Login with Google'}
          </button>

          <div className="relative mt-8 mb-8">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-gray-200" />
            </div>
            <div className="relative flex justify-center text-sm">
              <button
                onClick={() => {
                  setIsRegistering(!isRegistering);
                  setErrorMsg('');
                }}
                className="bg-white px-4 text-sm text-[#0F9D58] hover:underline"
              >
                {isRegistering ? 'or log in through email' : 'or sign up through email'}
              </button>
            </div>
          </div>

          <form className="space-y-4" onSubmit={handleSubmit}>
            {isRegistering && (
              <div>
                <input
                  id="name"
                  name="name"
                  type="text"
                  placeholder="Full Name"
                  value={name}
                  onChange={e => setName(e.target.value)}
                  className="block w-full appearance-none rounded-lg border-0 bg-[#F3F4F6] px-4 py-3 text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#0F9D58] sm:text-sm"
                />
              </div>
            )}
            <div>
              <input
                id="email"
                name="email"
                type="email"
                placeholder="Email ID"
                value={email}
                onChange={e => setEmail(e.target.value)}
                className="block w-full appearance-none rounded-lg border-0 bg-[#F3F4F6] px-4 py-3 text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#0F9D58] sm:text-sm"
              />
            </div>
            <div>
              <input
                id="password"
                name="password"
                type="password"
                placeholder="Password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                className="block w-full appearance-none rounded-lg border-0 bg-[#F3F4F6] px-4 py-3 text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#0F9D58] sm:text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={loginMutation.isPending || registerMutation.isPending}
              className="mt-6 flex w-full justify-center rounded-lg border border-transparent bg-[#0F9D58] py-3 px-4 text-sm font-medium text-white shadow-sm hover:bg-[#0b8247] focus:outline-none focus:ring-2 focus:ring-[#0F9D58] focus:ring-offset-2 transition-colors disabled:opacity-50"
            >
              {loginMutation.isPending || registerMutation.isPending
                ? 'Processing...'
                : isRegistering ? 'Register' : 'Login'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

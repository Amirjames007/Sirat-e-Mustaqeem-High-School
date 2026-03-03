import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, useMotionValue, useTransform } from 'motion/react';
import { QrCode, Mail, Lock, LogIn, Settings } from 'lucide-react';
import { Scanner } from '@yudiel/react-qr-scanner';

export default function Login() {
  const [loginMethod, setLoginMethod] = useState<'email' | 'qr'>('email');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isScanning, setIsScanning] = useState(false);
  const navigate = useNavigate();

  // 3D Tilt Effect
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const rotateX = useTransform(y, [-100, 100], [10, -10]);
  const rotateY = useTransform(x, [-100, 100], [-10, 10]);

  const handleMouseMove = (event: React.MouseEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    x.set(event.clientX - centerX);
    y.set(event.clientY - centerY);
  };

  const handleMouseLeave = () => {
    x.set(0);
    y.set(0);
  };

  const handleScan = async (decodedText: string) => {
    if (isScanning) return;
    setIsScanning(true);
    try {
      const res = await fetch('/api/auth/qr-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ qrCode: decodedText }),
      });
      const data = await res.json();
      if (res.ok) {
        localStorage.setItem('token', data.token);
        localStorage.setItem('user', JSON.stringify(data.user));
        navigate('/user-dashboard');
      } else {
        setError(data.error);
        // Reset scanning after a delay to allow another scan if it failed
        setTimeout(() => setIsScanning(false), 2000);
      }
    } catch (err) {
      setError('QR Login failed');
      setTimeout(() => setIsScanning(false), 2000);
    }
  };

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (res.ok) {
        localStorage.setItem('token', data.token);
        localStorage.setItem('user', JSON.stringify(data.user));
        if (data.user.role === 'principal') {
          navigate('/dashboard');
        } else {
          navigate('/user-dashboard');
        }
      } else {
        setError(data.error);
      }
    } catch (err) {
      setError('Login failed');
    }
  };

  return (
    <div className="min-h-screen bg-[#020617] flex items-center justify-center p-4 perspective-1000 overflow-hidden">
      <div className="absolute inset-0 z-0">
        <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] bg-indigo-500/10 rounded-full blur-[120px] animate-pulse"></div>
        <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] bg-rose-500/10 rounded-full blur-[120px] animate-pulse delay-700"></div>
      </div>
      <motion.div 
        initial={{ opacity: 0, scale: 0.8 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
        style={{ rotateX, rotateY, transformStyle: "preserve-3d" }}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        className="glass-card p-12 w-full max-w-[480px] relative z-10"
      >
        <div className="text-center mb-12" style={{ transform: "translateZ(80px)" }}>
          <h1 className="text-5xl font-extrabold silver-text mb-3 tracking-tighter">Sirat-e-Mustaqeem</h1>
          <p className="text-slate-400 text-xs font-bold tracking-[0.3em] uppercase opacity-60">High School Management Portal</p>
        </div>

        <div className="flex gap-2 p-1.5 bg-black/40 backdrop-blur-xl rounded-[1.5rem] mb-10 border border-white/5" style={{ transform: "translateZ(50px)" }}>
          <button
            onClick={() => setLoginMethod('email')}
            className={`flex-1 py-3.5 px-4 rounded-[1.2rem] font-bold text-xs uppercase tracking-widest transition-all duration-500 ${loginMethod === 'email' ? 'bg-indigo-600/90 text-white shadow-[0_10px_20px_rgba(79,70,229,0.3)]' : 'text-slate-500 hover:text-white hover:bg-white/5'}`}
          >
            Principal
          </button>
          <button
            onClick={() => setLoginMethod('qr')}
            className={`flex-1 py-3.5 px-4 rounded-[1.2rem] font-bold text-xs uppercase tracking-widest transition-all duration-500 flex items-center justify-center gap-2 ${loginMethod === 'qr' ? 'bg-indigo-600/90 text-white shadow-[0_10px_20px_rgba(79,70,229,0.3)]' : 'text-slate-500 hover:text-white hover:bg-white/5'}`}
          >
            <QrCode className="w-4 h-4" />
            Staff / Student
          </button>
        </div>

        {error && (
          <div className="bg-red-500/10 border border-red-500/50 text-red-400 p-3 rounded-lg mb-6 text-sm" style={{ transform: "translateZ(20px)" }}>
            {error}
          </div>
        )}

        <div style={{ transform: "translateZ(40px)" }}>
          {loginMethod === 'email' ? (
            <motion.form 
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              onSubmit={handleEmailLogin} 
              className="space-y-5"
            >
              <div className="bg-indigo-500/10 border border-indigo-500/20 p-4 rounded-2xl mb-4 text-xs text-indigo-300 leading-relaxed">
                <p className="font-bold mb-1 flex items-center gap-2"><Settings className="w-3 h-3" /> Demo Principal Account:</p>
                <p>Email: <span className="text-white">admin@school.com</span></p>
                <p>Password: <span className="text-white">admin123</span></p>
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 ml-1">Email Address</label>
                <div className="relative group">
                  <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500 group-focus-within:text-indigo-400 transition-colors" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="glass-input w-full pl-12"
                    placeholder="admin@school.com"
                    required
                  />
                </div>
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 ml-1">Security Password</label>
                <div className="relative group">
                  <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500 group-focus-within:text-indigo-400 transition-colors" />
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="glass-input w-full pl-12"
                    placeholder="••••••••"
                    required
                  />
                </div>
              </div>
              <button
                type="submit"
                className="glass-button w-full flex items-center justify-center gap-2 mt-8 group"
              >
                <LogIn className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
                Access Portal
              </button>
            </motion.form>
          ) : (
            <motion.div 
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              className="text-center"
            >
              <div className="overflow-hidden rounded-2xl border border-white/10 bg-black/20 shadow-inner min-h-[300px] flex items-center justify-center relative">
                {isScanning && (
                  <div className="absolute inset-0 bg-indigo-600/20 flex items-center justify-center z-10 backdrop-blur-[2px]">
                    <div className="w-12 h-12 border-4 border-white border-t-transparent rounded-full animate-spin"></div>
                  </div>
                )}
                {loginMethod === 'qr' && (
                  <Scanner
                    onScan={(result) => {
                      if (result && result.length > 0) {
                        handleScan(result[0].rawValue);
                      }
                    }}
                    components={{
                      finder: false,
                    }}
                  />
                )}
              </div>
              <div className="mt-6 p-4 bg-white/5 rounded-2xl border border-white/5 flex items-center justify-center gap-3">
                <div className="w-10 h-10 bg-indigo-500/20 rounded-full flex items-center justify-center">
                  <QrCode className="w-5 h-5 text-indigo-400 animate-pulse" />
                </div>
                <p className="text-slate-400 text-sm font-medium">
                  Scan your digital ID card to login
                </p>
              </div>
            </motion.div>
          )}
        </div>
      </motion.div>
    </div>
  );
}

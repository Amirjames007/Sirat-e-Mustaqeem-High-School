import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { LogOut, Calendar, DollarSign, AlertCircle, QrCode } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';

export default function UserDashboard() {
  const [user, setUser] = useState<any>(null);
  const [data, setData] = useState<any>(null);
  const [showQR, setShowQR] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    const token = localStorage.getItem('token');
    const userData = JSON.parse(localStorage.getItem('user') || '{}');
    if (!token || userData.role === 'principal') {
      navigate('/login');
      return;
    }
    
    // Fetch full user data to get the QR code
    const fetchUser = async () => {
      try {
        const res = await fetch('/api/users', {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (res.ok) {
          const users = await res.json();
          const currentUser = users.find((u: any) => u.id === userData.id);
          if (currentUser) {
            setUser(currentUser);
          } else {
            setUser(userData);
          }
        }
      } catch (err) {
        setUser(userData);
      }
    };

    fetchUser();
  }, [navigate]);

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    navigate('/login');
  };

  if (!user) return (
    <div className="min-h-screen bg-[#0f172a] flex flex-col items-center justify-center text-white">
      <div className="w-12 h-12 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin mb-4"></div>
      <p className="text-slate-400 font-medium animate-pulse">Loading profile...</p>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#020617] text-slate-300 font-sans p-4 md:p-8 overflow-x-hidden">
      <div className="max-w-4xl mx-auto">
        <header className="flex justify-between items-center mb-12 glass-card p-10 relative overflow-hidden">
          <div className="flex items-center gap-8 relative z-10">
            <div className="w-24 h-24 bg-indigo-500/20 rounded-3xl flex items-center justify-center border border-indigo-500/30 shadow-[0_10px_30px_rgba(79,70,229,0.2)]">
              <span className="text-4xl font-extrabold silver-text">{user.name.charAt(0)}</span>
            </div>
            <div>
              <h1 className="text-4xl font-extrabold text-white tracking-tighter">{user.name}</h1>
              <p className="text-indigo-400 font-bold uppercase text-xs tracking-[0.3em] mt-2 opacity-80">{user.role.replace('_', ' ')}</p>
            </div>
          </div>
          <div className="flex items-center gap-4 relative z-10">
            <button 
              onClick={() => setShowQR(true)}
              className="glass-button bg-white/5 hover:bg-white/10 p-5 rounded-[1.5rem]"
              title="View My QR ID"
            >
              <QrCode className="w-7 h-7" />
            </button>
            <button onClick={handleLogout} className="glass-button bg-red-600/20 hover:bg-red-600/40 text-red-400 p-5 rounded-[1.5rem] border-red-500/20">
              <LogOut className="w-7 h-7" />
            </button>
          </div>
        </header>

        {/* QR Code Modal */}
        <AnimatePresence>
          {showQR && (
            <div className="fixed inset-0 bg-black/80 backdrop-blur-xl flex items-center justify-center z-50 p-4">
              <motion.div 
                initial={{ scale: 0.9, opacity: 0, y: 20 }}
                animate={{ scale: 1, opacity: 1, y: 0 }}
                exit={{ scale: 0.9, opacity: 0, y: 20 }}
                className="glass-card p-10 max-w-sm w-full text-center relative overflow-hidden"
              >
                <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-indigo-500 to-transparent"></div>
                <h3 className="text-2xl font-bold silver-text mb-2">My Digital ID</h3>
                <p className="text-slate-400 mb-8 text-sm font-medium">Show this QR code to the scanner for attendance and transactions.</p>
                
                <div className="bg-white p-6 rounded-3xl inline-block mb-8 shadow-[0_0_30px_rgba(255,255,255,0.1)]">
                  <QRCodeSVG value={user.qr_code} size={200} />
                </div>
                
                <div className="text-left bg-black/20 p-5 rounded-2xl border border-white/5 mb-8">
                  <p className="text-[10px] text-slate-500 uppercase tracking-[0.2em] font-bold mb-2">Unique Identifier</p>
                  <p className="text-indigo-400 font-mono text-xs break-all leading-relaxed">{user.qr_code}</p>
                </div>

                <button 
                  onClick={() => setShowQR(false)}
                  className="glass-button w-full"
                >
                  Close ID Card
                </button>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
          <motion.div whileHover={{ y: -10 }} className="glass-card p-10 relative overflow-hidden group">
            <div className="absolute top-0 right-0 w-40 h-40 bg-emerald-500/10 rounded-bl-full transition-all group-hover:bg-emerald-500/20"></div>
            <div className="relative z-10">
              <div className="flex items-center gap-6 mb-10">
                <div className="p-5 bg-emerald-500/10 rounded-2xl text-emerald-400 border border-emerald-500/20 shadow-[0_0_20px_rgba(16,185,129,0.1)]">
                  <Calendar className="w-8 h-8" />
                </div>
                <h2 className="text-3xl font-extrabold text-white tracking-tight">Attendance</h2>
              </div>
              <div className="space-y-5">
                <div className="flex justify-between items-center p-6 bg-black/20 rounded-[1.5rem] border border-white/5">
                  <span className="text-slate-400 font-bold uppercase text-[10px] tracking-widest">Status Today</span>
                  <span className="px-5 py-2 bg-emerald-500/20 text-emerald-400 rounded-xl font-extrabold text-xs uppercase tracking-[0.2em] border border-emerald-500/30">Present</span>
                </div>
                <div className="flex justify-between items-center p-6 bg-black/20 rounded-[1.5rem] border border-white/5">
                  <span className="text-slate-400 font-bold uppercase text-[10px] tracking-widest">Total Present</span>
                  <span className="text-white font-extrabold text-2xl tracking-tight">45 Days</span>
                </div>
              </div>
            </div>
          </motion.div>

          <motion.div whileHover={{ y: -10 }} className="glass-card p-10 relative overflow-hidden group">
            <div className="absolute top-0 right-0 w-40 h-40 bg-blue-500/10 rounded-bl-full transition-all group-hover:bg-blue-500/20"></div>
            <div className="relative z-10">
              <div className="flex items-center gap-6 mb-10">
                <div className="p-5 bg-blue-500/10 rounded-2xl text-blue-400 border border-blue-500/20 shadow-[0_0_20px_rgba(59,130,246,0.1)]">
                  <DollarSign className="w-8 h-8" />
                </div>
                <h2 className="text-3xl font-extrabold text-white tracking-tight">Financials</h2>
              </div>
              <div className="space-y-5">
                <div className="flex justify-between items-center p-6 bg-black/20 rounded-[1.5rem] border border-white/5">
                  <span className="text-slate-400 font-bold uppercase text-[10px] tracking-widest">{user.role === 'student' ? 'Monthly Fee' : 'Fixed Salary'}</span>
                  <span className="text-white font-extrabold text-2xl tracking-tight">${user.role === 'student' ? (user.monthly_fee || 150) : (user.fixed_salary || 15000)}</span>
                </div>
                <div className="flex justify-between items-center p-6 bg-black/20 rounded-[1.5rem] border border-white/5">
                  <span className="text-slate-400 font-bold uppercase text-[10px] tracking-widest">Status</span>
                  <span className="px-5 py-2 bg-blue-500/20 text-blue-400 rounded-xl font-extrabold text-xs uppercase tracking-[0.2em] border border-blue-500/30">Paid</span>
                </div>
              </div>
            </div>
          </motion.div>
        </div>

        {/* Holiday Notice */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className="mt-10 glass-card-silver p-8 flex items-start gap-5 border-slate-400/10">
          <div className="p-3 bg-amber-500/20 rounded-xl border border-amber-500/30">
            <AlertCircle className="w-6 h-6 text-amber-500 shrink-0" />
          </div>
          <div>
            <h3 className="text-amber-500 font-bold text-xl mb-1 tracking-tight">Notice</h3>
            <p className="text-slate-400 leading-relaxed">School is operating normally today. Please ensure you scan your ID card at the entrance for automated attendance tracking.</p>
          </div>
        </motion.div>
      </div>
    </div>
  );
}

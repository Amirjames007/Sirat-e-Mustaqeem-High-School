import React, { useEffect, useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { Users, UserCheck, DollarSign, BookOpen, Settings, LogOut, Plus, QrCode, Menu, X, ScanLine, CreditCard } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { QRCodeSVG } from 'qrcode.react';
import { Scanner } from '@yudiel/react-qr-scanner';

const CLASSES = ['Playgroup', 'Nursery', 'Prep', '1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th', '9th', '10th'];

export default function Dashboard() {
  const [data, setData] = useState<any>(null);
  const [users, setUsers] = useState<any[]>([]);
  const [classAttendance, setClassAttendance] = useState<any[]>([]);
  const [feesStatus, setFeesStatus] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('overview');
  const [showAddUser, setShowAddUser] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [viewingQR, setViewingQR] = useState<any>(null);
  const [newUser, setNewUser] = useState({ role: 'student', name: '', class_name: 'Playgroup', monthly_fee: '', fixed_salary: '', withdrawal_pin: '', principal_pin: '' });
  const [generatedQR, setGeneratedQR] = useState<string | null>(null);
  
  // Scanner state
  const [scannedUser, setScannedUser] = useState<any>(null);
  const [scanError, setScanError] = useState('');
  const [isScanning, setIsScanning] = useState(false);
  const [transactionAmount, setTransactionAmount] = useState('');
  const [principalPin, setPrincipalPin] = useState('');
  const [withdrawalPin, setWithdrawalPin] = useState('');

  const navigate = useNavigate();

  useEffect(() => {
    const token = localStorage.getItem('token');
    const user = JSON.parse(localStorage.getItem('user') || '{}');
    if (!token || user.role !== 'principal') {
      navigate('/login');
      return;
    }

    fetchDashboardData();
    fetchUsers();
    fetchClassAttendance();
    fetchFeesStatus();
  }, [navigate]);

  useEffect(() => {
    if (activeTab !== 'scanner') {
      setScannedUser(null);
    }
  }, [activeTab]);

  const handleScan = async (qrCode: string) => {
    if (isScanning) return;
    setIsScanning(true);
    setScanError('');
    const token = localStorage.getItem('token');
    try {
      const res = await fetch(`/api/users/qr/${qrCode}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const userData = await res.json();
      if (res.ok) {
        setScannedUser(userData);
      } else {
        setScanError(userData.error || 'User not found');
        setTimeout(() => setIsScanning(false), 2000);
      }
    } catch (err) {
      setScanError('Failed to fetch user data');
      setTimeout(() => setIsScanning(false), 2000);
    }
  };

  const fetchDashboardData = async () => {
    const token = localStorage.getItem('token');
    try {
      const res = await fetch('/api/dashboard', {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        setData(await res.json());
      }
    } catch (error) {
      console.error("Failed to fetch dashboard data:", error);
    } finally {
      setLoading(false);
    }
  };

  const fetchUsers = async () => {
    const token = localStorage.getItem('token');
    try {
      const res = await fetch('/api/users', {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        setUsers(await res.json());
      }
    } catch (error) {
      console.error("Failed to fetch users:", error);
    }
  };

  const fetchClassAttendance = async () => {
    const token = localStorage.getItem('token');
    const res = await fetch('/api/attendance/class-wise', {
      headers: { Authorization: `Bearer ${token}` }
    });
    if (res.ok) {
      setClassAttendance(await res.json());
    }
  };

  const fetchFeesStatus = async () => {
    const token = localStorage.getItem('token');
    const res = await fetch('/api/fees-status', {
      headers: { Authorization: `Bearer ${token}` }
    });
    if (res.ok) {
      setFeesStatus(await res.json());
    }
  };

  const handleToggleSetting = async (type: 'student_attendance' | 'staff_attendance' | 'paper_fund') => {
    const token = localStorage.getItem('token');
    const newValue = data.settings[type] === 'true' ? 'false' : 'true';
    const res = await fetch('/api/settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ key: type, value: newValue })
    });
    if (res.ok) {
      fetchDashboardData();
    }
  };

  const handleAddUser = async (e: React.FormEvent) => {
    e.preventDefault();
    const token = localStorage.getItem('token');
    const res = await fetch('/api/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(newUser)
    });
    const result = await res.json();
    if (res.ok) {
      setGeneratedQR(result.qrCode);
      fetchUsers();
      fetchDashboardData();
      fetchClassAttendance();
    } else {
      alert(result.error);
    }
  };

  const handleTransaction = async (type: 'fee' | 'salary' | 'paper_fund') => {
    if (!scannedUser || !transactionAmount || !principalPin) return;
    
    if (type === 'salary' && !withdrawalPin) {
      alert('Withdrawal PIN is required for salary payment');
      return;
    }

    const token = localStorage.getItem('token');
    const res = await fetch(`/api/transactions/${type}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        user_id: scannedUser.id,
        amount: parseFloat(transactionAmount),
        principal_pin: principalPin,
        withdrawal_pin: withdrawalPin
      })
    });
    
    const result = await res.json();
    if (res.ok) {
      alert('Transaction successful!');
      setTransactionAmount('');
      setPrincipalPin('');
      setWithdrawalPin('');
      handleScan(scannedUser.qr_code); // Refresh user data
      fetchDashboardData();
    } else {
      alert(result.error);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    navigate('/login');
  };

  if (loading && !data) return (
    <div className="min-h-screen bg-slate-900 flex flex-col items-center justify-center text-white">
      <div className="w-16 h-16 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin mb-4"></div>
      <p className="text-slate-400 font-medium animate-pulse">Loading dashboard data...</p>
    </div>
  );

  // If data is null but loading is false (error state or empty state), provide a fallback
  if (!data) return (
    <div className="min-h-screen bg-slate-900 flex flex-col items-center justify-center text-white">
      <p className="text-red-400 font-medium">Failed to load dashboard data. Please refresh.</p>
      <button onClick={() => window.location.reload()} className="mt-4 px-4 py-2 bg-indigo-600 rounded-lg hover:bg-indigo-700">Refresh</button>
    </div>
  );

  const attendanceData = [
    { name: 'Students', present: data.studentsPresent, absent: data.totalStudents - data.studentsPresent },
    { name: 'Staff', present: data.staffPresent, absent: data.totalStaff - data.staffPresent },
  ];

  const financeData = [
    { name: 'Fees Collected', value: data.feesCollected },
    { name: 'Salaries Paid', value: data.salariesPaid },
    { name: 'Paper Fund', value: data.paperFundCollected },
  ];
  const COLORS = ['#10b981', '#ef4444', '#3b82f6'];

  const unpaidFees = Math.max(0, data.totalExpectedFees - data.feesCollected);
  const unpaidPaperFund = Math.max(0, data.expectedPaperFund - data.paperFundCollected);

  return (
    <div className="min-h-screen bg-[#0f172a] text-slate-300 font-sans flex overflow-hidden">
      {/* Mobile Sidebar Overlay */}
      <AnimatePresence>
        {sidebarOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSidebarOpen(false)}
            className="fixed inset-0 bg-black/60 z-40 lg:hidden backdrop-blur-sm"
          />
        )}
      </AnimatePresence>

      {/* Sidebar */}
      <motion.aside
        className={`fixed lg:static inset-y-0 left-0 z-50 w-72 glass-card-silver border-r border-white/5 flex flex-col transform transition-transform duration-300 ease-in-out ${sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}
      >
        <div className="p-8 border-b border-white/5 flex justify-between items-center">
          <div>
            <h2 className="text-2xl font-bold silver-text tracking-tighter">Sirat-e-Mustaqeem</h2>
            <p className="text-[10px] text-slate-400 mt-1 uppercase tracking-[0.3em] font-bold opacity-70">Principal Portal</p>
          </div>
          <button onClick={() => setSidebarOpen(false)} className="lg:hidden text-slate-400 hover:text-white p-2 hover:bg-white/5 rounded-xl transition-colors">
            <X className="w-6 h-6" />
          </button>
        </div>
        <nav className="flex-1 p-6 space-y-3 overflow-y-auto custom-scrollbar">
          {[
            { id: 'overview', icon: <BookOpen className="w-5 h-5" />, label: 'Overview' },
            { id: 'scanner', icon: <ScanLine className="w-5 h-5" />, label: 'Scanner & Finance' },
            { id: 'users', icon: <Users className="w-5 h-5" />, label: 'Enrollment' },
            { id: 'class_attendance', icon: <UserCheck className="w-5 h-5" />, label: 'Classwise Attendance' },
            { id: 'fees_status', icon: <DollarSign className="w-5 h-5" />, label: 'Fees Paid/Unpaid' },
          ].map((item) => (
            <button
              key={item.id}
              onClick={() => { setActiveTab(item.id); setSidebarOpen(false); }}
              className={`w-full flex items-center gap-4 px-5 py-4 rounded-2xl transition-all duration-500 group ${activeTab === item.id ? 'bg-indigo-600/20 text-indigo-400 border border-indigo-500/30 shadow-[0_0_20px_rgba(99,102,241,0.15)]' : 'hover:bg-white/5 text-slate-400 hover:text-white'}`}
            >
              <div className={`transition-transform duration-500 ${activeTab === item.id ? 'scale-110' : 'group-hover:scale-110'}`}>
                {item.icon}
              </div>
              <span className="font-bold text-sm tracking-wide">{item.label}</span>
            </button>
          ))}
        </nav>
        <div className="p-6 border-t border-white/5">
          <button onClick={handleLogout} className="w-full flex items-center gap-4 px-5 py-4 rounded-2xl text-red-400 hover:bg-red-500/10 transition-all duration-300 group">
            <LogOut className="w-5 h-5 group-hover:-translate-x-1 transition-transform" />
            <span className="font-bold text-sm tracking-wide">Logout</span>
          </button>
        </div>
      </motion.aside>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto w-full">
        <header className="p-6 lg:p-10 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-6 bg-black/40 backdrop-blur-[40px] sticky top-0 z-30 border-b border-white/5">
          <div className="flex items-center gap-6">
            <button onClick={() => setSidebarOpen(true)} className="lg:hidden text-slate-400 hover:text-white p-3 bg-white/5 rounded-2xl border border-white/5">
              <Menu className="w-6 h-6" />
            </button>
            <div>
              <h1 className="text-3xl lg:text-4xl font-extrabold text-white tracking-tighter capitalize">
                {activeTab.replace('_', ' ')}
              </h1>
              <p className="text-slate-400 mt-1 text-sm font-medium opacity-60">Welcome back, Principal.</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-3">
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => handleToggleSetting('student_attendance')}
              className={`px-5 py-2.5 rounded-2xl text-[10px] font-bold uppercase tracking-widest flex items-center gap-3 transition-all duration-500 border ${data.settings.student_attendance === 'true' ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30 shadow-[0_0_20px_rgba(16,185,129,0.1)]' : 'bg-red-500/10 text-red-400 border-red-500/30'}`}
            >
              <UserCheck className="w-4 h-4" />
              Student Att: {data.settings.student_attendance === 'true' ? 'ON' : 'OFF'}
            </motion.button>
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => handleToggleSetting('staff_attendance')}
              className={`px-5 py-2.5 rounded-2xl text-[10px] font-bold uppercase tracking-widest flex items-center gap-3 transition-all duration-500 border ${data.settings.staff_attendance === 'true' ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30 shadow-[0_0_20px_rgba(16,185,129,0.1)]' : 'bg-red-500/10 text-red-400 border-red-500/30'}`}
            >
              <Users className="w-4 h-4" />
              Staff Att: {data.settings.staff_attendance === 'true' ? 'ON' : 'OFF'}
            </motion.button>
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => handleToggleSetting('paper_fund')}
              className={`px-5 py-2.5 rounded-2xl text-[10px] font-bold uppercase tracking-widest flex items-center gap-3 transition-all duration-500 border ${data.settings.paper_fund === 'true' ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30 shadow-[0_0_20px_rgba(16,185,129,0.1)]' : 'bg-red-500/10 text-red-400 border-red-500/30'}`}
            >
              <BookOpen className="w-4 h-4" />
              Paper Fund: {data.settings.paper_fund === 'true' ? 'ON' : 'OFF'}
            </motion.button>
          </div>
        </header>

        <div className="p-4 lg:p-8">
          {activeTab === 'overview' && (
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-8">
              {/* Stats Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 lg:gap-6">
                <motion.div whileHover={{ y: -10 }} className="glass-card p-8 relative overflow-hidden group">
                  <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-500/10 rounded-bl-full transition-all group-hover:bg-indigo-500/20"></div>
                  <div className="flex items-center justify-between mb-6">
                    <div className="p-4 rounded-2xl bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 shadow-[0_0_20px_rgba(99,102,241,0.1)]"><Users className="w-8 h-8" /></div>
                  </div>
                  <h3 className="text-4xl font-extrabold text-white mb-2 tracking-tighter">{data.totalStudents}</h3>
                  <p className="text-[10px] text-slate-400 font-bold uppercase tracking-[0.2em] mb-4 opacity-70">Total Students</p>
                  <div className="flex gap-3 text-[10px] font-bold uppercase tracking-widest">
                    <span className="text-emerald-400 bg-emerald-400/10 px-3 py-1.5 rounded-xl border border-emerald-500/20">Present: {data.studentsPresent}</span>
                    <span className="text-red-400 bg-red-400/10 px-3 py-1.5 rounded-xl border border-red-500/20">Absent: {data.totalStudents - data.studentsPresent}</span>
                  </div>
                </motion.div>

                <motion.div whileHover={{ y: -10 }} className="glass-card p-8 relative overflow-hidden group">
                  <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-500/10 rounded-bl-full transition-all group-hover:bg-emerald-500/20"></div>
                  <div className="flex items-center justify-between mb-6">
                    <div className="p-4 rounded-2xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 shadow-[0_0_20px_rgba(16,185,129,0.1)]"><UserCheck className="w-8 h-8" /></div>
                  </div>
                  <h3 className="text-4xl font-extrabold text-white mb-2 tracking-tighter">{data.totalStaff}</h3>
                  <p className="text-[10px] text-slate-400 font-bold uppercase tracking-[0.2em] mb-4 opacity-70">Total Staff</p>
                  <div className="flex gap-3 text-[10px] font-bold uppercase tracking-widest">
                    <span className="text-emerald-400 bg-emerald-400/10 px-3 py-1.5 rounded-xl border border-emerald-500/20">Present: {data.staffPresent}</span>
                    <span className="text-red-400 bg-red-400/10 px-3 py-1.5 rounded-xl border border-red-500/20">Absent: {data.totalStaff - data.staffPresent}</span>
                  </div>
                </motion.div>

                <motion.div whileHover={{ y: -10 }} className="glass-card p-8 relative overflow-hidden group">
                  <div className="absolute top-0 right-0 w-32 h-32 bg-blue-500/10 rounded-bl-full transition-all group-hover:bg-blue-500/20"></div>
                  <div className="flex items-center justify-between mb-6">
                    <div className="p-4 rounded-2xl bg-blue-500/10 text-blue-400 border border-blue-500/20 shadow-[0_0_20px_rgba(59,130,246,0.1)]"><DollarSign className="w-8 h-8" /></div>
                  </div>
                  <h3 className="text-4xl font-extrabold text-white mb-2 tracking-tighter">${data.totalExpectedFees}</h3>
                  <p className="text-[10px] text-slate-400 font-bold uppercase tracking-[0.2em] mb-4 opacity-70">Expected Fees</p>
                  <div className="flex gap-3 text-[10px] font-bold uppercase tracking-widest">
                    <span className="text-emerald-400 bg-emerald-400/10 px-3 py-1.5 rounded-xl border border-emerald-500/20">Paid: ${data.feesCollected}</span>
                    <span className="text-red-400 bg-red-400/10 px-3 py-1.5 rounded-xl border border-red-500/20">Unpaid: ${unpaidFees}</span>
                  </div>
                </motion.div>

                <motion.div whileHover={{ y: -10 }} className="glass-card p-8 relative overflow-hidden group">
                  <div className="absolute top-0 right-0 w-32 h-32 bg-amber-500/10 rounded-bl-full transition-all group-hover:bg-amber-500/20"></div>
                  <div className="flex items-center justify-between mb-6">
                    <div className="p-4 rounded-2xl bg-amber-500/10 text-amber-400 border border-amber-500/20 shadow-[0_0_20px_rgba(245,158,11,0.1)]"><BookOpen className="w-8 h-8" /></div>
                  </div>
                  <h3 className="text-4xl font-extrabold text-white mb-2 tracking-tighter">${data.expectedPaperFund}</h3>
                  <p className="text-[10px] text-slate-400 font-bold uppercase tracking-[0.2em] mb-4 opacity-70">Expected Paper Fund</p>
                  <div className="flex gap-3 text-[10px] font-bold uppercase tracking-widest">
                    <span className="text-emerald-400 bg-emerald-400/10 px-3 py-1.5 rounded-xl border border-emerald-500/20">Paid: ${data.paperFundCollected}</span>
                    <span className="text-red-400 bg-red-400/10 px-3 py-1.5 rounded-xl border border-red-500/20">Unpaid: ${unpaidPaperFund}</span>
                  </div>
                </motion.div>
              </div>

              {/* Charts */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="glass-card p-8">
                  <h3 className="text-lg font-bold text-white mb-8 flex items-center gap-2">
                    <UserCheck className="w-5 h-5 text-emerald-400" /> Today's Attendance
                  </h3>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={attendanceData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
                        <XAxis dataKey="name" stroke="#94a3b8" fontSize={12} tickLine={false} axisLine={false} />
                        <YAxis stroke="#94a3b8" fontSize={12} tickLine={false} axisLine={false} />
                        <Tooltip 
                          contentStyle={{ backgroundColor: 'rgba(15, 23, 42, 0.9)', borderColor: 'rgba(255,255,255,0.1)', borderRadius: '12px', backdropFilter: 'blur(10px)' }} 
                          cursor={{fill: 'rgba(255,255,255,0.05)'}} 
                        />
                        <Bar dataKey="present" fill="#10b981" radius={[6, 6, 0, 0]} name="Present" barSize={40} />
                        <Bar dataKey="absent" fill="#ef4444" radius={[6, 6, 0, 0]} name="Absent" barSize={40} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
                <div className="glass-card p-8">
                  <h3 className="text-lg font-bold text-white mb-8 flex items-center gap-2">
                    <DollarSign className="w-5 h-5 text-blue-400" /> Financial Overview
                  </h3>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie data={financeData} cx="50%" cy="50%" innerRadius={70} outerRadius={90} paddingAngle={8} dataKey="value" stroke="none">
                          {financeData.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip contentStyle={{ backgroundColor: 'rgba(15, 23, 42, 0.9)', borderColor: 'rgba(255,255,255,0.1)', borderRadius: '12px', backdropFilter: 'blur(10px)' }} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="flex justify-center gap-8 mt-6">
                    {financeData.map((entry, index) => (
                      <div key={index} className="flex items-center gap-2">
                        <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: COLORS[index] }}></div>
                        <span className="text-xs font-bold text-slate-400 uppercase tracking-widest">{entry.name}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Paper Fund Settings */}
              <div className="glass-card p-8">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-8">
                  <div>
                    <h3 className="text-xl font-bold text-white flex items-center gap-2">
                      <Settings className="w-6 h-6 text-indigo-400" /> System Configuration
                    </h3>
                    <p className="text-xs text-slate-400 mt-1">Manage paper fund rates and system data</p>
                  </div>
                  <button 
                    onClick={async () => {
                      if (!confirm('This will populate the database with 130 students (10 per class) and 15 staff members with random attendance and payments. Proceed?')) return;
                      const token = localStorage.getItem('token');
                      const res = await fetch('/api/seed-data', {
                        method: 'POST',
                        headers: { Authorization: `Bearer ${token}` }
                      });
                      const result = await res.json();
                      if (res.ok) {
                        alert(result.message || 'Database seeded successfully!');
                        fetchDashboardData();
                        fetchUsers();
                        fetchClassAttendance();
                        fetchFeesStatus();
                      }
                    }}
                    className="glass-button bg-emerald-600/80 hover:bg-emerald-500 text-xs py-2 px-4 flex items-center gap-2 group"
                  >
                    <Plus className="w-4 h-4 group-hover:rotate-90 transition-transform" />
                    Seed Sample Data
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">Playgroup - 1st</label>
                    <div className="flex gap-2">
                      <input 
                        type="number" 
                        defaultValue={data.settings.paper_fund_amount_general || 50}
                        id="pf-general"
                        className="glass-input w-full py-2 text-sm" 
                      />
                      <button 
                        onClick={async () => {
                          const val = (document.getElementById('pf-general') as HTMLInputElement).value;
                          const token = localStorage.getItem('token');
                          await fetch('/api/settings', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
                            body: JSON.stringify({ key: 'paper_fund_amount_general', value: val })
                          });
                          fetchDashboardData();
                        }}
                        className="bg-indigo-600 hover:bg-indigo-500 text-white px-3 py-2 rounded-xl text-xs font-bold transition-all"
                      >
                        Save
                      </button>
                    </div>
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">2nd - 5th Grade</label>
                    <div className="flex gap-2">
                      <input 
                        type="number" 
                        defaultValue={data.settings.paper_fund_amount_2_5 || 60}
                        id="pf-25"
                        className="glass-input w-full py-2 text-sm" 
                      />
                      <button 
                        onClick={async () => {
                          const val = (document.getElementById('pf-25') as HTMLInputElement).value;
                          const token = localStorage.getItem('token');
                          await fetch('/api/settings', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
                            body: JSON.stringify({ key: 'paper_fund_amount_2_5', value: val })
                          });
                          fetchDashboardData();
                        }}
                        className="bg-indigo-600 hover:bg-indigo-500 text-white px-3 py-2 rounded-xl text-xs font-bold transition-all"
                      >
                        Save
                      </button>
                    </div>
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">6th - 8th Grade</label>
                    <div className="flex gap-2">
                      <input 
                        type="number" 
                        defaultValue={data.settings.paper_fund_amount_6_8 || 80}
                        id="pf-68"
                        className="glass-input w-full py-2 text-sm" 
                      />
                      <button 
                        onClick={async () => {
                          const val = (document.getElementById('pf-68') as HTMLInputElement).value;
                          const token = localStorage.getItem('token');
                          await fetch('/api/settings', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
                            body: JSON.stringify({ key: 'paper_fund_amount_6_8', value: val })
                          });
                          fetchDashboardData();
                        }}
                        className="bg-indigo-600 hover:bg-indigo-500 text-white px-3 py-2 rounded-xl text-xs font-bold transition-all"
                      >
                        Save
                      </button>
                    </div>
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">9th - 10th Grade</label>
                    <div className="flex gap-2">
                      <input 
                        type="number" 
                        defaultValue={data.settings.paper_fund_amount_9_10 || 100}
                        id="pf-910"
                        className="glass-input w-full py-2 text-sm" 
                      />
                      <button 
                        onClick={async () => {
                          const val = (document.getElementById('pf-910') as HTMLInputElement).value;
                          const token = localStorage.getItem('token');
                          await fetch('/api/settings', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
                            body: JSON.stringify({ key: 'paper_fund_amount_9_10', value: val })
                          });
                          fetchDashboardData();
                        }}
                        className="bg-indigo-600 hover:bg-indigo-500 text-white px-3 py-2 rounded-xl text-xs font-bold transition-all"
                      >
                        Save
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {activeTab === 'scanner' && (
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              <div className="bg-slate-800 p-6 rounded-2xl border border-slate-700 shadow-lg">
                <h2 className="text-xl font-bold text-white mb-4 flex items-center gap-2">
                  <ScanLine className="w-5 h-5 text-indigo-400" /> Scan ID Card
                </h2>
                {!scannedUser ? (
                  <>
                    <div className="overflow-hidden rounded-xl border-2 border-indigo-500/50 bg-slate-900 shadow-inner min-h-[300px] flex items-center justify-center relative">
                      {isScanning && (
                        <div className="absolute inset-0 bg-indigo-600/20 flex items-center justify-center z-10 backdrop-blur-[2px]">
                          <div className="w-12 h-12 border-4 border-white border-t-transparent rounded-full animate-spin"></div>
                        </div>
                      )}
                      {activeTab === 'scanner' && (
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
                    {scanError && <p className="text-red-400 mt-4 text-center">{scanError}</p>}
                  </>
                ) : (
                  <div className="text-center py-8">
                    <div className="w-20 h-20 bg-indigo-500/20 rounded-full flex items-center justify-center border-2 border-indigo-500/50 mx-auto mb-4">
                      <span className="text-3xl font-bold text-indigo-400">{scannedUser.name.charAt(0)}</span>
                    </div>
                    <h3 className="text-2xl font-bold text-white">{scannedUser.name}</h3>
                    <p className="text-indigo-400 font-medium capitalize mb-2">{scannedUser.role.replace('_', ' ')} {scannedUser.class_name ? `- ${scannedUser.class_name}` : ''}</p>
                    
                    <div className="flex flex-col gap-2 mt-4 max-w-[200px] mx-auto">
                      <button 
                        onClick={async () => {
                          const token = localStorage.getItem('token');
                          const res = await fetch('/api/attendance', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
                            body: JSON.stringify({ user_id: scannedUser.id, status: 'present' })
                          });
                          if (res.ok) {
                            alert('Attendance marked: Present');
                            handleScan(scannedUser.qr_code);
                            fetchDashboardData();
                          } else {
                            const err = await res.json();
                            alert(err.error || 'Failed to mark attendance');
                          }
                        }}
                        className="bg-emerald-600 hover:bg-emerald-700 text-white font-medium py-2 px-4 rounded-lg transition-colors flex items-center justify-center gap-2"
                      >
                        <UserCheck className="w-4 h-4" /> Mark Present
                      </button>
                      <button onClick={() => { setScannedUser(null); setIsScanning(false); }} className="text-slate-400 hover:text-white underline text-sm">Scan Another Card</button>
                    </div>
                  </div>
                )}
              </div>

              {scannedUser && (
                <div className="bg-slate-800 p-6 rounded-2xl border border-slate-700 shadow-lg space-y-6">
                  <h2 className="text-xl font-bold text-white border-b border-slate-700 pb-4">User Dashboard</h2>
                  
                  <div className="grid grid-cols-2 gap-4">
                    <div className="bg-slate-900 p-4 rounded-xl border border-slate-700">
                      <p className="text-sm text-slate-400 mb-1">Attendance Today</p>
                      <p className={`font-bold ${scannedUser.attendanceToday === 'present' ? 'text-emerald-400' : scannedUser.attendanceToday === 'absent' ? 'text-red-400' : 'text-slate-300'}`}>
                        {scannedUser.attendanceToday}
                      </p>
                    </div>
                    {scannedUser.role === 'student' ? (
                      <>
                        <div className="bg-slate-900 p-4 rounded-xl border border-slate-700">
                          <p className="text-sm text-slate-400 mb-1">Monthly Fee</p>
                          <p className="font-bold text-white">${scannedUser.monthly_fee}</p>
                        </div>
                        <div className="bg-slate-900 p-4 rounded-xl border border-slate-700">
                          <p className="text-sm text-slate-400 mb-1">Fee Paid This Month</p>
                          <p className="font-bold text-emerald-400">${scannedUser.feePaidThisMonth}</p>
                        </div>
                        <div className="bg-slate-900 p-4 rounded-xl border border-slate-700">
                          <p className="text-sm text-slate-400 mb-1">Paper Fund Paid</p>
                          <p className="font-bold text-blue-400">${scannedUser.paperFundPaid}</p>
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="bg-slate-900 p-4 rounded-xl border border-slate-700">
                          <p className="text-sm text-slate-400 mb-1">Fixed Salary</p>
                          <p className="font-bold text-white">${scannedUser.fixed_salary}</p>
                        </div>
                        <div className="bg-slate-900 p-4 rounded-xl border border-slate-700">
                          <p className="text-sm text-slate-400 mb-1">Salary Paid This Month</p>
                          <p className="font-bold text-emerald-400">${scannedUser.salaryPaidThisMonth}</p>
                        </div>
                      </>
                    )}
                  </div>

                  <div className="pt-6 border-t border-slate-700">
                    <h3 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
                      <CreditCard className="w-5 h-5 text-indigo-400" /> Process Transaction
                    </h3>
                    <div className="space-y-4">
                      <div>
                        <label className="block text-sm font-medium text-slate-300 mb-1">Amount ($)</label>
                        <input type="number" value={transactionAmount} onChange={(e) => setTransactionAmount(e.target.value)} className="w-full bg-slate-900 border border-slate-700 rounded-lg py-2 px-4 text-white focus:ring-2 focus:ring-indigo-500 outline-none" placeholder="0.00" />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-slate-300 mb-1">Principal Security PIN</label>
                        <input type="password" value={principalPin} onChange={(e) => setPrincipalPin(e.target.value)} className="w-full bg-slate-900 border border-slate-700 rounded-lg py-2 px-4 text-white focus:ring-2 focus:ring-red-500 outline-none" placeholder="••••" />
                      </div>
                      
                      {scannedUser.role !== 'student' && (
                        <div>
                          <label className="block text-sm font-medium text-slate-300 mb-1">Staff Withdrawal PIN</label>
                          <input type="password" value={withdrawalPin} onChange={(e) => setWithdrawalPin(e.target.value)} className="w-full bg-slate-900 border border-slate-700 rounded-lg py-2 px-4 text-white focus:ring-2 focus:ring-amber-500 outline-none" placeholder="••••" />
                        </div>
                      )}

                      <div className="flex gap-4 pt-2">
                        {scannedUser.role === 'student' ? (
                          <>
                            <button onClick={() => handleTransaction('fee')} className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white font-medium py-2 px-4 rounded-lg transition-colors">
                              Submit Fee
                            </button>
                            <button onClick={() => handleTransaction('paper_fund')} className="flex-1 bg-blue-600 hover:bg-blue-700 text-white font-medium py-2 px-4 rounded-lg transition-colors">
                              Submit Paper Fund
                            </button>
                          </>
                        ) : (
                          <button onClick={() => handleTransaction('salary')} className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-medium py-2 px-4 rounded-lg transition-colors">
                            Pay Salary
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </motion.div>
          )}

          {activeTab === 'class_attendance' && (
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
              <h2 className="text-2xl font-bold text-white mb-6">Class-wise Attendance Today</h2>
              
              {[
                { title: 'Group 1 (Playgroup to 1st)', classes: ['Playgroup', 'Nursery', 'Prep', '1st'] },
                { title: 'Group 2 (2nd to 5th)', classes: ['2nd', '3rd', '4th', '5th'] },
                { title: 'Group 3 (6th to 8th)', classes: ['6th', '7th', '8th'] },
                { title: 'Group 4 (9th & 10th)', classes: ['9th', '10th'] }
              ].map(group => {
                const groupData = classAttendance.filter(c => group.classes.includes(c.className));
                if (groupData.length === 0) return null;
                
                return (
                  <div key={group.title} className="mb-8">
                    <h3 className="text-xl font-bold text-indigo-400 mb-4 border-b border-slate-700 pb-2">{group.title}</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                      {groupData.map((cls, i) => (
                        <div key={i} className="bg-slate-800 p-6 rounded-2xl border border-slate-700 shadow-lg">
                          <h4 className="text-lg font-bold text-white mb-4">{cls.className}</h4>
                          <div className="space-y-3">
                            <div className="flex justify-between items-center">
                              <span className="text-slate-400">Total Students</span>
                              <span className="font-bold text-white">{cls.total}</span>
                            </div>
                            <div className="flex justify-between items-center">
                              <span className="text-slate-400">Present</span>
                              <span className="font-bold text-emerald-400 bg-emerald-400/10 px-2 py-0.5 rounded">{cls.present}</span>
                            </div>
                            <div className="flex justify-between items-center">
                              <span className="text-slate-400">Absent</span>
                              <span className="font-bold text-red-400 bg-red-400/10 px-2 py-0.5 rounded">{cls.absent}</span>
                            </div>
                          </div>
                          <div className="mt-4 w-full bg-slate-900 rounded-full h-2 overflow-hidden">
                            <div className="bg-emerald-500 h-full" style={{ width: `${cls.total > 0 ? (cls.present / cls.total) * 100 : 0}%` }}></div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}

              {classAttendance.length === 0 && (
                <p className="text-slate-400">No class data available.</p>
              )}
            </motion.div>
          )}

          {activeTab === 'users' && (
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
                <h2 className="text-2xl font-bold text-white">Manage Users</h2>
                <button onClick={() => setShowAddUser(true)} className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg font-medium flex items-center gap-2 transition-colors">
                  <Plus className="w-5 h-5" /> Add User
                </button>
              </div>

              <div className="bg-slate-800 rounded-2xl border border-slate-700 overflow-x-auto shadow-lg">
                <table className="w-full text-left border-collapse min-w-[600px]">
                  <thead>
                    <tr className="bg-slate-900/50 border-b border-slate-700">
                      <th className="p-4 font-semibold text-slate-300">Name</th>
                      <th className="p-4 font-semibold text-slate-300">Role & Class</th>
                      <th className="p-4 font-semibold text-slate-300">Financials</th>
                      <th className="p-4 font-semibold text-slate-300">Joined</th>
                      <th className="p-4 font-semibold text-slate-300">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.map((user) => (
                      <tr key={user.id} className="border-b border-slate-700/50 hover:bg-slate-700/20 transition-colors">
                        <td className="p-4 font-medium text-white">{user.name}</td>
                        <td className="p-4">
                          <div className="flex items-center gap-2">
                            <span className={`px-2 py-1 rounded-md text-xs font-medium capitalize ${user.role === 'student' ? 'bg-blue-500/20 text-blue-400' : 'bg-emerald-500/20 text-emerald-400'}`}>
                              {user.role.replace('_', ' ')}
                            </span>
                            {user.class_name && <span className="text-xs text-slate-400">{user.class_name}</span>}
                          </div>
                        </td>
                        <td className="p-4 text-sm text-slate-300">
                          {user.role === 'student' ? `Fee: $${user.monthly_fee}` : `Salary: $${user.fixed_salary}`}
                        </td>
                        <td className="p-4 text-sm text-slate-400">{new Date(user.created_at).toLocaleDateString()}</td>
                        <td className="p-4">
                          <button 
                            onClick={() => setViewingQR(user)}
                            className="p-2 bg-slate-700 hover:bg-slate-600 rounded-lg text-slate-300 transition-colors"
                            title="View QR Code"
                          >
                            <QrCode className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </motion.div>
          )}

          {activeTab === 'fees_status' && (
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
              <h2 className="text-2xl font-bold text-white mb-6">Fees Paid/Unpaid Status</h2>
              <div className="bg-slate-800 rounded-2xl border border-slate-700 overflow-x-auto shadow-lg">
                <table className="w-full text-left border-collapse min-w-[600px]">
                  <thead>
                    <tr className="bg-slate-900/50 border-b border-slate-700">
                      <th className="p-4 font-semibold text-slate-300">Student Name</th>
                      <th className="p-4 font-semibold text-slate-300">Class</th>
                      <th className="p-4 font-semibold text-slate-300">Monthly Fee</th>
                      <th className="p-4 font-semibold text-slate-300">Paid This Month</th>
                      <th className="p-4 font-semibold text-slate-300">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {feesStatus.map((student) => (
                      <tr key={student.id} className="border-b border-slate-700/50 hover:bg-slate-700/20 transition-colors">
                        <td className="p-4 font-medium text-white">{student.name}</td>
                        <td className="p-4 text-sm text-slate-400">{student.className}</td>
                        <td className="p-4 text-sm text-slate-300">${student.monthlyFee}</td>
                        <td className="p-4 text-sm text-slate-300">${student.paidThisMonth}</td>
                        <td className="p-4">
                          <span className={`px-2 py-1 rounded-md text-xs font-medium ${student.status === 'Paid' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-red-500/20 text-red-400'}`}>
                            {student.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                    {feesStatus.length === 0 && (
                      <tr>
                        <td colSpan={5} className="p-4 text-center text-slate-400">No fee data available.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </motion.div>
          )}

          {/* View QR Modal */}
          <AnimatePresence>
            {viewingQR && (
              <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
                <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }} className="bg-slate-800 p-8 rounded-2xl shadow-2xl w-full max-w-sm border border-slate-700 text-center relative">
                  <button onClick={() => setViewingQR(null)} className="absolute top-4 right-4 text-slate-400 hover:text-white">
                    <X className="w-5 h-5" />
                  </button>
                  <h3 className="text-xl font-bold text-white mb-2">{viewingQR.name}'s ID</h3>
                  <p className="text-slate-400 mb-6 text-sm capitalize">{viewingQR.role.replace('_', ' ')} ID Card QR</p>
                  <div className="bg-white p-4 rounded-xl inline-block mb-6">
                    <QRCodeSVG value={viewingQR.qr_code} size={200} />
                  </div>
                  <button onClick={() => setViewingQR(null)} className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-medium py-2 px-4 rounded-lg transition-colors">
                    Done
                  </button>
                </motion.div>
              </div>
            )}
          </AnimatePresence>

          {/* Add User Modal */}
          <AnimatePresence>
            {showAddUser && (
              <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4 overflow-y-auto">
                <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }} className="bg-slate-800 p-6 sm:p-8 rounded-2xl shadow-2xl w-full max-w-md border border-slate-700 relative my-8">
                  <button onClick={() => { setShowAddUser(false); setGeneratedQR(null); }} className="absolute top-4 right-4 text-slate-400 hover:text-white">
                    <X className="w-5 h-5" />
                  </button>
                  
                  {!generatedQR ? (
                    <>
                      <h3 className="text-2xl font-bold text-white mb-6">Enroll New User</h3>
                      <form onSubmit={handleAddUser} className="space-y-4">
                        <div>
                          <label className="block text-sm font-medium text-slate-300 mb-1">Role</label>
                          <select value={newUser.role} onChange={(e) => setNewUser({...newUser, role: e.target.value})} className="w-full bg-slate-900 border border-slate-700 rounded-lg py-2 px-4 text-white focus:ring-2 focus:ring-indigo-500 outline-none">
                            <option value="student">Student</option>
                            <option value="teacher">Teacher</option>
                            <option value="gate_keeper">Gate Keeper</option>
                            <option value="cleaner">Cleaner</option>
                          </select>
                        </div>
                        
                        <div>
                          <label className="block text-sm font-medium text-slate-300 mb-1">Full Name</label>
                          <input type="text" required value={newUser.name} onChange={(e) => setNewUser({...newUser, name: e.target.value})} className="w-full bg-slate-900 border border-slate-700 rounded-lg py-2 px-4 text-white focus:ring-2 focus:ring-indigo-500 outline-none" />
                        </div>

                        {newUser.role === 'student' && (
                          <div>
                            <label className="block text-sm font-medium text-slate-300 mb-1">Class</label>
                            <select value={newUser.class_name} onChange={(e) => setNewUser({...newUser, class_name: e.target.value})} className="w-full bg-slate-900 border border-slate-700 rounded-lg py-2 px-4 text-white focus:ring-2 focus:ring-indigo-500 outline-none">
                              {CLASSES.map(c => <option key={c} value={c}>{c}</option>)}
                            </select>
                          </div>
                        )}
                        
                        {newUser.role === 'student' ? (
                          <div>
                            <label className="block text-sm font-medium text-slate-300 mb-1">Monthly Fee ($)</label>
                            <input type="number" required value={newUser.monthly_fee} onChange={(e) => setNewUser({...newUser, monthly_fee: e.target.value})} className="w-full bg-slate-900 border border-slate-700 rounded-lg py-2 px-4 text-white focus:ring-2 focus:ring-indigo-500 outline-none" />
                          </div>
                        ) : (
                          <>
                            <div>
                              <label className="block text-sm font-medium text-slate-300 mb-1">Fixed Salary ($)</label>
                              <input type="number" required value={newUser.fixed_salary} onChange={(e) => setNewUser({...newUser, fixed_salary: e.target.value})} className="w-full bg-slate-900 border border-slate-700 rounded-lg py-2 px-4 text-white focus:ring-2 focus:ring-indigo-500 outline-none" />
                            </div>
                            <div>
                              <label className="block text-sm font-medium text-slate-300 mb-1">Staff Withdrawal PIN</label>
                              <input type="password" required value={newUser.withdrawal_pin} onChange={(e) => setNewUser({...newUser, withdrawal_pin: e.target.value})} className="w-full bg-slate-900 border border-slate-700 rounded-lg py-2 px-4 text-white focus:ring-2 focus:ring-indigo-500 outline-none" />
                            </div>
                          </>
                        )}
                        
                        <div className="pt-4 border-t border-slate-700 mt-4">
                          <label className="block text-sm font-medium text-slate-300 mb-1">Principal Security PIN (to confirm)</label>
                          <input type="password" required value={newUser.principal_pin} onChange={(e) => setNewUser({...newUser, principal_pin: e.target.value})} className="w-full bg-slate-900 border border-slate-700 rounded-lg py-2 px-4 text-white focus:ring-2 focus:ring-red-500 outline-none" />
                        </div>

                        <button type="submit" className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-medium py-2 px-4 rounded-lg transition-colors mt-6">
                          Enroll User
                        </button>
                      </form>
                    </>
                  ) : (
                    <div className="text-center py-8">
                      <div className="bg-white p-4 rounded-xl inline-block mb-6">
                        <QRCodeSVG value={generatedQR} size={200} />
                      </div>
                      <h3 className="text-xl font-bold text-white mb-2">User Enrolled Successfully!</h3>
                      <p className="text-slate-400 mb-6">Please print this QR code for the user's ID card.</p>
                      <button onClick={() => { setShowAddUser(false); setGeneratedQR(null); }} className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-medium py-2 px-4 rounded-lg transition-colors">
                        Done
                      </button>
                    </div>
                  )}
                </motion.div>
              </div>
            )}
          </AnimatePresence>
        </div>
      </main>
    </div>
  );
}

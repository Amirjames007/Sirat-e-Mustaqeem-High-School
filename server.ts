import express from "express";
import { createServer as createViteServer } from "vite";
import Database from "better-sqlite3";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const db = new Database("school.db");

// Initialize Database
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    role TEXT NOT NULL, -- 'principal', 'student', 'teacher', 'gate_keeper', 'cleaner'
    name TEXT NOT NULL,
    email TEXT UNIQUE,
    password TEXT,
    qr_code TEXT UNIQUE,
    class_name TEXT,
    monthly_fee REAL,
    fixed_salary REAL,
    withdrawal_pin TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
  CREATE INDEX IF NOT EXISTS idx_users_qr ON users(qr_code);
  CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);

  CREATE TABLE IF NOT EXISTS attendance (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    date TEXT NOT NULL,
    status TEXT NOT NULL, -- 'present', 'absent'
    FOREIGN KEY (user_id) REFERENCES users (id)
  );
  CREATE INDEX IF NOT EXISTS idx_attendance_user_date ON attendance(user_id, date);

  CREATE TABLE IF NOT EXISTS transactions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    type TEXT NOT NULL, -- 'fee', 'salary', 'paper_fund'
    amount REAL NOT NULL,
    date TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users (id)
  );
  CREATE INDEX IF NOT EXISTS idx_transactions_user_type ON transactions(user_id, type);

  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );
`);

try {
  db.exec(`ALTER TABLE users ADD COLUMN class_name TEXT;`);
} catch (e) {
  // Column might already exist, ignore error
}

// Seed Principal if not exists
const principal = db.prepare("SELECT * FROM users WHERE role = 'principal'").get();
if (!principal) {
  const hashedPassword = bcrypt.hashSync("admin123", 10);
  db.prepare("INSERT INTO users (role, name, email, password) VALUES (?, ?, ?, ?)").run(
    "principal",
    "Principal",
    "admin@school.com",
    hashedPassword
  );
  db.prepare("INSERT INTO settings (key, value) VALUES (?, ?)").run("student_attendance", "true");
  db.prepare("INSERT INTO settings (key, value) VALUES (?, ?)").run("staff_attendance", "true");
  db.prepare("INSERT INTO settings (key, value) VALUES (?, ?)").run("paper_fund", "true");
  db.prepare("INSERT INTO settings (key, value) VALUES (?, ?)").run("principal_pin", "1234");
  db.prepare("INSERT INTO settings (key, value) VALUES (?, ?)").run("paper_fund_amount_general", "50");
  db.prepare("INSERT INTO settings (key, value) VALUES (?, ?)").run("paper_fund_amount_2_5", "60");
  db.prepare("INSERT INTO settings (key, value) VALUES (?, ?)").run("paper_fund_amount_6_8", "80");
  db.prepare("INSERT INTO settings (key, value) VALUES (?, ?)").run("paper_fund_amount_9_10", "100");
} else {
  // Ensure new settings exist for existing databases
  const pfGeneral = db.prepare("SELECT * FROM settings WHERE key = 'paper_fund_amount_general'").get();
  if (!pfGeneral) db.prepare("INSERT INTO settings (key, value) VALUES (?, ?)").run("paper_fund_amount_general", "50");
  
  const pf25 = db.prepare("SELECT * FROM settings WHERE key = 'paper_fund_amount_2_5'").get();
  if (!pf25) db.prepare("INSERT INTO settings (key, value) VALUES (?, ?)").run("paper_fund_amount_2_5", "60");
  
  const pf68 = db.prepare("SELECT * FROM settings WHERE key = 'paper_fund_amount_6_8'").get();
  if (!pf68) db.prepare("INSERT INTO settings (key, value) VALUES (?, ?)").run("paper_fund_amount_6_8", "80");

  const pf910 = db.prepare("SELECT * FROM settings WHERE key = 'paper_fund_amount_9_10'").get();
  if (!pf910) db.prepare("INSERT INTO settings (key, value) VALUES (?, ?)").run("paper_fund_amount_9_10", "100");
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // --- API Routes ---

  // Auth
  app.post("/api/auth/login", (req, res) => {
    const { email, password } = req.body;
    const user = db.prepare("SELECT * FROM users WHERE email = ?").get(email) as any;
    
    if (!user || !bcrypt.compareSync(password, user.password)) {
      return res.status(401).json({ error: "Invalid credentials" });
    }

    const token = jwt.sign({ id: user.id, role: user.role }, "secret_key", { expiresIn: "1d" });
    res.json({ token, user: { id: user.id, name: user.name, role: user.role } });
  });

  app.post("/api/auth/qr-login", (req, res) => {
    const { qrCode } = req.body;
    const user = db.prepare("SELECT * FROM users WHERE qr_code = ?").get(qrCode) as any;
    
    if (!user) {
      return res.status(401).json({ error: "Invalid QR Code" });
    }

    const token = jwt.sign({ id: user.id, role: user.role }, "secret_key", { expiresIn: "1d" });
    res.json({ token, user: { id: user.id, name: user.name, role: user.role } });
  });

  // Middleware to check token
  const authenticate = (req: any, res: any, next: any) => {
    const token = req.headers.authorization?.split(" ")[1];
    if (!token) return res.status(401).json({ error: "Unauthorized" });

    try {
      const decoded = jwt.verify(token, "secret_key");
      req.user = decoded;
      next();
    } catch (err) {
      res.status(401).json({ error: "Invalid token" });
    }
  };

  // Dashboard Data
  app.get("/api/dashboard", authenticate, (req: any, res: any) => {
    if (req.user.role !== "principal") return res.status(403).json({ error: "Forbidden" });

    const today = new Date().toISOString().split("T")[0];
    const currentMonth = today.slice(0, 7); // YYYY-MM
    
    const totalStudents = db.prepare("SELECT COUNT(*) as count FROM users WHERE role = 'student'").get() as any;
    const totalStaff = db.prepare("SELECT COUNT(*) as count FROM users WHERE role IN ('teacher', 'gate_keeper', 'cleaner')").get() as any;
    
    const studentsPresent = db.prepare("SELECT COUNT(*) as count FROM attendance JOIN users ON attendance.user_id = users.id WHERE users.role = 'student' AND date = ? AND status = 'present'").get(today) as any;
    const staffPresent = db.prepare("SELECT COUNT(*) as count FROM attendance JOIN users ON attendance.user_id = users.id WHERE users.role IN ('teacher', 'gate_keeper', 'cleaner') AND date = ? AND status = 'present'").get(today) as any;

    const totalExpectedFees = db.prepare("SELECT SUM(monthly_fee) as total FROM users WHERE role = 'student'").get() as any;
    const feesCollectedThisMonth = db.prepare("SELECT SUM(amount) as total FROM transactions WHERE type = 'fee' AND date LIKE ?").get(`${currentMonth}%`) as any;

    const salariesPaid = db.prepare("SELECT SUM(amount) as total FROM transactions WHERE type = 'salary' AND date LIKE ?").get(`${currentMonth}%`) as any;
    const paperFundCollected = db.prepare("SELECT SUM(amount) as total FROM transactions WHERE type = 'paper_fund'").get() as any;

    const settings = db.prepare("SELECT * FROM settings").all() as any[];
    const settingsMap = settings.reduce((acc, s) => ({ ...acc, [s.key]: s.value }), {});

    const pfGeneral = parseFloat(settingsMap.paper_fund_amount_general || '50');
    const pf25 = parseFloat(settingsMap.paper_fund_amount_2_5 || '60');
    const pf68 = parseFloat(settingsMap.paper_fund_amount_6_8 || '80');
    const pf910 = parseFloat(settingsMap.paper_fund_amount_9_10 || '100');

    const students910 = db.prepare("SELECT COUNT(*) as count FROM users WHERE role = 'student' AND class_name IN ('9th', '10th')").get() as any;
    const students68 = db.prepare("SELECT COUNT(*) as count FROM users WHERE role = 'student' AND class_name IN ('6th', '7th', '8th')").get() as any;
    const students25 = db.prepare("SELECT COUNT(*) as count FROM users WHERE role = 'student' AND class_name IN ('2nd', '3rd', '4th', '5th')").get() as any;
    const studentsOther = totalStudents.count - students910.count - students68.count - students25.count;
    
    const expectedPaperFund = (studentsOther * pfGeneral) + (students25.count * pf25) + (students68.count * pf68) + (students910.count * pf910);

    res.json({
      totalStudents: totalStudents.count,
      totalStaff: totalStaff.count,
      studentsPresent: studentsPresent.count,
      staffPresent: staffPresent.count,
      totalExpectedFees: totalExpectedFees.total || 0,
      feesCollected: feesCollectedThisMonth.total || 0,
      salariesPaid: salariesPaid.total || 0,
      paperFundCollected: paperFundCollected.total || 0,
      expectedPaperFund: expectedPaperFund,
      settings: settingsMap
    });
  });

  // Fees Status
  app.get("/api/fees-status", authenticate, (req: any, res: any) => {
    if (req.user.role !== "principal") return res.status(403).json({ error: "Forbidden" });
    
    const today = new Date().toISOString().split("T")[0];
    const currentMonth = today.slice(0, 7);

    const students = db.prepare("SELECT id, name, class_name, monthly_fee FROM users WHERE role = 'student'").all() as any[];
    
    const settings = db.prepare("SELECT * FROM settings").all() as any[];
    const settingsMap = settings.reduce((acc, s) => ({ ...acc, [s.key]: s.value }), {});

    const result = students.map(student => {
      const feePaid = db.prepare("SELECT SUM(amount) as total FROM transactions WHERE user_id = ? AND type = 'fee' AND date LIKE ?").get(student.id, `${currentMonth}%`) as any;
      const paperFundPaid = db.prepare("SELECT SUM(amount) as total FROM transactions WHERE user_id = ? AND type = 'paper_fund'").get(student.id) as any;
      
      // Calculate expected paper fund for this student
      let expectedPF = parseFloat(settingsMap.paper_fund_amount_general || '50');
      if (['9th', '10th'].includes(student.class_name)) expectedPF = parseFloat(settingsMap.paper_fund_amount_9_10 || '100');
      else if (['6th', '7th', '8th'].includes(student.class_name)) expectedPF = parseFloat(settingsMap.paper_fund_amount_6_8 || '80');
      else if (['2nd', '3rd', '4th', '5th'].includes(student.class_name)) expectedPF = parseFloat(settingsMap.paper_fund_amount_2_5 || '60');

      return {
        id: student.id,
        name: student.name,
        className: student.class_name,
        monthlyFee: student.monthly_fee,
        paidThisMonth: feePaid.total || 0,
        feeStatus: (feePaid.total || 0) >= student.monthly_fee ? 'Paid' : 'Unpaid',
        paperFundPaid: paperFundPaid.total || 0,
        expectedPaperFund: expectedPF,
        paperFundStatus: (paperFundPaid.total || 0) >= expectedPF ? 'Paid' : 'Unpaid'
      };
    });

    res.json(result);
  });

  // Salaries Status
  app.get("/api/salaries-status", authenticate, (req: any, res: any) => {
    if (req.user.role !== "principal") return res.status(403).json({ error: "Forbidden" });
    
    const today = new Date().toISOString().split("T")[0];
    const currentMonth = today.slice(0, 7);

    const staff = db.prepare("SELECT id, name, role, fixed_salary FROM users WHERE role IN ('teacher', 'gate_keeper', 'cleaner')").all() as any[];
    
    const result = staff.map(member => {
      const salaryPaid = db.prepare("SELECT SUM(amount) as total FROM transactions WHERE user_id = ? AND type = 'salary' AND date LIKE ?").get(member.id, `${currentMonth}%`) as any;
      return {
        id: member.id,
        name: member.name,
        role: member.role,
        fixedSalary: member.fixed_salary,
        paidThisMonth: salaryPaid.total || 0,
        status: (salaryPaid.total || 0) >= member.fixed_salary ? 'Paid' : 'Unpaid'
      };
    });

    res.json(result);
  });

  // User Profile (for student/staff dashboard)
  app.get("/api/user/profile", authenticate, (req: any, res: any) => {
    const user = db.prepare("SELECT id, role, name, class_name, qr_code, monthly_fee, fixed_salary FROM users WHERE id = ?").get(req.user.id) as any;
    if (!user) return res.status(404).json({ error: "User not found" });

    const today = new Date().toISOString().split("T")[0];
    const currentMonth = today.slice(0, 7);

    const attendanceToday = db.prepare("SELECT status FROM attendance WHERE user_id = ? AND date = ?").get(user.id, today) as any;
    const totalAttendance = db.prepare("SELECT COUNT(*) as count FROM attendance WHERE user_id = ? AND status = 'present'").get(user.id) as any;
    
    const feePaid = db.prepare("SELECT SUM(amount) as total FROM transactions WHERE user_id = ? AND type = 'fee' AND date LIKE ?").get(user.id, `${currentMonth}%`) as any;
    const salaryPaid = db.prepare("SELECT SUM(amount) as total FROM transactions WHERE user_id = ? AND type = 'salary' AND date LIKE ?").get(user.id, `${currentMonth}%`) as any;
    const paperFundPaid = db.prepare("SELECT SUM(amount) as total FROM transactions WHERE user_id = ? AND type = 'paper_fund'").get(user.id) as any;

    res.json({
      ...user,
      attendanceToday: attendanceToday ? attendanceToday.status : 'Not Marked',
      totalAttendance: totalAttendance.count,
      feePaidThisMonth: feePaid.total || 0,
      salaryPaidThisMonth: salaryPaid.total || 0,
      paperFundPaid: paperFundPaid.total || 0
    });
  });

  // User Transactions History
  app.get("/api/users/:id/transactions", authenticate, (req: any, res: any) => {
    if (req.user.role !== "principal" && req.user.id !== parseInt(req.params.id)) {
      return res.status(403).json({ error: "Forbidden" });
    }
    const transactions = db.prepare("SELECT * FROM transactions WHERE user_id = ? ORDER BY date DESC").all(req.params.id);
    res.json(transactions);
  });

  // Users
  app.get("/api/users", authenticate, (req: any, res: any) => {
    const users = db.prepare("SELECT id, role, name, class_name, qr_code, monthly_fee, fixed_salary, created_at FROM users WHERE role != 'principal'").all();
    res.json(users);
  });

  app.get("/api/users/qr/:qrCode", authenticate, (req: any, res: any) => {
    if (req.user.role !== "principal") return res.status(403).json({ error: "Forbidden" });
    const user = db.prepare("SELECT id, role, name, class_name, qr_code, monthly_fee, fixed_salary FROM users WHERE qr_code = ?").get(req.params.qrCode) as any;
    if (!user) return res.status(404).json({ error: "User not found" });

    const today = new Date().toISOString().split("T")[0];
    const currentMonth = today.slice(0, 7);

    const attendance = db.prepare("SELECT status FROM attendance WHERE user_id = ? AND date = ?").get(user.id, today) as any;
    const feePaid = db.prepare("SELECT SUM(amount) as total FROM transactions WHERE user_id = ? AND type = 'fee' AND date LIKE ?").get(user.id, `${currentMonth}%`) as any;
    const salaryPaid = db.prepare("SELECT SUM(amount) as total FROM transactions WHERE user_id = ? AND type = 'salary' AND date LIKE ?").get(user.id, `${currentMonth}%`) as any;
    const paperFundPaid = db.prepare("SELECT SUM(amount) as total FROM transactions WHERE user_id = ? AND type = 'paper_fund'").get(user.id) as any;
    
    // Calculate expected paper fund for this student
    const settings = db.prepare("SELECT * FROM settings").all() as any[];
    const settingsMap = settings.reduce((acc, s) => ({ ...acc, [s.key]: s.value }), {});
    let expectedPF = parseFloat(settingsMap.paper_fund_amount_general || '50');
    if (['9th', '10th'].includes(user.class_name)) expectedPF = parseFloat(settingsMap.paper_fund_amount_9_10 || '100');
    else if (['6th', '7th', '8th'].includes(user.class_name)) expectedPF = parseFloat(settingsMap.paper_fund_amount_6_8 || '80');
    else if (['2nd', '3rd', '4th', '5th'].includes(user.class_name)) expectedPF = parseFloat(settingsMap.paper_fund_amount_2_5 || '60');

    res.json({
      ...user,
      attendanceToday: attendance ? attendance.status : 'Not Marked',
      feePaidThisMonth: feePaid.total || 0,
      salaryPaidThisMonth: salaryPaid.total || 0,
      paperFundPaid: paperFundPaid.total || 0,
      expectedPaperFund: expectedPF
    });
  });

  app.post("/api/users", authenticate, (req: any, res: any) => {
    if (req.user.role !== "principal") return res.status(403).json({ error: "Forbidden" });

    const { role, name, class_name, monthly_fee, fixed_salary, withdrawal_pin, principal_pin } = req.body;
    
    const storedPrincipalPin = db.prepare("SELECT value FROM settings WHERE key = 'principal_pin'").get() as any;
    if (storedPrincipalPin.value !== principal_pin) {
      return res.status(401).json({ error: "Invalid Principal PIN" });
    }

    const qrCode = `${role}-${Date.now()}-${Math.random().toString(36).substring(7)}`;
    
    const stmt = db.prepare("INSERT INTO users (role, name, class_name, qr_code, monthly_fee, fixed_salary, withdrawal_pin) VALUES (?, ?, ?, ?, ?, ?, ?)");
    const info = stmt.run(role, name, class_name || null, qrCode, monthly_fee || null, fixed_salary || null, withdrawal_pin || null);
    
    res.json({ id: info.lastInsertRowid, role, name, qrCode });
  });

  // Class-wise Attendance
  app.get("/api/attendance/class-wise", authenticate, (req: any, res: any) => {
    if (req.user.role !== "principal") return res.status(403).json({ error: "Forbidden" });
    const today = new Date().toISOString().split("T")[0];

    const classes = db.prepare("SELECT DISTINCT class_name FROM users WHERE role = 'student' AND class_name IS NOT NULL").all() as any[];
    
    const result = classes.map(c => {
      const total = db.prepare("SELECT COUNT(*) as count FROM users WHERE role = 'student' AND class_name = ?").get(c.class_name) as any;
      const present = db.prepare("SELECT COUNT(*) as count FROM attendance JOIN users ON attendance.user_id = users.id WHERE users.role = 'student' AND users.class_name = ? AND date = ? AND status = 'present'").get(c.class_name, today) as any;
      return {
        className: c.class_name,
        total: total.count,
        present: present.count,
        absent: total.count - present.count
      };
    });

    res.json(result);
  });

  // Settings
  app.post("/api/settings", authenticate, (req: any, res: any) => {
    if (req.user.role !== "principal") return res.status(403).json({ error: "Forbidden" });
    
    const { key, value } = req.body;
    db.prepare("UPDATE settings SET value = ? WHERE key = ?").run(value.toString(), key);
    res.json({ success: true });
  });

  // Transactions
  app.post("/api/transactions/fee", authenticate, (req: any, res: any) => {
    if (req.user.role !== "principal") return res.status(403).json({ error: "Forbidden" });

    const { user_id, amount, principal_pin } = req.body;
    
    const storedPrincipalPin = db.prepare("SELECT value FROM settings WHERE key = 'principal_pin'").get() as any;
    if (storedPrincipalPin.value !== principal_pin) {
      return res.status(401).json({ error: "Invalid Principal PIN" });
    }

    const today = new Date().toISOString().split("T")[0];
    db.prepare("INSERT INTO transactions (user_id, type, amount, date) VALUES (?, 'fee', ?, ?)").run(user_id, amount, today);
    
    res.json({ success: true });
  });

  app.post("/api/transactions/salary", authenticate, (req: any, res: any) => {
    if (req.user.role !== "principal") return res.status(403).json({ error: "Forbidden" });

    const { user_id, amount, principal_pin, withdrawal_pin } = req.body;
    
    const storedPrincipalPin = db.prepare("SELECT value FROM settings WHERE key = 'principal_pin'").get() as any;
    if (storedPrincipalPin.value !== principal_pin) {
      return res.status(401).json({ error: "Invalid Principal PIN" });
    }

    const user = db.prepare("SELECT withdrawal_pin FROM users WHERE id = ?").get(user_id) as any;
    if (!user || user.withdrawal_pin !== withdrawal_pin) {
      return res.status(401).json({ error: "Invalid Withdrawal PIN" });
    }

    const today = new Date().toISOString().split("T")[0];
    db.prepare("INSERT INTO transactions (user_id, type, amount, date) VALUES (?, 'salary', ?, ?)").run(user_id, amount, today);
    
    res.json({ success: true });
  });

  app.post("/api/transactions/paper_fund", authenticate, (req: any, res: any) => {
    if (req.user.role !== "principal") return res.status(403).json({ error: "Forbidden" });

    const { user_id, amount, principal_pin } = req.body;
    
    const settings = db.prepare("SELECT * FROM settings").all() as any[];
    const settingsMap = settings.reduce((acc, s) => ({ ...acc, [s.key]: s.value }), {});

    if (settingsMap.paper_fund === 'false') {
      return res.status(400).json({ error: "Paper fund collection is currently disabled." });
    }

    const storedPrincipalPin = db.prepare("SELECT value FROM settings WHERE key = 'principal_pin'").get() as any;
    if (storedPrincipalPin.value !== principal_pin) {
      return res.status(401).json({ error: "Invalid Principal PIN" });
    }

    const today = new Date().toISOString().split("T")[0];
    db.prepare("INSERT INTO transactions (user_id, type, amount, date) VALUES (?, 'paper_fund', ?, ?)").run(user_id, amount, today);
    
    res.json({ success: true });
  });

  // Attendance
  app.post("/api/attendance", authenticate, (req: any, res: any) => {
    const { user_id, status } = req.body;
    const today = new Date().toISOString().split("T")[0];
    
    const user = db.prepare("SELECT role FROM users WHERE id = ?").get(user_id) as any;
    if (!user) return res.status(404).json({ error: "User not found" });

    const settings = db.prepare("SELECT * FROM settings").all() as any[];
    const settingsMap = settings.reduce((acc, s) => ({ ...acc, [s.key]: s.value }), {});

    if (user.role === 'student' && settingsMap.student_attendance === 'false') {
      return res.status(400).json({ error: "Student attendance is currently disabled." });
    }
    if (['teacher', 'gate_keeper', 'cleaner'].includes(user.role) && settingsMap.staff_attendance === 'false') {
      return res.status(400).json({ error: "Staff attendance is currently disabled." });
    }

    // Upsert attendance
    const existing = db.prepare("SELECT id FROM attendance WHERE user_id = ? AND date = ?").get(user_id, today);
    if (existing) {
      db.prepare("UPDATE attendance SET status = ? WHERE id = ?").run(status, (existing as any).id);
    } else {
      db.prepare("INSERT INTO attendance (user_id, date, status) VALUES (?, ?, ?)").run(user_id, today, status);
    }

    res.json({ success: true });
  });

  // Seed Data Endpoint
  app.post("/api/seed-data", authenticate, (req: any, res: any) => {
    if (req.user.role !== "principal") return res.status(403).json({ error: "Forbidden" });

    const classes = ['Playgroup', 'Nursery', 'KG', '1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th', '9th', '10th'];
    const staffRoles = ['teacher', 'gate_keeper', 'cleaner'];
    const firstNames = ['Ahmad', 'Fatima', 'Zain', 'Sara', 'Omar', 'Ayesha', 'Ali', 'Maryam', 'Hamza', 'Hafsa', 'Bilal', 'Khadija', 'Usman', 'Zainab', 'Hassan', 'Sana', 'Mustafa', 'Amna', 'Ibrahim', 'Noor'];
    const lastNames = ['Khan', 'Ahmed', 'Malik', 'Sheikh', 'Iqbal', 'Butt', 'Raza', 'Shah', 'Farooq', 'Siddiqui'];
    const today = new Date().toISOString().split("T")[0];

    try {
      const insertUser = db.prepare("INSERT INTO users (role, name, class_name, qr_code, monthly_fee, fixed_salary, withdrawal_pin) VALUES (?, ?, ?, ?, ?, ?, ?)");
      const insertAttendance = db.prepare("INSERT INTO attendance (user_id, date, status) VALUES (?, ?, ?)");
      const insertTransaction = db.prepare("INSERT INTO transactions (user_id, type, amount, date) VALUES (?, ?, ?, ?)");

      let studentCount = 0;
      let staffCount = 0;

      // Add Students
      classes.forEach(className => {
        for (let i = 1; i <= 10; i++) {
          const name = `${firstNames[Math.floor(Math.random() * firstNames.length)]} ${lastNames[Math.floor(Math.random() * lastNames.length)]}`;
          const qrCode = `STU-${className.toUpperCase()}-${i}-${Date.now()}`;
          const fee = 500 + Math.floor(Math.random() * 1000);
          const info = insertUser.run('student', name, className, qrCode, fee, null, '1234');
          const userId = info.lastInsertRowid;
          studentCount++;

          // Random Attendance for today
          const status = Math.random() > 0.15 ? 'present' : 'absent';
          insertAttendance.run(userId, today, status);

          // Random Fee Payment (Paid/Unpaid)
          if (Math.random() > 0.4) {
            insertTransaction.run(userId, 'fee', fee, today);
          }
          
          // Random Paper Fund
          if (Math.random() > 0.3) {
            insertTransaction.run(userId, 'paper_fund', 50, today);
          }
        }
      });

      // Add Random Staff
      for (let i = 1; i <= 15; i++) {
        const role = staffRoles[Math.floor(Math.random() * staffRoles.length)];
        const name = `${firstNames[Math.floor(Math.random() * firstNames.length)]} ${lastNames[Math.floor(Math.random() * lastNames.length)]}`;
        const qrCode = `${role.toUpperCase()}-${i}-${Date.now()}`;
        const salary = 15000 + Math.floor(Math.random() * 10000);
        const info = insertUser.run(role, name, null, qrCode, null, salary, '1234');
        const userId = info.lastInsertRowid;
        staffCount++;

        // Random Attendance
        const status = Math.random() > 0.05 ? 'present' : 'absent';
        insertAttendance.run(userId, today, status);
      }

      res.json({ success: true, message: `Successfully seeded ${studentCount} students and ${staffCount} staff members.` });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();

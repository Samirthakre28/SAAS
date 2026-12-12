/**
 * Student OS — Realistic Mock Data Store
 * Used strictly for UI rendering and visual interaction testing.
 * Completely decoupled from future backend API and database implementations.
 */

export const mockUser = {
  id: 'usr_student_01',
  username: 'alexchen_ai',
  displayName: 'Alex Chen',
  email: 'alex.chen@university.edu',
  avatarUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
  bio: 'CS & Math undergraduate @ IIT Delhi. Building daily discipline and algorithm mastery.',
  institution: 'IIT Delhi',
  degree: 'B.Tech in Computer Science & Engineering',
  academicYear: 'Year 3 (Semester 5)',
  joinedDate: 'October 2026',
  rank: 'Rank Tier IV (Top 10%)',
  timezone: 'Asia/Kolkata (UTC+5:30)',
  role: 'student',
  visibility: 'friends',
  level: 8,
  totalXp: 2840,
  xpToNextLevel: 460, // 2840 / 3300
  subscriptionStatus: 'premium',
  currentPlan: '3 Months Access',
  daysRemaining: 74,
  preferences: {
    focusAreas: ['academics', 'coding', 'fitness'],
    theme: 'dark',
    weekStartsOn: 'monday',
    leaderboardOptIn: true,
    notificationsEnabled: true
  }
}

export const mockProductivityScore = {
  overall: 84,
  formula: '0.50H + 0.30T + 0.20F',
  components: {
    habitConsistency: {
      score: 88,
      weight: 0.50,
      completed: 14,
      eligible: 16,
      label: 'Habit Consistency'
    },
    taskCompletion: {
      score: 80,
      weight: 0.30,
      completed: 8,
      eligible: 10,
      label: 'Task Completion'
    },
    focusTarget: {
      score: 82,
      weight: 0.20,
      actualMinutes: 165,
      targetMinutes: 200,
      label: 'Focus Target'
    }
  },
  previousWeekComparison: '+6% compared to last week',
  status: 'Consistent Execution'
}

export const mockHabits = [
  {
    id: 'hab_01',
    title: 'Morning LeetCode / DSA Practice',
    description: 'Solve 1 Medium or 2 Easy algorithmic problem blocks',
    category: 'study',
    scheduleType: 'daily',
    selectedWeekdays: [0, 1, 2, 3, 4, 5, 6],
    targetValue: 45,
    targetUnit: 'minutes',
    currentValue: 45,
    streak: 14,
    bestStreak: 21,
    status: 'active',
    completedToday: true,
    color: '#10B981',
    icon: 'code'
  },
  {
    id: 'hab_02',
    title: 'Core System Design & OS Reading',
    description: 'Read 15 pages of Operating Systems Concepts',
    category: 'study',
    scheduleType: 'weekdays',
    selectedWeekdays: [1, 2, 3, 4, 5],
    targetValue: 15,
    targetUnit: 'pages',
    currentValue: 10,
    streak: 9,
    bestStreak: 12,
    status: 'active',
    completedToday: false,
    color: '#06B6D4',
    icon: 'book-open'
  },
  {
    id: 'hab_03',
    title: 'Evening Gym & Resistance Training',
    description: 'Push/Pull/Legs hypertrophy split',
    category: 'fitness',
    scheduleType: 'custom_weekly',
    selectedWeekdays: [1, 2, 4, 5, 6],
    targetValue: 60,
    targetUnit: 'minutes',
    currentValue: 60,
    streak: 6,
    bestStreak: 18,
    status: 'active',
    completedToday: true,
    color: '#F59E0B',
    icon: 'dumbbell'
  },
  {
    id: 'hab_04',
    title: 'Hydration Target (3 Litres)',
    description: 'Track daily electrolyte and water consumption',
    category: 'health',
    scheduleType: 'daily',
    selectedWeekdays: [0, 1, 2, 3, 4, 5, 6],
    targetValue: 3,
    targetUnit: 'litres',
    currentValue: 2.2,
    streak: 28,
    bestStreak: 45,
    status: 'active',
    completedToday: false,
    color: '#3B82F6',
    icon: 'droplet'
  },
  {
    id: 'hab_05',
    title: 'AI / Fullstack Side Project Sprints',
    description: 'Commit at least one verified pull request or feature',
    category: 'skills',
    scheduleType: 'daily',
    selectedWeekdays: [0, 1, 2, 3, 4, 5, 6],
    targetValue: 1,
    targetUnit: 'session',
    currentValue: 1,
    streak: 11,
    bestStreak: 15,
    status: 'active',
    completedToday: true,
    color: '#8B5CF6',
    icon: 'sparkles'
  }
]

export const mockTasks = [
  {
    id: 'tsk_01',
    title: 'Submit Operating Systems Assignment 3 (Virtual Memory)',
    notes: 'Include page replacement algorithm simulation charts in PDF report',
    scheduledDate: '2026-11-06',
    dueTime: '18:00',
    priority: 'urgent_important',
    category: 'study',
    estimatedDurationMinutes: 60,
    status: 'completed',
    completedAt: '2026-11-06T11:30:00Z',
    linkedGoal: 'Ace Semester 5 (CGPA > 9.0)'
  },
  {
    id: 'tsk_02',
    title: 'Complete Distributed Systems Lecture 7 Quiz',
    notes: 'Raft consensus algorithm invariants and leader election',
    scheduledDate: '2026-11-06',
    dueTime: '21:00',
    priority: 'high',
    category: 'study',
    estimatedDurationMinutes: 45,
    status: 'pending',
    completedAt: null,
    linkedGoal: 'Ace Semester 5 (CGPA > 9.0)'
  },
  {
    id: 'tsk_03',
    title: 'Review PR for Campus Club Portal backend',
    notes: 'Check JWT token cookie expiry and role-based middleware',
    scheduledDate: '2026-11-06',
    dueTime: '22:30',
    priority: 'medium',
    category: 'skills',
    estimatedDurationMinutes: 30,
    status: 'pending',
    completedAt: null,
    linkedGoal: 'Ship 3 Open Source Projects'
  },
  {
    id: 'tsk_04',
    title: 'Prep 3 mock interview questions (Dynamic Programming)',
    notes: 'Practice interval scheduling and matrix chain multiplication',
    scheduledDate: '2026-11-06',
    dueTime: null,
    priority: 'low',
    category: 'skills',
    estimatedDurationMinutes: 40,
    status: 'pending',
    completedAt: null,
    linkedGoal: 'Summer 2027 SWE Internship'
  },
  {
    id: 'tsk_05',
    title: 'Schedule campus blood test & dental checkup',
    notes: 'Health center wing B, morning slot preferred',
    scheduledDate: '2026-11-05',
    dueTime: null,
    priority: 'low',
    category: 'health',
    estimatedDurationMinutes: 15,
    status: 'completed',
    completedAt: '2026-11-05T16:00:00Z',
    linkedGoal: null
  },
  {
    id: 'tsk_06',
    title: 'Submit Computer Networks Lab 4 Report',
    notes: 'Socket programming packet sniffer analysis and Wireshark trace exports',
    scheduledDate: '2026-11-04',
    dueTime: '23:59',
    priority: 'urgent_important',
    category: 'study',
    estimatedDurationMinutes: 50,
    status: 'pending',
    completedAt: null,
    linkedGoal: 'Ace Semester 5 (CGPA > 9.0)'
  },
  {
    id: 'tsk_07',
    title: 'Prepare slides for Database Seminar Presentation',
    notes: 'B-Tree indexing vs LSM Trees in distributed storage engines',
    scheduledDate: '2026-11-07',
    dueTime: '15:00',
    priority: 'high',
    category: 'study',
    estimatedDurationMinutes: 75,
    status: 'pending',
    completedAt: null,
    linkedGoal: 'Ace Semester 5 (CGPA > 9.0)'
  },
  {
    id: 'tsk_08',
    title: 'Weekly DSA Mock Contest (LeetCode Biweekly)',
    notes: 'Solve 4 problems under timed competition conditions',
    scheduledDate: '2026-11-08',
    dueTime: '20:00',
    priority: 'medium',
    category: 'skills',
    estimatedDurationMinutes: 90,
    status: 'pending',
    completedAt: null,
    linkedGoal: 'Summer 2027 SWE Internship Offer'
  }
]

export const mockGoals = [
  {
    id: 'gol_01',
    title: 'Summer 2027 SWE Internship Offer',
    description: 'Land a tier-1 SWE internship through rigorous DSA and project execution',
    category: 'skills',
    durationDays: 90,
    startDate: '2026-10-01',
    endDate: '2026-12-31',
    progressPercentage: 62,
    targetMetric: 150,
    currentMetric: 93,
    unit: 'problems & mocks',
    status: 'active'
  },
  {
    id: 'gol_02',
    title: 'Ace Semester 5 (CGPA > 9.0)',
    description: 'Score straight A grades in OS, DBMS, Algorithms, and Networks',
    category: 'study',
    durationDays: 180,
    startDate: '2026-08-01',
    endDate: '2027-01-15',
    progressPercentage: 74,
    targetMetric: 400,
    currentMetric: 296,
    unit: 'study hours',
    status: 'active'
  },
  {
    id: 'gol_03',
    title: 'Consistent 10km Running Base',
    description: 'Build aerobic engine for campus 10k marathon event',
    category: 'fitness',
    durationDays: 30,
    startDate: '2026-11-01',
    endDate: '2026-11-30',
    progressPercentage: 40,
    targetMetric: 50,
    currentMetric: 20,
    unit: 'kilometres',
    status: 'active'
  }
]

export const mockFocusSummary = {
  todayMinutes: 165,
  targetMinutes: 200,
  sessionsCompleted: 4,
  currentStreak: 5,
  recentSessions: [
    {
      id: 'foc_01',
      label: 'LeetCode Problem 215 (Quickselect)',
      mode: 'pomodoro_25',
      durationMinutes: 25,
      localDate: '2026-11-06',
      timeAgo: '2 hours ago'
    },
    {
      id: 'foc_02',
      label: 'OS Virtual Memory Lab Simulation',
      mode: 'pomodoro_50',
      durationMinutes: 50,
      localDate: '2026-11-06',
      timeAgo: '4 hours ago'
    },
    {
      id: 'foc_03',
      label: 'Distributed Systems Raft Proof',
      mode: 'pomodoro_50',
      durationMinutes: 50,
      localDate: '2026-11-06',
      timeAgo: 'Yesterday'
    },
    {
      id: 'foc_04',
      label: 'Algorithms Paper Revision',
      mode: 'pomodoro_25',
      durationMinutes: 25,
      localDate: '2026-11-05',
      timeAgo: 'Yesterday'
    }
  ]
}

export const mockWeeklyAnalytics = [
  { day: 'Mon', habits: 95, tasks: 85, focusMinutes: 180, score: 90 },
  { day: 'Tue', habits: 80, tasks: 90, focusMinutes: 210, score: 87 },
  { day: 'Wed', habits: 100, tasks: 75, focusMinutes: 160, score: 84 },
  { day: 'Thu', habits: 70, tasks: 80, focusMinutes: 150, score: 76 },
  { day: 'Fri', habits: 85, tasks: 85, focusMinutes: 165, score: 85 },
  { day: 'Sat', habits: 90, tasks: 70, focusMinutes: 240, score: 86 },
  { day: 'Sun', habits: 75, tasks: 60, focusMinutes: 120, score: 72 }
]

export const mockCategoryBreakdown = [
  { name: 'Study & Academics', value: 45, color: '#10B981' },
  { name: 'Coding & Projects', value: 25, color: '#3B82F6' },
  { name: 'Fitness & Sports', value: 15, color: '#F59E0B' },
  { name: 'Health & Routine', value: 10, color: '#06B6D4' },
  { name: 'Personal & Misc', value: 5, color: '#8B5CF6' }
]

export const mockLeaderboard = [
  {
    rank: 1,
    username: 'aarav_sharma',
    displayName: 'Aarav Sharma',
    avatarUrl: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=100&auto=format&fit=crop&q=80',
    weeklyScore: 94,
    weeklyXp: 480,
    rankChange: '+1',
    streak: 24,
    level: 11,
    focusHours: 26.5,
    completedHabitsCount: 16,
    completedTasksCount: 11,
    isCurrentUser: false,
    campus: 'IIT Delhi'
  },
  {
    rank: 2,
    username: 'priya_patel',
    displayName: 'Priya Patel',
    avatarUrl: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=100&auto=format&fit=crop&q=80',
    weeklyScore: 91,
    weeklyXp: 420,
    rankChange: '0',
    streak: 19,
    level: 10,
    focusHours: 24.0,
    completedHabitsCount: 15,
    completedTasksCount: 9,
    isCurrentUser: false,
    campus: 'IIT Delhi'
  },
  {
    rank: 3,
    username: 'alexchen_ai',
    displayName: 'Alex Chen',
    avatarUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&auto=format&fit=crop&q=80',
    weeklyScore: 84,
    weeklyXp: 340,
    rankChange: '+2',
    streak: 14,
    level: 8,
    focusHours: 19.5,
    completedHabitsCount: 14,
    completedTasksCount: 8,
    isCurrentUser: true,
    campus: 'IIT Delhi'
  },
  {
    rank: 4,
    username: 'rohan_mehta',
    displayName: 'Rohan Mehta',
    avatarUrl: 'https://images.unsplash.com/photo-1570295999919-56ceb5ecca61?w=100&auto=format&fit=crop&q=80',
    weeklyScore: 81,
    weeklyXp: 310,
    rankChange: '-1',
    streak: 12,
    level: 7,
    focusHours: 17.2,
    completedHabitsCount: 12,
    completedTasksCount: 7,
    isCurrentUser: false,
    campus: 'BITS Pilani'
  },
  {
    rank: 5,
    username: 'ananya_gupta',
    displayName: 'Ananya Gupta',
    avatarUrl: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?w=100&auto=format&fit=crop&q=80',
    weeklyScore: 78,
    weeklyXp: 270,
    rankChange: '0',
    streak: 9,
    level: 7,
    focusHours: 15.0,
    completedHabitsCount: 11,
    completedTasksCount: 6,
    isCurrentUser: false,
    campus: 'IIT Bombay'
  }
]

export const mockFriends = [
  {
    id: 'frn_01',
    username: 'aarav_sharma',
    displayName: 'Aarav Sharma',
    avatarUrl: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=100&auto=format&fit=crop&q=80',
    level: 11,
    totalXp: 4120,
    weeklyScore: 94,
    streak: 24,
    status: 'Study Partner',
    campus: 'IIT Delhi',
    focusHours: 26.5,
    completedHabitsCount: 16,
    completedTasksCount: 11
  },
  {
    id: 'frn_02',
    username: 'priya_patel',
    displayName: 'Priya Patel',
    avatarUrl: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=100&auto=format&fit=crop&q=80',
    level: 10,
    totalXp: 3420,
    weeklyScore: 91,
    streak: 19,
    status: 'Algorithm Cohort',
    campus: 'IIT Delhi',
    focusHours: 24.0,
    completedHabitsCount: 15,
    completedTasksCount: 9
  },
  {
    id: 'frn_03',
    username: 'rohan_mehta',
    displayName: 'Rohan Mehta',
    avatarUrl: 'https://images.unsplash.com/photo-1570295999919-56ceb5ecca61?w=100&auto=format&fit=crop&q=80',
    level: 7,
    totalXp: 2380,
    weeklyScore: 81,
    streak: 12,
    status: 'Classmate',
    campus: 'BITS Pilani',
    focusHours: 17.2,
    completedHabitsCount: 12,
    completedTasksCount: 7
  },
  {
    id: 'frn_04',
    username: 'ananya_gupta',
    displayName: 'Ananya Gupta',
    avatarUrl: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?w=100&auto=format&fit=crop&q=80',
    level: 7,
    totalXp: 2190,
    weeklyScore: 78,
    streak: 9,
    status: 'Classmate',
    campus: 'IIT Bombay',
    focusHours: 15.0,
    completedHabitsCount: 11,
    completedTasksCount: 6
  }
]

export const mockOutgoingRequests = [
  {
    id: 'req_out_01',
    username: 'vikram_m',
    displayName: 'Vikram Malhotra',
    avatarUrl: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=100&auto=format&fit=crop&q=80',
    campus: 'IIT Bombay',
    level: 9,
    sentAt: 'Yesterday'
  }
]

export const mockDiscoverUsers = [
  {
    id: 'disc_01',
    username: 'tanya_verma',
    displayName: 'Tanya Verma',
    avatarUrl: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=100&auto=format&fit=crop&q=80',
    campus: 'IIT Delhi',
    level: 8,
    weeklyScore: 86,
    mutualFriends: 4
  },
  {
    id: 'disc_02',
    username: 'sid_kulkarni',
    displayName: 'Siddharth Kulkarni',
    avatarUrl: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=100&auto=format&fit=crop&q=80',
    campus: 'IIT Madras',
    level: 9,
    weeklyScore: 89,
    mutualFriends: 2
  },
  {
    id: 'disc_03',
    username: 'neha_joshi',
    displayName: 'Neha Joshi',
    avatarUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&auto=format&fit=crop&q=80',
    campus: 'BITS Goa',
    level: 6,
    weeklyScore: 75,
    mutualFriends: 1
  }
]

export const mockFriendRequests = [
  {
    id: 'req_01',
    username: 'dev_kartik',
    displayName: 'Kartik Iyer',
    avatarUrl: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=100&auto=format&fit=crop&q=80',
    mutualFriends: 3,
    campus: 'IIT Delhi'
  },
  {
    id: 'req_02',
    username: 'meera_reddy',
    displayName: 'Meera Reddy',
    avatarUrl: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=100&auto=format&fit=crop&q=80',
    mutualFriends: 1,
    campus: 'BITS Pilani'
  }
]

export const mockAchievements = [
  {
    id: 'ach_01',
    title: 'Early Bird Architect',
    description: 'Check in to a morning study habit before 9:00 AM for 5 days',
    category: 'habits',
    icon: 'sparkles',
    xpAwarded: 50,
    unlockedAt: '2026-10-18',
    unlocked: true,
    progress: 100,
    requirement: 'Check in before 9:00 AM for 5 days',
    currentMetric: 5,
    targetMetric: 5,
    unit: 'days'
  },
  {
    id: 'ach_02',
    title: '7-Day Unbroken Streak',
    description: 'Maintained all scheduled habits for 7 consecutive days',
    category: 'streaks',
    icon: 'flame',
    xpAwarded: 100,
    unlockedAt: '2026-10-24',
    unlocked: true,
    progress: 100,
    requirement: 'Maintain all scheduled habits for 7 consecutive days',
    currentMetric: 7,
    targetMetric: 7,
    unit: 'days'
  },
  {
    id: 'ach_03',
    title: 'Coursework Crusher',
    description: 'Complete 25 high-priority syllabus deliverables and assignments',
    category: 'tasks',
    icon: 'check',
    xpAwarded: 150,
    unlockedAt: '2026-10-29',
    unlocked: true,
    progress: 100,
    requirement: 'Finish 25 high-priority tasks',
    currentMetric: 25,
    targetMetric: 25,
    unit: 'tasks'
  },
  {
    id: 'ach_04',
    title: 'Century Focus Club',
    description: 'Log 100 verified focus sessions without discarding or aborting',
    category: 'focus',
    icon: 'clock',
    xpAwarded: 200,
    unlockedAt: '2026-11-02',
    unlocked: true,
    progress: 100,
    requirement: 'Log 100 verified focus blocks',
    currentMetric: 100,
    targetMetric: 100,
    unit: 'sessions'
  },
  {
    id: 'ach_05',
    title: 'Semester Anchor Finisher',
    description: 'Complete your first 30-day academic milestone goal',
    category: 'milestones',
    icon: 'target',
    xpAwarded: 250,
    unlockedAt: '2026-10-31',
    unlocked: true,
    progress: 100,
    requirement: 'Complete 1 milestone goal',
    currentMetric: 1,
    targetMetric: 1,
    unit: 'goal'
  },
  {
    id: 'ach_06',
    title: 'Century Habit Check-ins',
    description: 'Log 100 total habit check-ins across all student domains',
    category: 'habits',
    icon: 'award',
    xpAwarded: 150,
    unlockedAt: '2026-10-15',
    unlocked: true,
    progress: 100,
    requirement: 'Accumulate 100 total habit check-ins',
    currentMetric: 100,
    targetMetric: 100,
    unit: 'check-ins'
  },
  {
    id: 'ach_07',
    title: 'Iron Discipline (30-Day Streak)',
    description: 'Reach a continuous 30-day streak on any active habit',
    category: 'streaks',
    icon: 'shield',
    xpAwarded: 300,
    unlockedAt: null,
    unlocked: false,
    progress: 93,
    requirement: 'Maintain a 30-day streak on any active habit',
    currentMetric: 28,
    targetMetric: 30,
    unit: 'days'
  },
  {
    id: 'ach_08',
    title: 'Deep Work Titan (200 Focus Hours)',
    description: 'Accumulate 200 verified lifetime deep work study hours',
    category: 'focus',
    icon: 'zap',
    xpAwarded: 500,
    unlockedAt: null,
    unlocked: false,
    progress: 72,
    requirement: 'Accumulate 200 lifetime focus hours',
    currentMetric: 144,
    targetMetric: 200,
    unit: 'hours'
  },
  {
    id: 'ach_09',
    title: 'Zero Backlog Week',
    description: 'Clear 100% of due tasks before deadline for 2 consecutive weeks',
    category: 'tasks',
    icon: 'check',
    xpAwarded: 200,
    unlockedAt: null,
    unlocked: false,
    progress: 50,
    requirement: 'Zero overdue tasks for 2 straight weeks',
    currentMetric: 1,
    targetMetric: 2,
    unit: 'weeks'
  },
  {
    id: 'ach_10',
    title: "Dean's List Scholar",
    description: 'Reach Level 10 while maintaining an 85%+ overall productivity score',
    category: 'milestones',
    icon: 'trophy',
    xpAwarded: 750,
    unlockedAt: null,
    unlocked: false,
    progress: 80,
    requirement: 'Reach Level 10 with 85%+ productivity score',
    currentMetric: 8,
    targetMetric: 10,
    unit: 'levels'
  }
]

export const mockXpLedgerHistory = [
  { id: 'xp_01', reason: 'Habit: Morning LeetCode / DSA Practice', delta: 10, time: 'Today, 08:30 AM' },
  { id: 'xp_02', reason: 'Task: Operating Systems Assignment 3', delta: 5, time: 'Today, 11:30 AM' },
  { id: 'xp_03', reason: 'Focus Block: OS Virtual Memory (50m)', delta: 10, time: 'Today, 12:20 PM' },
  { id: 'xp_04', reason: 'Habit: Evening Gym Session', delta: 10, time: 'Today, 06:15 PM' },
  { id: 'xp_05', reason: 'Achievement: Century Focus Club Milestone', delta: 150, time: 'Nov 02, 2026' }
]

export const mockAiCoach = {
  greeting: 'Hi Alex! Here is your consistency review for Week 45.',
  weeklySummary:
    'You maintained an impressive 88% habit consistency this week, especially excelling in morning algorithm practice. However, your afternoon focus blocks dipped significantly on Thursday (only 45 mins logged vs 90m target).',
  observations: [
    'Strongest routine: Morning LeetCode (14-day unbroken streak).',
    'Vulnerable window: Weekdays between 3:00 PM and 6:00 PM show a 40% task postponement rate.',
    'Hydration is trailing at 73% target completion.'
  ],
  actionableSuggestions: [
    {
      id: 'sug_01',
      title: 'Shift Deep Work Block 2 to 2:00 PM',
      rationale: 'Starting 45 minutes earlier avoids evening lecture fatigue and peer distractions.',
      impact: 'High Impact (+8% Score)'
    },
    {
      id: 'sug_02',
      title: 'Schedule OS Assignment in 25m Pomodoros',
      rationale: 'Large 90m unstructured tasks showed the highest abandonment rate.',
      impact: 'Medium Impact'
    }
  ]
}

// Deterministic 365/366-Day Calendar Year Heatmap Generator
export const generateYearlyHeatmapData = (year = 2026) => {
  const days = []
  const isLeap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0
  const daysInYear = isLeap ? 366 : 365
  const todayDateStr = '2026-11-06'

  // Generate each day from Jan 1 to Dec 31 in UTC
  const startDate = new Date(Date.UTC(year, 0, 1))

  for (let i = 0; i < daysInYear; i++) {
    const current = new Date(startDate.getTime() + i * 86400000)
    const dateStr = current.toISOString().split('T')[0]
    const dayOfWeek = current.getUTCDay() // 0 = Sun, 1 = Mon ... 6 = Sat
    const isWeekend = dayOfWeek === 0 || dayOfWeek === 6
    const isToday = dateStr === todayDateStr
    const isFuture = year === 2026 && dateStr > todayDateStr

    if (isFuture) {
      days.push({
        date: dateStr,
        dayOfWeek,
        completedHabits: 0,
        completedTasks: 0,
        focusMinutes: 0,
        totalCount: 0,
        intensityLevel: 0,
        isToday,
        isFuture: true
      })
      continue
    }

    // Deterministic pseudo-random seed based on year, month, and day
    const m = current.getUTCMonth() + 1
    const d = current.getUTCDate()
    const seed = Math.abs(Math.sin(year * 1000 + m * 37 + d * 13)) * 100

    // Specific deterministic assignment for today (Nov 6, 2026)
    if (isToday) {
      days.push({
        date: dateStr,
        dayOfWeek,
        completedHabits: 4,
        completedTasks: 2,
        focusMinutes: 165,
        totalCount: 8,
        intensityLevel: 4,
        isToday: true,
        isFuture: false
      })
      continue
    }

    // Rest days (~18% of days)
    if (seed % 10 < 2) {
      days.push({
        date: dateStr,
        dayOfWeek,
        completedHabits: 0,
        completedTasks: 0,
        focusMinutes: 0,
        totalCount: 0,
        intensityLevel: 0,
        isToday: false,
        isFuture: false
      })
      continue
    }

    // Deterministic realistic counts
    const completedHabits = isWeekend ? Math.floor((seed % 3) + 1) : Math.floor((seed % 4) + 2)
    const completedTasks = isWeekend ? Math.floor((seed % 2)) : Math.floor((seed % 3) + 1)
    const focusMinutes = isWeekend ? Math.floor((seed % 60) + 30) : Math.floor((seed % 120) + 45)

    // Intensity Calculation:
    // 1 action per habit, 1 action per task, and 1 action per 30 mins of focus
    const totalCount = completedHabits + completedTasks + Math.floor(focusMinutes / 30)

    let intensityLevel = 1
    if (totalCount >= 7) intensityLevel = 4
    else if (totalCount >= 5) intensityLevel = 3
    else if (totalCount >= 3) intensityLevel = 2
    else intensityLevel = 1

    days.push({
      date: dateStr,
      dayOfWeek,
      completedHabits,
      completedTasks,
      focusMinutes,
      totalCount,
      intensityLevel,
      isToday,
      isFuture: false
    })
  }

  return days
}


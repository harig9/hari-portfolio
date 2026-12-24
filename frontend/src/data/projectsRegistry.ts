export type ApprovedProjectId = 'jobhub-pro' | 'healthlead-ai';

export type PortfolioProjectId =
  | ApprovedProjectId
  | 'shdc-bca-connect'
  | 'indian-railway-analytics';

export type ProjectAvailabilityStatus =
  | 'online'
  | 'offline'
  | 'checking'
  | 'unable_to_verify';

export type ProjectFilterCategory =
  | 'AI & Full Stack'
  | 'AI & Business Intelligence'
  | 'Education & ERP'
  | 'Data Analytics';

export type ProjectOwnershipGroup = 'personal' | 'internship' | 'academic';

export type ProjectDevStatus = 'Active' | 'In Development' | 'Completed';

export interface ProjectFeatureItem {
  title: string;
  description?: string;
}

export interface ProjectModuleGroup {
  label: string;
  statusTag: 'implemented' | 'planned';
  modules: readonly string[];
}

export interface ProjectReleaseNote {
  version?: string;
  date?: string;
  summary: string;
}

export interface ProjectScreenshot {
  url: string;
  alt: string;
  caption?: string;
}

export interface ProjectChallengeItem {
  challenge: string;
  solution: string;
}

export interface RailwayAnalyticsStats {
  datasetRecords: number;
  datasetColumns: number;
  totalRoutes: number;
  validRoutes: number;
  invalidStationOrderRoutes: number;
  shortRoutes: number;
  mediumRoutes: number;
  longRoutes: number;
}

export interface BaselineProjectConfig {
  id: ApprovedProjectId;
  approvedHost: string;
  name: string;
  category: string;
  description: string;
  projectGoal?: string;
  deploymentUrl: string;
  thumbnailUrl?: string;
  thumbnailAlt?: string;
  features: ProjectFeatureItem[];
  featureCountLabel: string;
  detailedModulesLayout?: boolean;
}

export interface PortfolioProjectConfig {
  id: PortfolioProjectId;
  number: string;
  name: string;
  filterCategory: ProjectFilterCategory;
  ownershipGroup: ProjectOwnershipGroup;
  ownershipLabel: string;
  organization?: string;
  role: string;
  attributionLabel: 'Developed by' | 'Contributed by';
  developerName: string;
  devStatus: ProjectDevStatus;
  shortDescription: string;
  description: string;
  problemStatement: string;
  projectGoal: string;
  contributions: readonly string[];
  features: readonly ProjectFeatureItem[];
  featureCountLabel: string;
  moduleGroups?: readonly ProjectModuleGroup[];
  techStack: readonly string[];
  verifiedResults?: readonly { label: string; value: string }[];
  challengesAndSolutions?: readonly ProjectChallengeItem[];
  railwayAnalytics?: RailwayAnalyticsStats;
  disclaimer?: string;
  syncEnabled: boolean;
  approvedHost?: string;
  deploymentUrl?: string;
  sourceUrl?: string;
  excelDashboardUrl?: string;
  thumbnailUrl?: string;
  thumbnailAlt?: string;
  visualTheme: 'career' | 'health' | 'erp' | 'analytics';
}

export const PROJECT_FILTER_CATEGORIES: readonly ProjectFilterCategory[] = [
  'AI & Full Stack',
  'AI & Business Intelligence',
  'Education & ERP',
  'Data Analytics',
];

export const PORTFOLIO_PROJECTS: readonly PortfolioProjectConfig[] = [
  {
    id: 'jobhub-pro',
    number: '01',
    name: 'JobHub Pro — AI Career Suite',
    filterCategory: 'AI & Full Stack',
    ownershipGroup: 'personal',
    ownershipLabel: 'Personal Project',
    role: 'Full Stack Developer',
    attributionLabel: 'Developed by',
    developerName: 'Guruvu Galla Hari',
    devStatus: 'Active',
    shortDescription:
      'An AI-powered career development platform helping students and freshers manage job applications, build resumes, check ATS readiness, and practise interviews in one place.',
    description:
      'JobHub Pro is an AI-powered career development platform I developed to help students and freshers manage their job search, prepare professional resumes and practise interviews through a single application.',
    problemStatement:
      'Students and freshers often juggle separate spreadsheets, resume editors, ATS checkers, and interview prep sites, making job search tracking fragmented and time-consuming.',
    projectGoal:
      'Simplify job searching, resume preparation and interview practice through a unified career platform.',
    contributions: [
      'Designed responsive user interfaces.',
      'Developed job application management workflows.',
      'Implemented resume creation and editing functionality.',
      'Integrated AI-assisted resume analysis and interview preparation features.',
      'Worked on frontend and backend integration.',
    ],
    featureCountLabel: 'Features',
    features: [
      {
        title: 'Job Application Tracker',
        description: 'Organize applications, company details, and hiring stages in one workflow.',
      },
      {
        title: 'Resume Builder',
        description: 'Create and edit structured, professional resumes.',
      },
      {
        title: 'ATS Score Checker',
        description: 'Evaluate resumes against job descriptions to surface keyword gaps.',
      },
      {
        title: 'Job Description-Based Resume Customization',
        description: 'Tailor resume content to match specific role requirements.',
      },
      {
        title: 'AI Interview Coaching',
        description: 'Practise HR and technical interview questions with AI-assisted guidance.',
      },
      {
        title: 'Career Management Dashboard',
        description: 'Track overall job preparation progress from a centralized view.',
      },
    ],
    techStack: ['React.js', 'Node.js', 'MySQL', 'AI Integration'],
    syncEnabled: true,
    approvedHost: 'jobhub-pro.ai.studio',
    deploymentUrl: 'https://jobhub-pro.ai.studio/',
    visualTheme: 'career',
  },
  {
    id: 'healthlead-ai',
    number: '02',
    name: 'HealthLead AI — Healthcare Lead Generation & Intelligence Engine',
    filterCategory: 'AI & Business Intelligence',
    ownershipGroup: 'internship',
    ownershipLabel: 'Internship Project',
    organization: 'Neo Meta Labs',
    role: 'AI Developer Intern',
    attributionLabel: 'Contributed by',
    developerName: 'Guruvu Galla Hari',
    devStatus: 'In Development',
    shortDescription:
      'An AI-powered healthcare business intelligence application developed during my Neo Meta Labs internship to discover healthcare organizations, analyze digital presence, and track opportunities.',
    description:
      'HealthLead AI is an AI-powered healthcare business intelligence application I worked on during my internship at Neo Meta Labs. It helps business development teams discover healthcare organizations, analyze their digital presence and manage potential business opportunities.',
    problemStatement:
      'Business development teams researching hospitals, clinics, and speciality centres spend significant manual effort identifying qualified leads and evaluating their digital presence across regions.',
    projectGoal:
      'Streamline healthcare organization discovery, digital presence review, and structured lead management within one business intelligence workflow.',
    contributions: [
      'Developed healthcare lead management workflows.',
      'Worked with external healthcare data integrations.',
      'Implemented healthcare category filtering.',
      'Developed reporting and dashboard functionality.',
      'Worked on AI-powered business research.',
      'Implemented structured data export functionality.',
    ],
    featureCountLabel: 'Features',
    features: [
      { title: 'Healthcare Lead Discovery' },
      { title: 'Location-Based Lead Search' },
      { title: 'USA, Canada and India Healthcare Research' },
      { title: 'Pediatric Hospital Filtering' },
      { title: 'Maternity Hospital Filtering' },
      { title: 'Website and SEO Analysis' },
      { title: 'AI-Powered Business Insights' },
      { title: 'Lead Management Dashboard' },
      { title: 'Business Development Workflows' },
      { title: 'Excel and CSV Reporting' },
      { title: 'Authentication and Role-Based Access' },
    ],
    techStack: ['React', 'TypeScript', 'Vite', 'Node.js', 'REST APIs', 'SQLite', 'Gemini AI'],
    disclaimer:
      'Company internship project at Neo Meta Labs. Only authorized high-level information is published; private repositories, credentials, client records, and internal documents are excluded.',
    syncEnabled: true,
    approvedHost: 'healthlead-ai.ai.studio',
    deploymentUrl: 'https://healthlead-ai.ai.studio/',
    thumbnailUrl: '/assets/projects/healthlead-ai-thumbnail.jpg',
    thumbnailAlt:
      'HealthLead AI — Healthcare Lead Generation and Intelligence Engine visualization',
    visualTheme: 'health',
  },
  {
    id: 'shdc-bca-connect',
    number: '03',
    name: 'SHDC BCA Connect — Smart College ERP',
    filterCategory: 'Education & ERP',
    ownershipGroup: 'academic',
    ownershipLabel: 'Academic / Personal Initiative',
    role: 'Full Stack Developer',
    attributionLabel: 'Developed by',
    developerName: 'Guruvu Galla Hari',
    devStatus: 'In Development',
    shortDescription:
      'A centralized college management platform in development for the BCA department of Sri Hari Degree College, Kadapa, uniting academics, student services, fees, and campus communication.',
    description:
      'SHDC BCA Connect is a centralized digital college management platform I am developing for the BCA department of Sri Hari Degree College, Kadapa. The platform aims to simplify academic administration, student services, financial tracking and communication between students, faculty and administrators.',
    problemStatement:
      'Departmental records, attendance, examinations, fee tracking, scholarships, and student communications are frequently scattered across disconnected tools and manual registers.',
    projectGoal:
      'Deliver a unified, role-based digital workspace for BCA students, faculty, and administrators to manage academic and student-service workflows efficiently.',
    contributions: [
      'Designed student and administrative workflows.',
      'Developed responsive role-based dashboards.',
      'Worked on Firebase authentication and database integration.',
      'Developed academic and financial management modules.',
      'Designed digital learning and student service features.',
      'Worked on AI-assisted educational functionality.',
    ],
    featureCountLabel: 'Modules',
    features: [
      { title: 'Student Self-Registration and Login' },
      { title: 'Role-Based Dashboards' },
      { title: 'Student Information Management' },
      { title: 'Faculty Management' },
      { title: 'Attendance Management' },
      { title: 'QR-Based Attendance' },
      { title: 'Examination and Results Management' },
      { title: 'SGPA and CGPA Calculation' },
      { title: 'Fee Management' },
      { title: 'Government Fee Reimbursement Tracking' },
      { title: 'Scholarship Management' },
      { title: 'Digital Library' },
      { title: 'Assignments and Question Papers' },
      { title: 'Online MCQ Practice' },
      { title: 'AI Study Assistant' },
      { title: 'Career and Placement Portal' },
      { title: 'Events and Tour Management' },
      { title: 'Digital Student ID Cards' },
      { title: 'Leave Management' },
      { title: 'Certificate Requests' },
      { title: 'Student Document Vault' },
      { title: 'Student Feedback' },
      { title: 'Student Community' },
      { title: 'Digital Magazine' },
      { title: 'Notifications and Notice Board' },
    ],
    moduleGroups: [
      {
        label: 'Core Modules (Implemented / Active Development)',
        statusTag: 'implemented',
        modules: [
          'Student Self-Registration and Login',
          'Role-Based Dashboards',
          'Student Information Management',
          'Faculty Management',
          'Attendance Management',
          'Examination and Results Management',
          'SGPA and CGPA Calculation',
          'Fee Management',
          'Notifications and Notice Board',
        ],
      },
      {
        label: 'Planned / Pending Modules (Roadmap)',
        statusTag: 'planned',
        modules: [
          'QR-Based Attendance',
          'Government Fee Reimbursement Tracking',
          'Scholarship Management',
          'Digital Library',
          'Assignments and Question Papers',
          'Online MCQ Practice',
          'AI Study Assistant',
          'Career and Placement Portal',
          'Events and Tour Management',
          'Digital Student ID Cards',
          'Leave Management',
          'Certificate Requests',
          'Student Document Vault',
          'Student Feedback',
          'Student Community',
          'Digital Magazine',
        ],
      },
    ],
    techStack: [
      'React.js',
      'TypeScript',
      'Vite',
      'Tailwind CSS',
      'Node.js',
      'Express.js',
      'Firebase Authentication',
      'Cloud Firestore',
      'Firebase Storage',
      'Gemini AI',
    ],
    disclaimer:
      'Independent academic/personal initiative in development. This platform is not officially adopted or deployed by Sri Hari Degree College, Kadapa. No real student records, private documents, or confidential financial data are displayed.',
    syncEnabled: false,
    visualTheme: 'erp',
  },
  {
    id: 'indian-railway-analytics',
    number: '04',
    name: 'Indian Railway — Data Analytics',
    filterCategory: 'Data Analytics',
    ownershipGroup: 'internship',
    ownershipLabel: 'Internship Project',
    organization: 'Sysslan IT Solutions',
    role: 'Data Analytics Intern',
    attributionLabel: 'Contributed by',
    developerName: 'Guruvu Galla Hari',
    devStatus: 'Completed',
    shortDescription:
      'A Python-based railway scheduling analytics project validating 11,113 routes across 186,074 records, computing journey durations, and classifying routes by distance.',
    description:
      'A Python-based railway data analytics project in which I analyzed railway scheduling data to identify route patterns, validate station sequences, calculate journey durations and classify railway routes.',
    problemStatement:
      'Raw railway scheduling datasets contain inconsistent time formats, missing fields, and potential duplicate entries that must be cleaned and validated before deriving reliable route insights.',
    projectGoal:
      'Clean, validate, and analyze railway scheduling records using Python to ensure accurate station ordering and classify routes by total distance.',
    contributions: [
      'Cleaned and standardized railway scheduling data.',
      'Performed route-level analysis using Python.',
      'Validated station ordering using route distances.',
      'Calculated journey durations.',
      'Classified railway routes by distance.',
      'Generated analytical summaries and visualizations.',
    ],
    featureCountLabel: 'Steps',
    features: [
      { title: 'Data Collection and Understanding' },
      { title: 'Data Cleaning and Preprocessing' },
      { title: 'Missing Value Analysis' },
      { title: 'Duplicate Record Handling' },
      { title: 'Time Format Standardization' },
      { title: 'Journey Duration Calculation' },
      { title: 'Station Sequence Validation' },
      { title: 'Distance-Based Route Classification' },
      { title: 'Exploratory Data Analysis' },
      { title: 'Data Visualization' },
    ],
    techStack: ['Python', 'Pandas', 'NumPy', 'Matplotlib', 'Seaborn', 'Google Colab', 'Excel'],
    railwayAnalytics: {
      datasetRecords: 186074,
      datasetColumns: 12,
      totalRoutes: 11113,
      validRoutes: 11113,
      invalidStationOrderRoutes: 0,
      shortRoutes: 7634,
      mediumRoutes: 1275,
      longRoutes: 2204,
    },
    verifiedResults: [
      { label: 'Dataset Records', value: '186,074' },
      { label: 'Dataset Columns', value: '12' },
      { label: 'Total Routes', value: '11,113' },
      { label: 'Valid Routes', value: '11,113' },
      { label: 'Invalid Station-Order Routes', value: '0' },
      { label: 'Short Routes', value: '7,634' },
      { label: 'Medium Routes', value: '1,275' },
      { label: 'Long Routes', value: '2,204' },
    ],
    disclaimer:
      'Internship project completed at Sysslan IT Solutions. Visualizations use only previously recorded aggregate project results; private internship datasets are not published.',
    excelDashboardUrl: '/assets/projects/railway-viewer.html',
    syncEnabled: false,
    visualTheme: 'analytics',
  },
];

// Live-synced subset consumed by existing synchronization endpoints and helpers
export const APPROVED_PROJECTS: readonly BaselineProjectConfig[] = PORTFOLIO_PROJECTS.filter(
  (p): p is PortfolioProjectConfig & { id: ApprovedProjectId; approvedHost: string; deploymentUrl: string } =>
    p.syncEnabled && Boolean(p.approvedHost) && Boolean(p.deploymentUrl)
).map((p) => ({
  id: p.id,
  approvedHost: p.approvedHost,
  name: p.name,
  category: p.filterCategory,
  description: p.description,
  projectGoal: p.projectGoal,
  deploymentUrl: p.deploymentUrl,
  thumbnailUrl: p.thumbnailUrl,
  thumbnailAlt: p.thumbnailAlt,
  features: [...p.features],
  featureCountLabel: p.featureCountLabel,
  detailedModulesLayout: p.id === 'jobhub-pro',
}));

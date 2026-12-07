export type ApprovedProjectId = 'jobhub-pro' | 'healthlead-ai';

export type ProjectAvailabilityStatus =
  | 'online'
  | 'offline'
  | 'checking'
  | 'unable_to_verify';

export interface ProjectFeatureItem {
  title: string;
  description?: string;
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

export const APPROVED_PROJECTS: readonly BaselineProjectConfig[] = [
  {
    id: 'jobhub-pro',
    approvedHost: 'jobhub-pro.ai.studio',
    name: 'JobHub Pro — AI Career Suite',
    category: 'AI-Powered Career Development Platform',
    description:
      'JobHub Pro is an AI-powered career development platform designed to help students and freshers manage their job search in one place.',
    projectGoal:
      'To simplify job searching, resume preparation, and interview practice through a single career management platform.',
    deploymentUrl: 'https://jobhub-pro.ai.studio/',
    featureCountLabel: 'Modules',
    detailedModulesLayout: true,
    features: [
      {
        title: 'Job Tracker',
        description: 'Manage job applications, company details, and application status.',
      },
      {
        title: 'Resume Builder',
        description: 'Create and edit professional resumes.',
      },
      {
        title: 'ATS Score Checker',
        description: 'Compare resumes with job descriptions and identify missing keywords.',
      },
      {
        title: 'Job Description-Based Resume Customization',
        description: 'Tailor resume content according to specific job requirements.',
      },
      {
        title: 'AI Interview Coaching',
        description:
          'Practise HR and technical interview questions and improve interview preparation.',
      },
    ],
  },
  {
    id: 'healthlead-ai',
    approvedHost: 'healthlead-ai.ai.studio',
    name: 'HealthLead AI — Healthcare Lead Generation & Intelligence Engine',
    category: 'Artificial Intelligence | Healthcare | Business Intelligence',
    description:
      'HealthLead AI is an AI-powered healthcare lead generation and business intelligence platform designed to discover healthcare organizations, analyze their digital presence, identify business opportunities, and manage potential leads.',
    deploymentUrl: 'https://healthlead-ai.ai.studio/',
    thumbnailUrl: '/assets/healthlead-ai-thumbnail.jpg',
    thumbnailAlt:
      'HealthLead AI — Healthcare Lead Generation and Intelligence Engine visualization',
    featureCountLabel: 'Features',
    detailedModulesLayout: false,
    features: [
      { title: 'Healthcare lead discovery' },
      { title: 'Location and category-based search' },
      { title: 'Healthcare business research' },
      { title: 'Website and SEO analysis' },
      { title: 'AI-powered business opportunity insights' },
      { title: 'Lead management' },
      { title: 'Priority and status tracking' },
      { title: 'CSV export' },
      { title: 'User authentication' },
      { title: 'Analytics dashboard' },
    ],
  },
];

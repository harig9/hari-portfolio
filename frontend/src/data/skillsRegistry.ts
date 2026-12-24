/**
 * Centralized Technical Skills & Icon Registry
 * Single source of truth for all 8 confirmed skill categories and local SVG assets.
 * No duplicate skill records exist within any category.
 */

export type SkillCategoryId =
  | 'frontend'
  | 'backend'
  | 'databases'
  | 'programming'
  | 'ai'
  | 'analytics'
  | 'cloud'
  | 'tools';

export type SkillFilterId = 'all' | SkillCategoryId;

export type SkillIconTreatment = 'color' | 'mono-dark' | 'dark-plate' | 'dark-brighten';

export interface SkillItem {
  readonly id: string;
  readonly name: string;
  readonly icon: string;
  readonly alt: string;
  readonly iconTreatment?: SkillIconTreatment;
  readonly isConceptIcon?: boolean;
}

export interface SkillCategory {
  readonly id: SkillCategoryId;
  readonly filterLabel: string;
  readonly title: string;
  readonly description: string;
  readonly icon: string;
  readonly iconAlt: string;
  readonly accent: string;
  readonly skills: readonly SkillItem[];
}

const ICON_BASE = '/assets/icons/skills';

export const SKILL_CATEGORIES: readonly SkillCategory[] = [
  {
    id: 'frontend',
    filterLabel: 'Frontend',
    title: 'Frontend Development',
    description: 'Responsive, accessible user interfaces and modern styling frameworks',
    icon: `${ICON_BASE}/cat-frontend.svg`,
    iconAlt: 'Frontend Development category icon',
    accent: '#06b6d4',
    skills: [
      { id: 'html5', name: 'HTML5', icon: `${ICON_BASE}/html5.svg`, alt: 'HTML5 logo' },
      { id: 'css3', name: 'CSS3', icon: `${ICON_BASE}/css3.svg`, alt: 'CSS3 logo' },
      { id: 'javascript', name: 'JavaScript', icon: `${ICON_BASE}/javascript.svg`, alt: 'JavaScript logo' },
      { id: 'react', name: 'React.js', icon: `${ICON_BASE}/react.svg`, alt: 'React.js logo' },
      { id: 'tailwindcss', name: 'Tailwind CSS', icon: `${ICON_BASE}/tailwindcss.svg`, alt: 'Tailwind CSS logo' },
      { id: 'bootstrap', name: 'Bootstrap', icon: `${ICON_BASE}/bootstrap.svg`, alt: 'Bootstrap logo' },
      {
        id: 'responsive-web-design',
        name: 'Responsive Web Design',
        icon: `${ICON_BASE}/responsive-design.svg`,
        alt: 'Responsive Web Design icon',
        isConceptIcon: true,
      },
    ],
  },
  {
    id: 'backend',
    filterLabel: 'Backend',
    title: 'Backend Development',
    description: 'Server-side runtimes, Express routing, and RESTful integrations',
    icon: `${ICON_BASE}/cat-backend.svg`,
    iconAlt: 'Backend Development category icon',
    accent: '#22c55e',
    skills: [
      { id: 'nodejs', name: 'Node.js', icon: `${ICON_BASE}/nodejs.svg`, alt: 'Node.js logo' },
      {
        id: 'expressjs',
        name: 'Express.js',
        icon: `${ICON_BASE}/express.svg`,
        alt: 'Express.js logo',
        iconTreatment: 'mono-dark',
      },
      {
        id: 'rest-apis',
        name: 'REST APIs',
        icon: `${ICON_BASE}/rest-apis.svg`,
        alt: 'REST APIs icon',
        isConceptIcon: true,
      },
      {
        id: 'api-integration',
        name: 'API Integration',
        icon: `${ICON_BASE}/api-integration.svg`,
        alt: 'API Integration icon',
        isConceptIcon: true,
      },
    ],
  },
  {
    id: 'databases',
    filterLabel: 'Databases',
    title: 'Databases',
    description: 'Relational SQL databases and cloud document stores',
    icon: `${ICON_BASE}/cat-databases.svg`,
    iconAlt: 'Databases category icon',
    accent: '#3b82f6',
    skills: [
      {
        id: 'mysql',
        name: 'MySQL',
        icon: `${ICON_BASE}/mysql.svg`,
        alt: 'MySQL logo',
        iconTreatment: 'dark-brighten',
      },
      { id: 'mongodb', name: 'MongoDB', icon: `${ICON_BASE}/mongodb.svg`, alt: 'MongoDB logo' },
      { id: 'sqlite', name: 'SQLite', icon: `${ICON_BASE}/sqlite.svg`, alt: 'SQLite logo' },
      {
        id: 'firebase-firestore',
        name: 'Firebase Firestore',
        icon: `${ICON_BASE}/firebase.svg`,
        alt: 'Firebase Firestore logo',
      },
    ],
  },
  {
    id: 'programming',
    filterLabel: 'Programming',
    title: 'Programming Languages',
    description: 'Core languages for software engineering, querying, and scripting',
    icon: `${ICON_BASE}/cat-programming.svg`,
    iconAlt: 'Programming Languages category icon',
    accent: '#f59e0b',
    skills: [
      { id: 'python', name: 'Python', icon: `${ICON_BASE}/python.svg`, alt: 'Python logo' },
      { id: 'javascript', name: 'JavaScript', icon: `${ICON_BASE}/javascript.svg`, alt: 'JavaScript logo' },
      { id: 'java-fundamentals', name: 'Java Fundamentals', icon: `${ICON_BASE}/java.svg`, alt: 'Java logo' },
      { id: 'sql', name: 'SQL', icon: `${ICON_BASE}/sql.svg`, alt: 'SQL database query icon', isConceptIcon: true },
    ],
  },
  {
    id: 'ai',
    filterLabel: 'Artificial Intelligence',
    title: 'Artificial Intelligence',
    description: 'Generative AI workflows, prompting, and Gemini API integration',
    icon: `${ICON_BASE}/cat-ai.svg`,
    iconAlt: 'Artificial Intelligence category icon',
    accent: '#a855f7',
    skills: [
      {
        id: 'generative-ai',
        name: 'Generative AI',
        icon: `${ICON_BASE}/generative-ai.svg`,
        alt: 'Generative AI icon',
        isConceptIcon: true,
      },
      {
        id: 'prompt-engineering',
        name: 'Prompt Engineering',
        icon: `${ICON_BASE}/prompt-engineering.svg`,
        alt: 'Prompt Engineering icon',
        isConceptIcon: true,
      },
      {
        id: 'gemini-api-integration',
        name: 'Gemini API Integration',
        icon: `${ICON_BASE}/gemini.svg`,
        alt: 'Google Gemini logo',
      },
      {
        id: 'ai-assisted-development',
        name: 'AI-Assisted Development',
        icon: `${ICON_BASE}/ai-dev.svg`,
        alt: 'AI-Assisted Development icon',
        isConceptIcon: true,
      },
    ],
  },
  {
    id: 'analytics',
    filterLabel: 'Data Analytics',
    title: 'Data Analytics',
    description: 'Data cleaning, exploratory analysis, spreadsheets, and visualization',
    icon: `${ICON_BASE}/cat-analytics.svg`,
    iconAlt: 'Data Analytics category icon',
    accent: '#10b981',
    skills: [
      {
        id: 'pandas',
        name: 'Pandas',
        icon: `${ICON_BASE}/pandas.svg`,
        alt: 'Pandas logo',
        iconTreatment: 'dark-plate',
      },
      { id: 'numpy', name: 'NumPy', icon: `${ICON_BASE}/numpy.svg`, alt: 'NumPy logo' },
      { id: 'matplotlib', name: 'Matplotlib', icon: `${ICON_BASE}/matplotlib.svg`, alt: 'Matplotlib logo' },
      { id: 'seaborn', name: 'Seaborn', icon: `${ICON_BASE}/seaborn.svg`, alt: 'Seaborn logo' },
      {
        id: 'microsoft-excel',
        name: 'Microsoft Excel',
        icon: `${ICON_BASE}/microsoft-excel.svg`,
        alt: 'Microsoft Excel logo',
      },
      {
        id: 'data-cleaning',
        name: 'Data Cleaning',
        icon: `${ICON_BASE}/data-cleaning.svg`,
        alt: 'Data Cleaning icon',
        isConceptIcon: true,
      },
      {
        id: 'eda',
        name: 'Exploratory Data Analysis (EDA)',
        icon: `${ICON_BASE}/eda.svg`,
        alt: 'Exploratory Data Analysis icon',
        isConceptIcon: true,
      },
      {
        id: 'data-visualization',
        name: 'Data Visualization',
        icon: `${ICON_BASE}/data-viz.svg`,
        alt: 'Data Visualization icon',
        isConceptIcon: true,
      },
      {
        id: 'data-interpretation',
        name: 'Data Interpretation',
        icon: `${ICON_BASE}/data-interpretation.svg`,
        alt: 'Data Interpretation icon',
        isConceptIcon: true,
      },
    ],
  },
  {
    id: 'cloud',
    filterLabel: 'Cloud & Deployment',
    title: 'Cloud & Deployment',
    description: 'Authentication, cloud file storage, hosting, and cloud basics',
    icon: `${ICON_BASE}/cat-cloud.svg`,
    iconAlt: 'Cloud & Deployment category icon',
    accent: '#38bdf8',
    skills: [
      {
        id: 'firebase-authentication',
        name: 'Firebase Authentication',
        icon: `${ICON_BASE}/firebase-auth.svg`,
        alt: 'Firebase Authentication icon',
        isConceptIcon: true,
      },
      {
        id: 'firebase-storage',
        name: 'Firebase Storage',
        icon: `${ICON_BASE}/firebase-storage.svg`,
        alt: 'Firebase Storage icon',
        isConceptIcon: true,
      },
      {
        id: 'vercel',
        name: 'Vercel',
        icon: `${ICON_BASE}/vercel.svg`,
        alt: 'Vercel logo',
        iconTreatment: 'mono-dark',
      },
      {
        id: 'cloud-computing-fundamentals',
        name: 'Cloud Computing Fundamentals',
        icon: `${ICON_BASE}/cloud-computing.svg`,
        alt: 'Cloud Computing Fundamentals icon',
        isConceptIcon: true,
      },
    ],
  },
  {
    id: 'tools',
    filterLabel: 'Developer Tools',
    title: 'Developer Tools',
    description: 'Version control, editors, notebooks, and AI development environments',
    icon: `${ICON_BASE}/cat-tools.svg`,
    iconAlt: 'Developer Tools category icon',
    accent: '#8b5cf6',
    skills: [
      { id: 'git', name: 'Git', icon: `${ICON_BASE}/git.svg`, alt: 'Git logo' },
      {
        id: 'github',
        name: 'GitHub',
        icon: `${ICON_BASE}/github.svg`,
        alt: 'GitHub logo',
        iconTreatment: 'mono-dark',
      },
      {
        id: 'vscode',
        name: 'Visual Studio Code',
        icon: `${ICON_BASE}/vscode.svg`,
        alt: 'Visual Studio Code logo',
      },
      {
        id: 'google-colab',
        name: 'Google Colab',
        icon: `${ICON_BASE}/google-colab.svg`,
        alt: 'Google Colab logo',
      },
      {
        id: 'google-ai-studio',
        name: 'Google AI Studio',
        icon: `${ICON_BASE}/google-ai-studio.svg`,
        alt: 'Google AI Studio logo',
      },
    ],
  },
];

export interface SkillFilterOption {
  readonly id: SkillFilterId;
  readonly label: string;
  readonly count: number;
}

export function getTotalSkillEntries(): number {
  return SKILL_CATEGORIES.reduce((sum, category) => sum + category.skills.length, 0);
}

export function getUniqueSkillIds(): string[] {
  const seen = new Set<string>();
  SKILL_CATEGORIES.forEach((category) => {
    category.skills.forEach((skill) => seen.add(skill.id));
  });
  return Array.from(seen);
}

export function getSkillFilterOptions(): SkillFilterOption[] {
  const uniqueCount = getUniqueSkillIds().length;
  return [
    { id: 'all', label: 'All Skills', count: uniqueCount },
    ...SKILL_CATEGORIES.map((category) => ({
      id: category.id,
      label: category.filterLabel,
      count: category.skills.length,
    })),
  ];
}

/**
 * Guruvu Galla Hari — My Learning Journey Data Store
 * ==================================================
 * Add new daily learning entries to the `LEARNING_ENTRIES` array below.
 * The dashboard metrics, activity calendar, filters, syntax highlighting,
 * screenshots modal, and timeline update automatically without touching HTML/CSS.
 */

export type LearningCategoryName =
  | 'Python'
  | 'SQL'
  | 'NumPy'
  | 'Pandas'
  | 'Mathematics and Statistics'
  | 'Machine Learning'
  | 'Deep Learning'
  | 'Natural Language Processing'
  | 'Generative AI'
  | 'LLMs'
  | 'RAG'
  | 'AI Agents'
  | 'AI Deployment';

export type LearningEntryStatus = 'completed' | 'in-progress' | 'planned';

export interface LearningCategory {
  id: LearningCategoryName;
  label: LearningCategoryName;
  phase: string;
  plannedFocus: string;
}

export interface LearningCodeSnippet {
  title: string;
  language: string;
  filename?: string;
  code: string;
}

export interface LearningScreenshot {
  /** Place images in public/assets/learning/ and reference as '/assets/learning/your-file.png' */
  src: string;
  alt: string;
  caption?: string;
}

export interface LearningExercise {
  title: string;
  completed: boolean;
  summary?: string;
}

export interface LearningMiniProject {
  title: string;
  summary: string;
  features?: string[];
  sampleOutput?: Array<{ label: string; value: string }>;
  repoUrl?: string;
  demoUrl?: string;
}

export interface LearningNotes {
  /** Short readable excerpt shown directly inside the expandable Notes Preview */
  previewText?: string;
  /** Place PDF/Markdown notes in public/assets/learning/ and reference as '/assets/learning/day-01-notes.pdf' */
  fileUrl?: string;
  fileName?: string;
}

export interface LearningEntry {
  id: string;
  day: number;
  /** ISO date format YYYY-MM-DD */
  date: string;
  title: string;
  description: string;
  category: LearningCategoryName;
  challenge?: string;
  tools?: string[];
  status: LearningEntryStatus;
  /** Set to false to keep an entry as an unpublished draft */
  published: boolean;
  concepts: string[];
  codeSnippets: LearningCodeSnippet[];
  screenshots: LearningScreenshot[];
  exercises: LearningExercise[];
  miniProjects: LearningMiniProject[];
  notes: LearningNotes | null;
  /** Actual LinkedIn post URL (e.g., https://www.linkedin.com/posts/...) */
  linkedinPostUrl: string | null;
  /** Optional official LinkedIn embed URL (https://www.linkedin.com/embed/feed/update/urn:li:...) */
  linkedinEmbedUrl: string | null;
  /** Optional GitHub file or repository URL */
  githubCodeUrl: string | null;
  tags: string[];
}

export const LEARNING_JOURNEY_META = {
  title: 'My Learning Journey',
  subtitle: 'From Python Beginner to AI Engineer',
  startDate: '2026-12-04',
  careerGoal: 'AI Engineer',
  currentLearning: 'Python Programming',
  challengeName: '20-Day Python Learning Challenge',
  challengeTotalDays: 20,
  linkedinProfileUrl: 'https://www.linkedin.com/in/guruvu-galla-hari/',
} as const;

/**
 * Planned AI Engineer learning categories.
 * Categories without completed entries are displayed as planned topics, not completed skills.
 */
export const LEARNING_CATEGORIES: readonly LearningCategory[] = [
  {
    id: 'Python',
    label: 'Python',
    phase: 'Foundation',
    plannedFocus: 'Core syntax, data structures, OOP, scripting, and problem solving',
  },
  {
    id: 'SQL',
    label: 'SQL',
    phase: 'Foundation',
    plannedFocus: 'Analytical querying, joins, aggregations, and data extraction',
  },
  {
    id: 'NumPy',
    label: 'NumPy',
    phase: 'Data Stack',
    plannedFocus: 'Vectorized arrays, numerical computing, and matrix operations',
  },
  {
    id: 'Pandas',
    label: 'Pandas',
    phase: 'Data Stack',
    plannedFocus: 'DataFrames, cleaning, exploratory analysis, and feature preparation',
  },
  {
    id: 'Mathematics and Statistics',
    label: 'Mathematics and Statistics',
    phase: 'Data Stack',
    plannedFocus: 'Linear algebra, probability, distributions, and calculus intuition',
  },
  {
    id: 'Machine Learning',
    label: 'Machine Learning',
    phase: 'Core AI',
    plannedFocus: 'Supervised & unsupervised models, evaluation metrics, and scikit-learn',
  },
  {
    id: 'Deep Learning',
    label: 'Deep Learning',
    phase: 'Core AI',
    plannedFocus: 'Neural networks, backpropagation, CNNs, and PyTorch fundamentals',
  },
  {
    id: 'Natural Language Processing',
    label: 'Natural Language Processing',
    phase: 'Core AI',
    plannedFocus: 'Text preprocessing, embeddings, transformers, and language tasks',
  },
  {
    id: 'Generative AI',
    label: 'Generative AI',
    phase: 'Applied AI',
    plannedFocus: 'Prompt engineering, multimodal workflows, and generative applications',
  },
  {
    id: 'LLMs',
    label: 'LLMs',
    phase: 'Applied AI',
    plannedFocus: 'Large language model architectures, fine-tuning, and evaluation',
  },
  {
    id: 'RAG',
    label: 'RAG',
    phase: 'Applied AI',
    plannedFocus: 'Document chunking, vector databases, and retrieval-augmented generation',
  },
  {
    id: 'AI Agents',
    label: 'AI Agents',
    phase: 'Applied AI',
    plannedFocus: 'Tool calling, multi-step reasoning, and autonomous task workflows',
  },
  {
    id: 'AI Deployment',
    label: 'AI Deployment',
    phase: 'Production',
    plannedFocus: 'API serving, monitoring, evaluation pipelines, and scalable hosting',
  },
] as const;

/**
 * Daily Learning Entries
 * ----------------------
 * Entries are automatically sorted newest-first on the portfolio.
 * Place coding screenshots in public/assets/learning/ and reference them as '/assets/learning/<filename>'.
 */
export const LEARNING_ENTRIES: LearningEntry[] = [
  {
    id: 'day-01-python-fundamentals',
    day: 1,
    date: '2026-12-04',
    title: 'Python Fundamentals',
    description: 'Beginning my Python programming and AI Engineer learning journey.',
    category: 'Python',
    challenge: '20-Day Python Learning Challenge',
    status: 'completed',
    published: true,
    concepts: [],
    codeSnippets: [],
    screenshots: [],
    exercises: [],
    miniProjects: [],
    notes: null,
    linkedinPostUrl: null,
    linkedinEmbedUrl: null,
    githubCodeUrl: null,
    tags: ['Python'],
  },
  {
    id: 'day-02-python-operators',
    day: 2,
    date: '2026-12-05',
    title: 'Python Operators',
    description: 'Learning Python operators, arithmetic calculations, and practical coding exercises.',
    category: 'Python',
    challenge: '20-Day Python Learning Challenge',
    status: 'completed',
    published: true,
    concepts: [],
    codeSnippets: [],
    screenshots: [],
    exercises: [],
    miniProjects: [],
    notes: null,
    linkedinPostUrl: null,
    linkedinEmbedUrl: null,
    githubCodeUrl: null,
    tags: ['Python'],
  },
  {
    id: 'day-03-python-type-casting',
    day: 3,
    date: '2026-12-07',
    title: 'Python Type Casting',
    description:
      'Completed Day 3 of the 20-Day Python Learning Challenge focused on Python data types, type inspection, explicit type casting, and building the Student Result Calculator mini-project in Google Colab.',
    category: 'Python',
    challenge: '20-Day Python Learning Challenge',
    tools: ['Python', 'Google Colab'],
    status: 'completed',
    published: true,
    concepts: [
      'Python data types',
      'Integer, String, Float and Tuple',
      'Checking data types using the type() function',
      'Type casting using int() and float()',
      'Converting user input into integer values',
    ],
    codeSnippets: [],
    // Attach your 3 screenshots to public/assets/learning/ (with personal roll number hidden) and list them here:
    // 1. '/assets/learning/day-03-type-casting-practice.png' — Python Type Casting practice
    // 2. '/assets/learning/day-03-student-result-code.png' — Student Result Calculator source code
    // 3. '/assets/learning/day-03-student-result-output.png' — Student Result Calculator output (roll number hidden)
    screenshots: [],
    exercises: [],
    miniProjects: [
      {
        title: 'Student Result Calculator',
        summary:
          'Practical Python mini-project built in Google Colab to process five subject marks, compute total/average/percentage, and verify pass status.',
        features: [
          'Accept student name and roll number',
          'Accept marks for five subjects',
          'Convert input values into integers',
          'Calculate total marks',
          'Calculate average and percentage',
          'Check pass status using a minimum of 35 marks in each subject',
          'Display a formatted student result',
        ],
        sampleOutput: [
          { label: 'Total Marks', value: '327/500' },
          { label: 'Average', value: '65.4' },
          { label: 'Percentage', value: '65.40%' },
          { label: 'Passed', value: 'True' },
        ],
      },
    ],
    notes: null,
    linkedinPostUrl: null,
    linkedinEmbedUrl: null,
    githubCodeUrl: null,
    tags: ['Python', 'Google Colab', 'Type Casting'],
  },
];

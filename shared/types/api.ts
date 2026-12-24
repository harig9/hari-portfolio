export interface ApiErrorPayload {
  ok: false;
  error: string;
  code?: string;
  errors?: Array<{ field?: string; message?: string }>;
}

export interface HealthResponse {
  ok: true;
  status: 'healthy';
  service: string;
  version: string;
  environment: string;
  timestamp: string;
  uptimeSeconds: number;
}

export interface ContactRequestPayload {
  name: string;
  email: string;
  subject: string;
  message: string;
}

export interface ContactResponsePayload {
  ok: boolean;
  unconfigured?: boolean;
  message?: string;
  error?: string;
  errors?: Array<{ field?: string; message?: string }>;
}

export type ApprovedProjectId = 'jobhub-pro' | 'healthlead-ai';
export type ProjectAvailabilityStatus = 'online' | 'offline' | 'checking' | 'unable_to_verify';

export interface ValidatedFeatureItem {
  title: string;
  description?: string;
}

export interface ValidatedReleaseNote {
  version?: string;
  date?: string;
  summary: string;
}

export interface ValidatedScreenshot {
  url: string;
  alt: string;
  caption?: string;
}

export interface ValidatedProjectMetadata {
  name?: string;
  subtitle?: string;
  category?: string;
  description?: string;
  projectGoal?: string;
  features?: ValidatedFeatureItem[];
  techStack?: string[];
  version?: string;
  lastUpdated?: string;
  releaseNotes?: ValidatedReleaseNote[];
  screenshots?: ValidatedScreenshot[];
  deploymentUrl?: string;
  reportedStatus?: string;
}

export interface ProjectSyncResult {
  projectId: ApprovedProjectId;
  deploymentUrl: string;
  availability: ProjectAvailabilityStatus;
  httpStatus: number | null;
  checkedAt: string;
  metadataSource: 'live_metadata' | 'deployment_only';
  metadataEndpoint: string | null;
  deploymentLastModified: string | null;
  metadata: ValidatedProjectMetadata | null;
  error?: string;
}

export interface ProjectSyncSingleResponse {
  ok: true;
  syncedAt: string;
  project: ProjectSyncResult;
}

export interface ProjectSyncAllResponse {
  ok: true;
  syncedAt: string;
  projects: ProjectSyncResult[];
}

export interface AssetsStatusResponse {
  ok: true;
  photo: boolean;
  certificates: Record<string, boolean>;
  certificateImages: Record<string, boolean>;
  certificateThumbnails: Record<string, boolean>;
  railwayViewer: boolean;
  resumeUrl: string;
}

export interface ApprovedGitHubProfile {
  ok: true;
  username: ApprovedGitHubUsername;
  fetchedAt: string;
  fromCache: boolean;
  staleWarning?: string;
  user: Record<string, unknown>;
  repos: Array<Record<string, unknown>>;
}

export type ApprovedGitHubUsername = 'harig9' | 'guruvugallahari9';

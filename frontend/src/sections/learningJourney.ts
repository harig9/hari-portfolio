import {
  LEARNING_CATEGORIES,
  LEARNING_ENTRIES,
  LEARNING_JOURNEY_META,
  type LearningCategoryName,
  type LearningEntry,
  type LearningEntryStatus,
  type LearningScreenshot,
} from '../data/learningJourney.ts';

interface LearningStats {
  totalLearningDays: number;
  totalLoggedLessons: number;
  completedLessons: number;
  challengeTotalDays: number;
  remainingChallengeDays: number;
  inProgressLessons: number;
  completedExercises: number;
  totalExercises: number;
  currentTopic: string;
  currentCategory: string;
  currentStreak: number;
  longestStreak: number;
  overallProgressPercent: number;
  activeCategoriesCount: number;
  totalCategoriesCount: number;
  categoryCounts: Map<LearningCategoryName, { total: number; completed: number }>;
}

interface FilterState {
  query: string;
  category: 'all' | LearningCategoryName;
  status: 'all' | LearningEntryStatus;
}

const MS_PER_DAY = 86_400_000;

function esc(value: unknown): string {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function sanitizeExternalUrl(raw: string | null | undefined): string {
  if (typeof raw !== 'string' || !raw.trim()) return '';
  try {
    const parsed = new URL(raw.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed.toString() : '';
  } catch {
    return '';
  }
}

function sanitizeAssetOrExternalUrl(raw: string | null | undefined): string {
  if (typeof raw !== 'string' || !raw.trim()) return '';
  const trimmed = raw.trim();
  if (trimmed.startsWith('/assets/') && !trimmed.includes('..')) {
    return encodeURI(trimmed);
  }
  return sanitizeExternalUrl(trimmed);
}

function sanitizeLinkedInPostUrl(raw: string | null | undefined): string {
  const safe = sanitizeExternalUrl(raw);
  if (!safe) return '';
  try {
    const parsed = new URL(safe);
    const host = parsed.hostname.toLowerCase();
    if (host === 'linkedin.com' || host.endsWith('.linkedin.com')) {
      return parsed.toString();
    }
  } catch {
    return '';
  }
  return '';
}

function resolveOfficialLinkedInEmbedUrl(
  postUrl: string | null | undefined,
  explicitEmbedUrl: string | null | undefined
): string {
  const safeExplicit = sanitizeExternalUrl(explicitEmbedUrl);
  if (safeExplicit) {
    try {
      const parsed = new URL(safeExplicit);
      const host = parsed.hostname.toLowerCase();
      if (
        (host === 'www.linkedin.com' || host === 'linkedin.com') &&
        parsed.pathname.startsWith('/embed/feed/update/')
      ) {
        return parsed.toString();
      }
    } catch {
      // Ignore invalid explicit embed URL
    }
  }

  const safePost = sanitizeLinkedInPostUrl(postUrl);
  if (!safePost) return '';

  const urnMatch = safePost.match(/urn:li:(activity|ugcPost|share):(\d+)/i);
  if (urnMatch) {
    return `https://www.linkedin.com/embed/feed/update/urn:li:${urnMatch[1]}:${urnMatch[2]}`;
  }

  const activityMatch = safePost.match(/activity-(\d+)/i);
  if (activityMatch) {
    return `https://www.linkedin.com/embed/feed/update/urn:li:activity:${activityMatch[1]}`;
  }

  return '';
}

function parseIsoDateUtc(isoDate: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const utc = Date.UTC(year, month, day);
  return Number.isNaN(utc) ? null : utc;
}

function toIsoDateUtc(utcMs: number): string {
  const d = new Date(utcMs);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatReadableDate(isoDate: string): string {
  const utc = parseIsoDateUtc(isoDate);
  if (utc === null) return isoDate;
  return new Date(utc).toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

function formatShortDate(isoDate: string): string {
  const utc = parseIsoDateUtc(isoDate);
  if (utc === null) return isoDate;
  return new Date(utc).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

function formatStatusLabel(status: LearningEntryStatus): string {
  if (status === 'completed') return 'Completed';
  if (status === 'in-progress') return 'In Progress';
  return 'Planned';
}

function getPublishedEntriesSorted(): LearningEntry[] {
  return LEARNING_ENTRIES.filter((entry) => entry.published !== false).sort((a, b) => {
    if (b.day !== a.day) return b.day - a.day;
    const dateA = parseIsoDateUtc(a.date) ?? 0;
    const dateB = parseIsoDateUtc(b.date) ?? 0;
    return dateB - dateA;
  });
}

function computeLearningStats(entries: LearningEntry[]): LearningStats {
  const uniqueDates = new Set<number>();
  let completedLessons = 0;
  let inProgressLessons = 0;
  let completedExercises = 0;
  let totalExercises = 0;

  const categoryCounts = new Map<LearningCategoryName, { total: number; completed: number }>();
  LEARNING_CATEGORIES.forEach((cat) => {
    categoryCounts.set(cat.id, { total: 0, completed: 0 });
  });

  entries.forEach((entry) => {
    const utc = parseIsoDateUtc(entry.date);
    if (utc !== null) uniqueDates.add(utc);

    if (entry.status === 'completed') completedLessons += 1;
    if (entry.status === 'in-progress') inProgressLessons += 1;

    if (Array.isArray(entry.exercises)) {
      totalExercises += entry.exercises.length;
      completedExercises += entry.exercises.filter((ex) => ex.completed).length;
    }

    const bucket = categoryCounts.get(entry.category) || { total: 0, completed: 0 };
    bucket.total += 1;
    if (entry.status === 'completed') bucket.completed += 1;
    categoryCounts.set(entry.category, bucket);
  });

  // Compute exact consecutive-day streaks from logged learning dates
  const sortedAscDates = Array.from(uniqueDates).sort((a, b) => a - b);
  let longestStreak = 0;
  let run = 0;
  for (let i = 0; i < sortedAscDates.length; i += 1) {
    if (i === 0 || sortedAscDates[i] - sortedAscDates[i - 1] === MS_PER_DAY) {
      run += 1;
    } else {
      run = 1;
    }
    if (run > longestStreak) longestStreak = run;
  }

  let currentStreak = 0;
  if (sortedAscDates.length > 0) {
    currentStreak = 1;
    for (let i = sortedAscDates.length - 1; i > 0; i -= 1) {
      if (sortedAscDates[i] - sortedAscDates[i - 1] === MS_PER_DAY) {
        currentStreak += 1;
      } else {
        break;
      }
    }
  }

  const latestInProgress = entries.find((e) => e.status === 'in-progress');
  const latestEntry = entries[0];
  const currentTopic =
    latestInProgress?.title || latestEntry?.title || LEARNING_JOURNEY_META.currentLearning;
  const currentCategory =
    latestInProgress?.category || latestEntry?.category || 'Python';

  const totalLoggedLessons = entries.length;
  const challengeTotalDays = LEARNING_JOURNEY_META.challengeTotalDays;
  const remainingChallengeDays = Math.max(0, challengeTotalDays - completedLessons);
  const overallProgressPercent =
    challengeTotalDays > 0
      ? Math.min(100, Math.round((completedLessons / challengeTotalDays) * 100))
      : 0;

  let activeCategoriesCount = 0;
  categoryCounts.forEach((counts) => {
    if (counts.total > 0) activeCategoriesCount += 1;
  });

  return {
    totalLearningDays: uniqueDates.size,
    totalLoggedLessons,
    completedLessons,
    challengeTotalDays,
    remainingChallengeDays,
    inProgressLessons,
    completedExercises,
    totalExercises,
    currentTopic,
    currentCategory,
    currentStreak,
    longestStreak,
    overallProgressPercent,
    activeCategoriesCount,
    totalCategoriesCount: LEARNING_CATEGORIES.length,
    categoryCounts,
  };
}

/* --------------------------------------------------------------------------
   Safe Python / Code Syntax Highlighter (Zero Dependencies, 100% Escaped)
   -------------------------------------------------------------------------- */
const PYTHON_KEYWORDS = new Set([
  'False', 'None', 'True', 'and', 'as', 'assert', 'async', 'await', 'break',
  'case', 'class', 'continue', 'def', 'del', 'elif', 'else', 'except',
  'finally', 'for', 'from', 'global', 'if', 'import', 'in', 'is', 'lambda',
  'match', 'nonlocal', 'not', 'or', 'pass', 'raise', 'return', 'try',
  'while', 'with', 'yield',
]);

const PYTHON_BUILTINS = new Set([
  'abs', 'all', 'any', 'bool', 'dict', 'enumerate', 'filter', 'float',
  'format', 'input', 'int', 'isinstance', 'len', 'list', 'map', 'max',
  'min', 'open', 'print', 'range', 'round', 'set', 'sorted', 'str', 'sum',
  'tuple', 'type', 'zip',
]);

const PY_TOKEN_REGEX =
  /(#[^\n]*)|([furbFURB]{0,2}(?:"""[\s\S]*?"""|'''[\s\S]*?'''|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'))|(@[A-Za-z_][A-Za-z0-9_.]*)|(\b(?:0[xXbBoO][0-9a-fA-F_]+|\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)\b)|(\b[A-Za-z_][A-Za-z0-9_]*\b)/g;

function highlightCode(code: string, language: string): string {
  const normalizedLang = (language || 'python').toLowerCase();
  if (normalizedLang !== 'python' && normalizedLang !== 'py') {
    return esc(code);
  }

  let output = '';
  let lastIndex = 0;
  let prevKeyword = '';

  for (const match of code.matchAll(PY_TOKEN_REGEX)) {
    const idx = match.index ?? 0;
    if (idx > lastIndex) {
      output += esc(code.slice(lastIndex, idx));
    }

    const [full, comment, strLit, decorator, numLit, ident] = match;
    if (comment) {
      output += `<span class="py-tok-comment">${esc(comment)}</span>`;
      prevKeyword = '';
    } else if (strLit) {
      output += `<span class="py-tok-string">${esc(strLit)}</span>`;
      prevKeyword = '';
    } else if (decorator) {
      output += `<span class="py-tok-decorator">${esc(decorator)}</span>`;
      prevKeyword = '';
    } else if (numLit) {
      output += `<span class="py-tok-number">${esc(numLit)}</span>`;
      prevKeyword = '';
    } else if (ident) {
      if (PYTHON_KEYWORDS.has(ident)) {
        output += `<span class="py-tok-keyword">${esc(ident)}</span>`;
        prevKeyword = ident === 'def' || ident === 'class' ? ident : '';
      } else if (prevKeyword === 'def' || prevKeyword === 'class') {
        output += `<span class="py-tok-def">${esc(ident)}</span>`;
        prevKeyword = '';
      } else if (PYTHON_BUILTINS.has(ident)) {
        output += `<span class="py-tok-builtin">${esc(ident)}</span>`;
        prevKeyword = '';
      } else {
        output += esc(ident);
        prevKeyword = '';
      }
    } else {
      output += esc(full);
    }

    lastIndex = idx + full.length;
  }

  if (lastIndex < code.length) {
    output += esc(code.slice(lastIndex));
  }

  return output;
}

async function copyText(text: string): Promise<boolean> {
  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below
    }
  }
  const helper = document.createElement('textarea');
  helper.value = text;
  helper.setAttribute('readonly', '');
  helper.style.position = 'fixed';
  helper.style.opacity = '0';
  helper.style.pointerEvents = 'none';
  document.body.appendChild(helper);
  helper.select();
  let ok = false;
  try {
    ok = document.execCommand('copy');
  } catch {
    ok = false;
  }
  document.body.removeChild(helper);
  return ok;
}

/* --------------------------------------------------------------------------
   GitHub-Style Learning Activity Calendar Builder
   -------------------------------------------------------------------------- */
function buildActivityCalendarHtml(entries: LearningEntry[]): string {
  const byDate = new Map<string, LearningEntry[]>();
  entries.forEach((entry) => {
    const utc = parseIsoDateUtc(entry.date);
    if (utc === null) return;
    const key = toIsoDateUtc(utc);
    const list = byDate.get(key) || [];
    list.push(entry);
    byDate.set(key, list);
  });

  const startUtc = parseIsoDateUtc(LEARNING_JOURNEY_META.startDate) ?? Date.UTC(2026, 11, 4);
  let maxUtc = startUtc;
  entries.forEach((entry) => {
    const utc = parseIsoDateUtc(entry.date);
    if (utc !== null && utc > maxUtc) maxUtc = utc;
  });

  const totalWeeks = 18;
  const windowSpanDays = totalWeeks * 7;

  // Align start of grid to Sunday of the start week (or slide window forward once past 18 weeks)
  const startDayOfWeek = new Date(startUtc).getUTCDay();
  let gridStartUtc = startUtc - startDayOfWeek * MS_PER_DAY;
  if (maxUtc >= gridStartUtc + windowSpanDays * MS_PER_DAY) {
    const maxDow = new Date(maxUtc).getUTCDay();
    const endSaturdayUtc = maxUtc + (6 - maxDow) * MS_PER_DAY;
    gridStartUtc = endSaturdayUtc - (windowSpanDays - 1) * MS_PER_DAY;
  }

  const weeksHtml: string[] = [];
  const monthMarkers: Array<{ col: number; label: string }> = [];
  let prevMonth = -1;

  for (let w = 0; w < totalWeeks; w += 1) {
    const weekStartUtc = gridStartUtc + w * 7 * MS_PER_DAY;
    const firstMonth = new Date(weekStartUtc).getUTCMonth();
    const monthLabel = new Date(weekStartUtc).toLocaleDateString('en-US', {
      month: 'short',
      timeZone: 'UTC',
    });

    if (firstMonth !== prevMonth) {
      monthMarkers.push({ col: w, label: monthLabel });
      prevMonth = firstMonth;
    }

    const cellsHtml: string[] = [];
    for (let d = 0; d < 7; d += 1) {
      const cellUtc = weekStartUtc + d * MS_PER_DAY;
      const iso = toIsoDateUtc(cellUtc);
      const dayEntries = byDate.get(iso) || [];

      let level = 0;
      if (dayEntries.length > 0) {
        const hasCompleted = dayEntries.some((e) => e.status === 'completed');
        const hasInProgress = dayEntries.some((e) => e.status === 'in-progress');
        const hasExtras = dayEntries.some(
          (e) =>
            e.exercises.some((ex) => ex.completed) ||
            e.codeSnippets.length > 0 ||
            e.miniProjects.length > 0
        );
        if (hasCompleted && hasExtras) level = 4;
        else if (hasCompleted) level = 3;
        else if (hasInProgress) level = 2;
        else level = 1;
      }

      const shortDate = formatShortDate(iso);
      if (dayEntries.length > 0) {
        const primary = dayEntries[0];
        const summary = `${shortDate} — Day ${primary.day}: ${primary.title} (${formatStatusLabel(primary.status)})`;
        cellsHtml.push(
          `<button type="button" class="lj-cal-cell lj-cal-level-${level} is-active" data-cal-entry="${esc(primary.id)}" data-cal-summary="${esc(summary)}" aria-label="${esc(summary)}" title="${esc(summary)}"></button>`
        );
      } else {
        const emptySummary = `${shortDate} — No learning entry logged`;
        cellsHtml.push(
          `<span class="lj-cal-cell lj-cal-level-0" data-cal-summary="${esc(emptySummary)}" title="${esc(emptySummary)}" aria-hidden="true"></span>`
        );
      }
    }
    weeksHtml.push(`<div class="lj-cal-week">${cellsHtml.join('')}</div>`);
  }

  const monthsRowHtml = Array.from({ length: totalWeeks }, (_, col) => {
    const marker = monthMarkers.find((m) => m.col === col);
    return `<span class="lj-cal-month-cell">${marker ? esc(marker.label) : ''}</span>`;
  }).join('');

  const latest = entries[0];
  const initialReadout = latest
    ? `${formatShortDate(latest.date)} — Day ${latest.day}: ${latest.title} (${formatStatusLabel(latest.status)}). Click highlighted days to jump to the entry.`
    : 'Select any highlighted day to inspect your learning entry.';

  return `
    <div class="lj-cal-scroll">
      <div class="lj-cal-inner">
        <div class="lj-cal-months mono-tabular" aria-hidden="true">
          <span class="lj-cal-day-spacer"></span>
          <div class="lj-cal-months-track">${monthsRowHtml}</div>
        </div>
        <div class="lj-cal-body">
          <div class="lj-cal-weekdays mono-tabular" aria-hidden="true">
            <span></span>
            <span>Mon</span>
            <span></span>
            <span>Wed</span>
            <span></span>
            <span>Fri</span>
            <span></span>
          </div>
          <div class="lj-cal-grid" role="group" aria-label="Learning activity calendar">
            ${weeksHtml.join('')}
          </div>
        </div>
      </div>
    </div>
    <div class="lj-cal-footer">
      <p id="lj-cal-readout" class="lj-cal-readout">${esc(initialReadout)}</p>
      <div class="lj-cal-legend mono-tabular" aria-label="Activity intensity legend">
        <span>No entry</span>
        <span class="lj-cal-swatch lj-cal-level-0" aria-hidden="true"></span>
        <span class="lj-cal-swatch lj-cal-level-2" aria-hidden="true"></span>
        <span class="lj-cal-swatch lj-cal-level-3" aria-hidden="true"></span>
        <span class="lj-cal-swatch lj-cal-level-4" aria-hidden="true"></span>
        <span>Completed</span>
      </div>
    </div>
  `;
}

/* --------------------------------------------------------------------------
   Daily Learning Entry Card Renderer
   -------------------------------------------------------------------------- */
function renderEntryCardHtml(entry: LearningEntry): string {
  const dayLabel = `Day ${String(entry.day).padStart(2, '0')}`;
  const dateLabel = formatReadableDate(entry.date);
  const statusLabel = formatStatusLabel(entry.status);
  const safeLinkedInPost = sanitizeLinkedInPostUrl(entry.linkedinPostUrl);
  const officialEmbedUrl = resolveOfficialLinkedInEmbedUrl(
    entry.linkedinPostUrl,
    entry.linkedinEmbedUrl
  );
  const safeGithubUrl = sanitizeExternalUrl(entry.githubCodeUrl);

  const hasConcepts = entry.concepts.length > 0;
  const hasCode = entry.codeSnippets.length > 0;
  const hasScreenshots = entry.screenshots.length > 0;
  const hasExercises = entry.exercises.length > 0;
  const hasMiniProjects = entry.miniProjects.length > 0;
  const hasNotes = Boolean(
    entry.notes && (entry.notes.previewText?.trim() || entry.notes.fileUrl?.trim())
  );
  const hasMaterials =
    hasConcepts ||
    hasCode ||
    hasScreenshots ||
    hasExercises ||
    hasMiniProjects ||
    hasNotes ||
    Boolean(safeLinkedInPost) ||
    Boolean(safeGithubUrl);

  const conceptsHtml = hasConcepts
    ? `
      <div class="lj-block">
        <h4 class="lj-block-heading">Concepts Learned</h4>
        <ul class="lj-bullet-list">
          ${entry.concepts.map((item) => `<li>${esc(item)}</li>`).join('')}
        </ul>
      </div>
    `
    : '';

  const exercisesHtml = hasExercises
    ? `
      <div class="lj-block">
        <div class="lj-block-head-row">
          <h4 class="lj-block-heading">Practice Exercises</h4>
          <span class="lj-block-count mono-tabular">
            ${entry.exercises.filter((ex) => ex.completed).length} / ${entry.exercises.length} completed
          </span>
        </div>
        <ul class="lj-exercise-list">
          ${entry.exercises
            .map(
              (ex) => `
              <li class="lj-exercise-item">
                <span class="lj-exercise-state mono-tabular ${ex.completed ? 'is-done' : 'is-pending'}">
                  ${ex.completed ? 'Done' : 'Pending'}
                </span>
                <div>
                  <span class="lj-exercise-title">${esc(ex.title)}</span>
                  ${ex.summary ? `<p class="lj-exercise-summary">${esc(ex.summary)}</p>` : ''}
                </div>
              </li>
            `
            )
            .join('')}
        </ul>
      </div>
    `
    : '';

  const miniProjectsHtml = hasMiniProjects
    ? `
      <div class="lj-block">
        <div class="lj-block-head-row">
          <h4 class="lj-block-heading">Practical Mini-Project</h4>
          <span class="lj-block-count">Learning build</span>
        </div>
        <div class="lj-mini-grid">
          ${entry.miniProjects
            .map((mp) => {
              const repo = sanitizeExternalUrl(mp.repoUrl);
              const demo = sanitizeExternalUrl(mp.demoUrl);
              const featuresHtml =
                Array.isArray(mp.features) && mp.features.length > 0
                  ? `
                    <div class="lj-mini-subblock">
                      <p class="lj-mini-sublabel">Features</p>
                      <ul class="lj-mini-features">
                        ${mp.features.map((feat) => `<li>${esc(feat)}</li>`).join('')}
                      </ul>
                    </div>
                  `
                  : '';
              const outputHtml =
                Array.isArray(mp.sampleOutput) && mp.sampleOutput.length > 0
                  ? `
                    <div class="lj-mini-subblock">
                      <p class="lj-mini-sublabel">Sample Project Output</p>
                      <div class="lj-mini-output-grid mono-tabular">
                        ${mp.sampleOutput
                          .map(
                            (row) => `
                              <div class="lj-mini-output-item">
                                <span class="lj-mini-output-label">${esc(row.label)}</span>
                                <span class="lj-mini-output-val">${esc(row.value)}</span>
                              </div>
                            `
                          )
                          .join('')}
                      </div>
                    </div>
                  `
                  : '';
              return `
                <div class="lj-mini-item">
                  <p class="lj-mini-title">${esc(mp.title)}</p>
                  <p class="lj-mini-summary">${esc(mp.summary)}</p>
                  ${featuresHtml}
                  ${outputHtml}
                  ${
                    repo || demo
                      ? `<div class="lj-mini-links">
                          ${repo ? `<a href="${esc(repo)}" target="_blank" rel="noopener noreferrer" class="lj-inline-link">Repository →</a>` : ''}
                          ${demo ? `<a href="${esc(demo)}" target="_blank" rel="noopener noreferrer" class="lj-inline-link">Live Demo →</a>` : ''}
                        </div>`
                      : ''
                  }
                </div>
              `;
            })
            .join('')}
        </div>
      </div>
    `
    : '';

  const codeHtml = hasCode
    ? `
      <div class="lj-block">
        <h4 class="lj-block-heading">Source Code</h4>
        <div class="lj-code-stack">
          ${entry.codeSnippets
            .map((snippet, index) => {
              const linesCount = snippet.code.split('\n').length;
              const isCollapsible = linesCount > 8;
              const snippetId = `lj-code-${entry.id}-${index}`;
              return `
                <div class="lj-code-box ${isCollapsible ? 'is-collapsed' : ''}" data-code-box>
                  <div class="lj-code-bar">
                    <div class="lj-code-meta">
                      <span class="lj-code-title">${esc(snippet.title)}</span>
                      <span class="lj-meta-sep" aria-hidden="true">·</span>
                      <span class="mono-tabular lj-code-lang">${esc(snippet.filename || snippet.language || 'python')}</span>
                    </div>
                    <div class="lj-code-actions">
                      ${
                        isCollapsible
                          ? `<button type="button" class="btn btn-secondary btn-xs" data-code-toggle="${esc(snippetId)}" aria-expanded="false">Expand Code</button>`
                          : ''
                      }
                      <button type="button" class="btn btn-secondary btn-xs" data-copy-code data-entry-id="${esc(entry.id)}" data-snippet-index="${index}">
                        Copy Code
                      </button>
                    </div>
                  </div>
                  <div id="${esc(snippetId)}" class="lj-code-pre-wrap">
                    <pre class="lj-code-pre"><code class="mono-tabular">${highlightCode(snippet.code, snippet.language)}</code></pre>
                  </div>
                </div>
              `;
            })
            .join('')}
        </div>
      </div>
    `
    : '';

  const screenshotsHtml = hasScreenshots
    ? `
      <div class="lj-block">
        <div class="lj-block-head-row">
          <h4 class="lj-block-heading">Coding Screenshots</h4>
          <span class="lj-block-count mono-tabular">${entry.screenshots.length} ${entry.screenshots.length === 1 ? 'image' : 'images'}</span>
        </div>
        <div class="lj-shots-grid">
          ${entry.screenshots
            .map((shot, index) => {
              const safeSrc = sanitizeAssetOrExternalUrl(shot.src);
              if (!safeSrc) return '';
              return `
                <button
                  type="button"
                  class="lj-shot-btn"
                  data-open-shot
                  data-entry-id="${esc(entry.id)}"
                  data-shot-index="${index}"
                  aria-label="Open fullscreen preview: ${esc(shot.caption || shot.alt)}"
                >
                  <span class="lj-shot-media">
                    <img src="${esc(safeSrc)}" alt="${esc(shot.alt)}" loading="lazy" decoding="async" referrerpolicy="no-referrer" data-shot-img />
                  </span>
                  ${shot.caption ? `<span class="lj-shot-caption">${esc(shot.caption)}</span>` : ''}
                </button>
              `;
            })
            .join('')}
        </div>
      </div>
    `
    : '';

  const notesFileUrl = hasNotes ? sanitizeAssetOrExternalUrl(entry.notes?.fileUrl) : '';
  const notesPreviewText = hasNotes ? entry.notes?.previewText?.trim() || '' : '';
  const notesHtml = hasNotes
    ? `
      <div class="lj-block">
        <div class="lj-block-head-row">
          <h4 class="lj-block-heading">Lesson Notes</h4>
          <div class="lj-notes-actions">
            ${
              notesPreviewText
                ? `<button type="button" class="btn btn-secondary btn-xs" data-notes-toggle="lj-notes-${esc(entry.id)}" aria-expanded="false">Preview Notes</button>`
                : ''
            }
            ${
              notesFileUrl
                ? `<a href="${esc(notesFileUrl)}" download="${esc(entry.notes?.fileName || `${entry.id}-notes.pdf`)}" class="btn btn-secondary btn-xs">Download Notes</a>`
                : ''
            }
          </div>
        </div>
        ${
          notesPreviewText
            ? `<div id="lj-notes-${esc(entry.id)}" class="lj-notes-preview" hidden>
                <p>${esc(notesPreviewText)}</p>
              </div>`
            : ''
        }
      </div>
    `
    : '';

  const embedSectionHtml = officialEmbedUrl
    ? `
      <div id="lj-embed-${esc(entry.id)}" class="lj-linkedin-embed-wrap" data-embed-src="${esc(officialEmbedUrl)}" hidden>
        <div class="lj-embed-slot"></div>
        <p class="lj-embed-fallback">
          Having trouble viewing the embed?
          <a href="${esc(safeLinkedInPost)}" target="_blank" rel="noopener noreferrer" class="lj-inline-link">Open original LinkedIn post →</a>
        </p>
      </div>
    `
    : '';

  const actionsHtml =
    safeLinkedInPost || safeGithubUrl
      ? `
        <div class="lj-entry-actions">
          ${
            safeLinkedInPost
              ? `<a href="${esc(safeLinkedInPost)}" target="_blank" rel="noopener noreferrer" class="btn btn-primary btn-sm">View LinkedIn Post</a>`
              : ''
          }
          ${
            officialEmbedUrl
              ? `<button type="button" class="btn btn-secondary btn-sm" data-toggle-embed="lj-embed-${esc(entry.id)}" aria-expanded="false">Preview LinkedIn Embed</button>`
              : ''
          }
          ${
            safeGithubUrl
              ? `<a href="${esc(safeGithubUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-secondary btn-sm">View Code on GitHub</a>`
              : ''
          }
        </div>
        ${embedSectionHtml}
      `
      : '';

  const awaitingNoteHtml = !hasMaterials
    ? `
      <div class="lj-awaiting-bar">
        <span>Notes, Python code, screenshots, and LinkedIn post link will be attached once published.</span>
        <a href="${esc(LEARNING_JOURNEY_META.linkedinProfileUrl)}" target="_blank" rel="noopener noreferrer" class="lj-inline-link">
          Follow updates on LinkedIn →
        </a>
      </div>
    `
    : '';

  const toolsLine =
    Array.isArray(entry.tools) && entry.tools.length > 0
      ? `<p class="lj-entry-tags"><span class="lj-tags-label">Tools Used:</span> ${esc(entry.tools.join(' · '))}</p>`
      : '';

  const tagsLine =
    entry.tags.length > 0
      ? `<p class="lj-entry-tags"><span class="lj-tags-label">Topics:</span> ${esc(entry.tags.join(' · '))}</p>`
      : '';

  const challengeMeta = entry.challenge
    ? `<span aria-hidden="true">·</span><span>${esc(entry.challenge)}</span>`
    : '';

  return `
    <article id="learning-entry-${esc(entry.id)}" class="glass-card lj-timeline-card" data-entry-id="${esc(entry.id)}">
      <div class="lj-entry-head">
        <div class="lj-entry-meta mono-tabular">
          <span class="lj-day-num">${esc(dayLabel)}</span>
          <span aria-hidden="true">·</span>
          <time datetime="${esc(entry.date)}">${esc(dateLabel)}</time>
          <span aria-hidden="true">·</span>
          <span>${esc(entry.category)}</span>
          ${challengeMeta}
          <span aria-hidden="true">·</span>
          <span class="lj-status-text lj-status--${esc(entry.status)}">${esc(statusLabel)}</span>
        </div>
        <h3 class="lj-entry-title">${esc(entry.title)}</h3>
        <p class="lj-entry-desc">${esc(entry.description)}</p>
        ${toolsLine}
        ${tagsLine}
      </div>

      ${conceptsHtml}
      ${exercisesHtml}
      ${miniProjectsHtml}
      ${codeHtml}
      ${screenshotsHtml}
      ${notesHtml}
      ${actionsHtml}
      ${awaitingNoteHtml}
    </article>
  `;
}

/* --------------------------------------------------------------------------
   Fullscreen Screenshot Lightbox Modal Controller
   -------------------------------------------------------------------------- */
function initScreenshotModal() {
  const modal = document.getElementById('learning-shot-modal');
  const titleEl = document.getElementById('shot-modal-title');
  const counterEl = document.getElementById('shot-modal-counter');
  const stageEl = document.getElementById('shot-modal-stage');
  const imgEl = document.getElementById('shot-modal-img') as HTMLImageElement | null;
  const fallbackEl = document.getElementById('shot-modal-fallback');
  const captionEl = document.getElementById('shot-modal-caption');
  const prevBtn = document.getElementById('shot-modal-prev') as HTMLButtonElement | null;
  const nextBtn = document.getElementById('shot-modal-next') as HTMLButtonElement | null;
  const zoomOutBtn = document.getElementById('shot-zoom-out') as HTMLButtonElement | null;
  const zoomInBtn = document.getElementById('shot-zoom-in') as HTMLButtonElement | null;
  const zoomResetBtn = document.getElementById('shot-zoom-reset') as HTMLButtonElement | null;
  const zoomLabelEl = document.getElementById('shot-zoom-label');

  let currentShots: LearningScreenshot[] = [];
  let currentIndex = 0;
  let currentTitle = '';
  let zoomScale = 1;

  const MIN_ZOOM = 0.5;
  const MAX_ZOOM = 3;
  const ZOOM_STEP = 0.25;

  const applyZoom = () => {
    if (!imgEl) return;
    const pct = Math.round(zoomScale * 100);
    if (zoomLabelEl) zoomLabelEl.textContent = `${pct}%`;
    if (zoomOutBtn) zoomOutBtn.disabled = zoomScale <= MIN_ZOOM;
    if (zoomInBtn) zoomInBtn.disabled = zoomScale >= MAX_ZOOM;

    if (zoomScale === 1) {
      imgEl.style.width = '';
      imgEl.style.maxWidth = '';
      imgEl.style.maxHeight = '';
      imgEl.classList.remove('is-zoomed');
      stageEl?.classList.remove('is-zoomed');
    } else {
      imgEl.style.width = `${pct}%`;
      imgEl.style.maxWidth = 'none';
      imgEl.style.maxHeight = 'none';
      imgEl.classList.add('is-zoomed');
      stageEl?.classList.add('is-zoomed');
    }
  };

  const resetZoom = () => {
    zoomScale = 1;
    applyZoom();
    if (stageEl) {
      stageEl.scrollTop = 0;
      stageEl.scrollLeft = 0;
    }
  };

  const adjustZoom = (delta: number) => {
    zoomScale = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Number((zoomScale + delta).toFixed(2))));
    applyZoom();
  };

  const renderShot = () => {
    const shot = currentShots[currentIndex];
    if (!shot || !imgEl) return;

    const safeSrc = sanitizeAssetOrExternalUrl(shot.src);
    if (titleEl) titleEl.textContent = currentTitle;
    if (counterEl) {
      counterEl.textContent = `${currentIndex + 1} / ${currentShots.length}`;
      counterEl.hidden = currentShots.length <= 1;
    }
    if (captionEl) {
      captionEl.textContent = shot.caption || shot.alt || '';
      captionEl.hidden = !(shot.caption || shot.alt);
    }
    if (prevBtn) {
      prevBtn.hidden = currentShots.length <= 1;
      prevBtn.disabled = currentIndex <= 0;
    }
    if (nextBtn) {
      nextBtn.hidden = currentShots.length <= 1;
      nextBtn.disabled = currentIndex >= currentShots.length - 1;
    }

    if (fallbackEl) fallbackEl.hidden = true;
    imgEl.hidden = false;
    imgEl.alt = shot.alt;
    imgEl.src = safeSrc;
    resetZoom();
  };

  if (imgEl) {
    imgEl.addEventListener('error', () => {
      imgEl.hidden = true;
      if (fallbackEl) fallbackEl.hidden = false;
    });
    imgEl.addEventListener('click', () => {
      zoomScale = zoomScale === 1 ? 1.75 : 1;
      applyZoom();
    });
  }

  if (zoomOutBtn) zoomOutBtn.addEventListener('click', () => adjustZoom(-ZOOM_STEP));
  if (zoomInBtn) zoomInBtn.addEventListener('click', () => adjustZoom(ZOOM_STEP));
  if (zoomResetBtn) zoomResetBtn.addEventListener('click', resetZoom);

  const closeModal = () => {
    if (!modal || !modal.classList.contains('open')) return;
    modal.classList.remove('open');
    document.body.style.overflow = '';
    document.body.classList.remove('modal-open');
    resetZoom();
    if (imgEl) imgEl.removeAttribute('src');
  };

  const openModal = (title: string, shots: LearningScreenshot[], index: number) => {
    if (!modal || !shots.length) return;
    currentTitle = title;
    currentShots = shots;
    currentIndex = Math.min(Math.max(0, index), shots.length - 1);
    renderShot();
    document.body.style.overflow = 'hidden';
    document.body.classList.add('modal-open');
    modal.classList.add('open');
  };

  if (modal) {
    modal.querySelectorAll('[data-close-shot-modal]').forEach((btn) => {
      btn.addEventListener('click', closeModal);
    });
    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeModal();
    });
  }

  if (prevBtn) {
    prevBtn.addEventListener('click', () => {
      if (currentIndex > 0) {
        currentIndex -= 1;
        renderShot();
      }
    });
  }

  if (nextBtn) {
    nextBtn.addEventListener('click', () => {
      if (currentIndex < currentShots.length - 1) {
        currentIndex += 1;
        renderShot();
      }
    });
  }

  window.addEventListener('keydown', (e) => {
    if (!modal || !modal.classList.contains('open')) return;
    if (e.key === 'Escape') {
      closeModal();
    } else if (e.key === 'ArrowLeft' && currentIndex > 0) {
      e.preventDefault();
      currentIndex -= 1;
      renderShot();
    } else if (e.key === 'ArrowRight' && currentIndex < currentShots.length - 1) {
      e.preventDefault();
      currentIndex += 1;
      renderShot();
    } else if (e.key === '+' || e.key === '=') {
      e.preventDefault();
      adjustZoom(ZOOM_STEP);
    } else if (e.key === '-') {
      e.preventDefault();
      adjustZoom(-ZOOM_STEP);
    } else if (e.key === '0') {
      e.preventDefault();
      resetZoom();
    }
  });

  return { openModal };
}

/* --------------------------------------------------------------------------
   Main Section Controller
   -------------------------------------------------------------------------- */
export function initLearningJourney(onDomMutated?: (root: ParentNode) => void): void {
  const root = document.getElementById('learning-journey-app');
  if (!root) return;

  const publishedEntries = getPublishedEntriesSorted();
  const entryMap = new Map<string, LearningEntry>();
  publishedEntries.forEach((entry) => entryMap.set(entry.id, entry));

  const stats = computeLearningStats(publishedEntries);
  const { openModal: openScreenshotModal } = initScreenshotModal();

  const filterState: FilterState = {
    query: '',
    category: 'all',
    status: 'all',
  };

  const streakLabel = `${stats.currentStreak} ${stats.currentStreak === 1 ? 'Day' : 'Days'}`;
  const exerciseHint =
    stats.totalExercises > 0
      ? `of ${stats.totalExercises} logged`
      : 'None logged yet';

  // Render Dashboard Bento + Roadmap Categories + Controls + Timeline Container
  root.innerHTML = `
    <div class="lj-overview-meta">
      <span>Started ${esc(formatReadableDate(LEARNING_JOURNEY_META.startDate))}</span>
      <span aria-hidden="true">·</span>
      <span>${esc(LEARNING_JOURNEY_META.challengeName)}</span>
      <span aria-hidden="true">·</span>
      <span>Career Goal: ${esc(LEARNING_JOURNEY_META.careerGoal)}</span>
      <span aria-hidden="true">·</span>
      <a href="${esc(LEARNING_JOURNEY_META.linkedinProfileUrl)}" target="_blank" rel="noopener noreferrer" class="lj-inline-link">
        LinkedIn Daily Log →
      </a>
    </div>

    <!-- Bento Dashboard -->
    <div class="lj-bento-grid">
      <div class="glass-card lj-kpi-card">
        <p class="lj-kpi-label">Completed Days</p>
        <p class="lj-kpi-value mono-tabular">${stats.completedLessons}/${stats.challengeTotalDays}</p>
        <p class="lj-kpi-hint mono-tabular">Since ${esc(formatShortDate(LEARNING_JOURNEY_META.startDate))}</p>
      </div>

      <div class="glass-card lj-kpi-card">
        <p class="lj-kpi-label">Overall Progress</p>
        <p class="lj-kpi-value mono-tabular">${stats.overallProgressPercent}%</p>
        <p class="lj-kpi-hint">${esc(LEARNING_JOURNEY_META.challengeName)}</p>
      </div>

      <div class="glass-card lj-kpi-card">
        <p class="lj-kpi-label">Remaining Days</p>
        <p class="lj-kpi-value mono-tabular">${stats.remainingChallengeDays}</p>
        <p class="lj-kpi-hint mono-tabular">of ${stats.challengeTotalDays}-day challenge</p>
      </div>

      <div class="glass-card lj-kpi-card">
        <p class="lj-kpi-label">Learning Streak</p>
        <p class="lj-kpi-value mono-tabular">${esc(streakLabel)}</p>
        <p class="lj-kpi-hint mono-tabular">Longest: ${stats.longestStreak} ${stats.longestStreak === 1 ? 'day' : 'days'} · ${esc(exerciseHint)}</p>
      </div>

      <!-- Current Focus & Real Progress -->
      <div class="glass-card lj-bento-wide lj-focus-panel">
        <div class="lj-focus-top">
          <div>
            <p class="lj-kpi-label">Current Learning Topic</p>
            <h3 class="lj-focus-topic">${esc(stats.currentTopic)}</h3>
            <p class="lj-focus-sub">
              Category: ${esc(stats.currentCategory)} · ${esc(LEARNING_JOURNEY_META.challengeName)}
            </p>
          </div>
          <div class="lj-progress-readout mono-tabular">
            <span class="lj-progress-pct">${stats.overallProgressPercent}%</span>
            <span class="lj-progress-ratio">${stats.completedLessons} / ${stats.challengeTotalDays} days</span>
          </div>
        </div>

        <div
          class="lj-progress-track"
          role="progressbar"
          aria-label="20-Day Python Learning Challenge progress"
          aria-valuemin="0"
          aria-valuemax="100"
          aria-valuenow="${stats.overallProgressPercent}"
        >
          <div class="lj-progress-fill" style="width: ${stats.overallProgressPercent}%;"></div>
        </div>

        <div class="lj-focus-foot">
          <span>Completed ${stats.completedLessons} of ${stats.challengeTotalDays} days (${stats.remainingChallengeDays} remaining).</span>
          <span class="mono-tabular">${stats.activeCategoriesCount} / ${stats.totalCategoriesCount} roadmap tracks started</span>
        </div>
      </div>

      <!-- GitHub-Style Learning Activity Calendar -->
      <div class="glass-card lj-bento-wide lj-calendar-panel">
        <div class="lj-panel-head">
          <div>
            <h3 class="lj-panel-title">Learning Activity Calendar</h3>
            <p class="lj-panel-desc">Daily consistency log starting ${esc(formatReadableDate(LEARNING_JOURNEY_META.startDate))}</p>
          </div>
          <span class="lj-panel-meta mono-tabular">${stats.totalLearningDays} active ${stats.totalLearningDays === 1 ? 'day' : 'days'}</span>
        </div>
        ${buildActivityCalendarHtml(publishedEntries)}
      </div>
    </div>

    <!-- Planned Learning Categories / Roadmap -->
    <div class="glass-card lj-roadmap-panel">
      <div class="lj-panel-head">
        <div>
          <h3 class="lj-panel-title">AI Engineer Learning Roadmap</h3>
          <p class="lj-panel-desc">
            Active and planned learning categories — upcoming topics are shown as planned roadmap tracks, not completed skills.
          </p>
        </div>
        <button type="button" id="lj-category-reset-btn" class="btn btn-secondary btn-xs" hidden>
          Show All Categories
        </button>
      </div>

      <div class="lj-category-grid" role="group" aria-label="Filter learning updates by roadmap category">
        ${LEARNING_CATEGORIES.map((cat) => {
          const counts = stats.categoryCounts.get(cat.id) || { total: 0, completed: 0 };
          const isActiveTrack = counts.total > 0;
          const trackStateText = isActiveTrack
            ? `${counts.total} ${counts.total === 1 ? 'entry' : 'entries'}`
            : 'Planned';
          return `
            <button
              type="button"
              class="lj-cat-btn ${isActiveTrack ? 'is-started' : 'is-planned'}"
              data-lj-category="${esc(cat.id)}"
              aria-pressed="false"
              title="${esc(cat.plannedFocus)}"
            >
              <span class="lj-cat-name">${esc(cat.label)}</span>
              <span class="lj-cat-meta mono-tabular">${esc(cat.phase)} · ${esc(trackStateText)}</span>
            </button>
          `;
        }).join('')}
      </div>
    </div>

    <!-- Search & Filter Controls -->
    <div class="lj-controls-bar">
      <div class="lj-search-wrap">
        <label for="lj-search-input" class="sr-only">Search learning updates</label>
        <svg class="lj-search-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
          <circle cx="11" cy="11" r="8"></circle>
          <path d="m21 21-4.3-4.3"></path>
        </svg>
        <input
          id="lj-search-input"
          type="search"
          class="field-input lj-search-input"
          placeholder="Search topics, concepts, code, or tags..."
          autocomplete="off"
        />
      </div>

      <div class="lj-status-tabs" role="group" aria-label="Filter entries by learning status">
        <button type="button" class="filter-btn active" data-lj-status="all" aria-pressed="true">All</button>
        <button type="button" class="filter-btn" data-lj-status="completed" aria-pressed="false">Completed</button>
        <button type="button" class="filter-btn" data-lj-status="in-progress" aria-pressed="false">In Progress</button>
        <button type="button" class="filter-btn" data-lj-status="planned" aria-pressed="false">Planned</button>
      </div>
    </div>

    <div class="lj-results-bar">
      <p id="lj-results-count" class="lj-results-count mono-tabular"></p>
      <p class="lj-results-order">Sorted by latest learning update first</p>
    </div>

    <!-- Daily Learning Timeline -->
    <div id="lj-timeline" class="lj-timeline" aria-live="polite"></div>
  `;

  const timelineEl = document.getElementById('lj-timeline');
  const resultsCountEl = document.getElementById('lj-results-count');
  const searchInput = document.getElementById('lj-search-input') as HTMLInputElement | null;
  const catButtons = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-lj-category]'));
  const statusButtons = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-lj-status]'));
  const catResetBtn = document.getElementById('lj-category-reset-btn') as HTMLButtonElement | null;
  const calReadout = document.getElementById('lj-cal-readout');

  const syncFilterButtons = () => {
    catButtons.forEach((btn) => {
      const active = btn.getAttribute('data-lj-category') === filterState.category;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
    if (catResetBtn) {
      catResetBtn.hidden = filterState.category === 'all';
    }
    statusButtons.forEach((btn) => {
      const active = btn.getAttribute('data-lj-status') === filterState.status;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
  };

  const renderTimeline = () => {
    if (!timelineEl) return;
    const q = filterState.query.trim().toLowerCase();

    const filtered = publishedEntries.filter((entry) => {
      if (filterState.category !== 'all' && entry.category !== filterState.category) {
        return false;
      }
      if (filterState.status !== 'all' && entry.status !== filterState.status) {
        return false;
      }
      if (!q) return true;

      const haystack = [
        `day ${entry.day}`,
        entry.date,
        formatReadableDate(entry.date),
        entry.title,
        entry.description,
        entry.category,
        ...entry.tags,
        ...entry.concepts,
        ...entry.exercises.map((ex) => `${ex.title} ${ex.summary || ''}`),
        ...entry.miniProjects.map((mp) => `${mp.title} ${mp.summary}`),
        ...entry.codeSnippets.map((cs) => `${cs.title} ${cs.filename || ''} ${cs.code}`),
        entry.notes?.previewText || '',
      ]
        .join(' ')
        .toLowerCase();

      return haystack.includes(q);
    });

    if (resultsCountEl) {
      resultsCountEl.textContent = `Showing ${filtered.length} of ${publishedEntries.length} ${publishedEntries.length === 1 ? 'update' : 'updates'}`;
    }

    if (filtered.length === 0) {
      const selectedCatInfo =
        filterState.category !== 'all'
          ? LEARNING_CATEGORIES.find((c) => c.id === filterState.category)
          : null;

      const emptyTitle = selectedCatInfo
        ? `${selectedCatInfo.label} — Planned Learning Track`
        : 'No matching learning entries found';
      const emptyDesc = selectedCatInfo
        ? `No daily entries have been logged under ${selectedCatInfo.label} yet. Planned focus: ${selectedCatInfo.plannedFocus}.`
        : 'Try adjusting your search query or clearing the active filters.';

      timelineEl.innerHTML = `
        <div class="glass-card lj-empty-state">
          <h3 class="lj-empty-title">${esc(emptyTitle)}</h3>
          <p class="lj-empty-desc">${esc(emptyDesc)}</p>
          <button type="button" id="lj-clear-filters-btn" class="btn btn-secondary btn-sm">
            Reset Filters
          </button>
        </div>
      `;

      const clearBtn = document.getElementById('lj-clear-filters-btn');
      if (clearBtn) {
        clearBtn.addEventListener('click', () => {
          filterState.query = '';
          filterState.category = 'all';
          filterState.status = 'all';
          if (searchInput) searchInput.value = '';
          syncFilterButtons();
          renderTimeline();
        });
      }
      return;
    }

    timelineEl.innerHTML = filtered.map(renderEntryCardHtml).join('');

    // Wire broken-image fallback on screenshot thumbnails
    timelineEl.querySelectorAll<HTMLImageElement>('[data-shot-img]').forEach((img) => {
      img.addEventListener('error', () => {
        const media = img.closest('.lj-shot-media');
        if (!media) return;
        img.remove();
        const fallback = document.createElement('span');
        fallback.className = 'lj-shot-fallback';
        fallback.textContent = 'Screenshot unavailable';
        media.appendChild(fallback);
      });
    });

    if (typeof onDomMutated === 'function') {
      onDomMutated(timelineEl);
    }
  };

  // Delegated interactions inside timeline (Copy Code, Expand Code, Notes Preview, Screenshots, LinkedIn Embed)
  if (timelineEl) {
    timelineEl.addEventListener('click', async (e) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;

      // 1. Copy Code
      const copyBtn = target.closest<HTMLButtonElement>('[data-copy-code]');
      if (copyBtn) {
        const entryId = copyBtn.getAttribute('data-entry-id') || '';
        const snippetIndex = Number(copyBtn.getAttribute('data-snippet-index'));
        const entry = entryMap.get(entryId);
        const snippet = entry?.codeSnippets[snippetIndex];
        if (!snippet) return;
        const copied = await copyText(snippet.code);
        if (copied) {
          copyBtn.textContent = 'Copied!';
          window.setTimeout(() => {
            copyBtn.textContent = 'Copy Code';
          }, 2000);
        }
        return;
      }

      // 2. Expand / Collapse Code Block
      const codeToggle = target.closest<HTMLButtonElement>('[data-code-toggle]');
      if (codeToggle) {
        const box = codeToggle.closest('[data-code-box]');
        if (!box) return;
        const collapsed = box.classList.toggle('is-collapsed');
        codeToggle.setAttribute('aria-expanded', String(!collapsed));
        codeToggle.textContent = collapsed ? 'Expand Code' : 'Collapse Code';
        return;
      }

      // 3. Toggle Notes Preview
      const notesToggle = target.closest<HTMLButtonElement>('[data-notes-toggle]');
      if (notesToggle) {
        const targetId = notesToggle.getAttribute('data-notes-toggle');
        const notesEl = targetId ? document.getElementById(targetId) : null;
        if (!notesEl) return;
        const willShow = notesEl.hidden;
        notesEl.hidden = !willShow;
        notesToggle.setAttribute('aria-expanded', String(willShow));
        notesToggle.textContent = willShow ? 'Hide Preview' : 'Preview Notes';
        return;
      }

      // 4. Open Fullscreen Screenshot Lightbox
      const shotBtn = target.closest<HTMLButtonElement>('[data-open-shot]');
      if (shotBtn) {
        const entryId = shotBtn.getAttribute('data-entry-id') || '';
        const shotIndex = Number(shotBtn.getAttribute('data-shot-index')) || 0;
        const entry = entryMap.get(entryId);
        if (entry && entry.screenshots.length > 0) {
          openScreenshotModal(
            `Day ${entry.day}: ${entry.title}`,
            entry.screenshots,
            shotIndex
          );
        }
        return;
      }

      // 5. Lazy-load Official LinkedIn Embed
      const embedToggle = target.closest<HTMLButtonElement>('[data-toggle-embed]');
      if (embedToggle) {
        const embedId = embedToggle.getAttribute('data-toggle-embed');
        const embedWrap = embedId ? document.getElementById(embedId) : null;
        if (!embedWrap) return;
        const willShow = embedWrap.hidden;
        embedWrap.hidden = !willShow;
        embedToggle.setAttribute('aria-expanded', String(willShow));
        embedToggle.textContent = willShow ? 'Hide LinkedIn Embed' : 'Preview LinkedIn Embed';

        if (willShow && !embedWrap.dataset.loaded) {
          const src = embedWrap.getAttribute('data-embed-src') || '';
          const slot = embedWrap.querySelector('.lj-embed-slot');
          if (src && slot) {
            const iframe = document.createElement('iframe');
            iframe.src = src;
            iframe.className = 'lj-linkedin-iframe';
            iframe.title = 'Official LinkedIn post embed';
            iframe.loading = 'lazy';
            iframe.referrerPolicy = 'no-referrer';
            iframe.setAttribute('allowfullscreen', '');
            slot.appendChild(iframe);
            embedWrap.dataset.loaded = 'true';
          }
        }
      }
    });
  }

  // Calendar hover/focus readout & click-to-jump
  root.querySelectorAll<HTMLElement>('.lj-cal-cell').forEach((cell) => {
    const summary = cell.getAttribute('data-cal-summary');
    if (summary && calReadout) {
      cell.addEventListener('mouseenter', () => {
        calReadout.textContent = summary;
      });
      cell.addEventListener('focus', () => {
        calReadout.textContent = summary;
      });
    }

    const entryId = cell.getAttribute('data-cal-entry');
    if (entryId) {
      cell.addEventListener('click', () => {
        // Ensure target entry is visible if filtered out
        if (filterState.query || filterState.category !== 'all' || filterState.status !== 'all') {
          filterState.query = '';
          filterState.category = 'all';
          filterState.status = 'all';
          if (searchInput) searchInput.value = '';
          syncFilterButtons();
          renderTimeline();
        }
        const card = document.getElementById(`learning-entry-${entryId}`);
        if (card) {
          card.scrollIntoView({ behavior: 'smooth', block: 'center' });
          card.classList.add('is-highlighted');
          window.setTimeout(() => card.classList.remove('is-highlighted'), 1600);
        }
      });
    }
  });

  // Wire search, category, and status filters
  if (searchInput) {
    searchInput.addEventListener('input', () => {
      filterState.query = searchInput.value;
      renderTimeline();
    });
  }

  catButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const cat = btn.getAttribute('data-lj-category') as LearningCategoryName | null;
      if (!cat) return;
      filterState.category = filterState.category === cat ? 'all' : cat;
      syncFilterButtons();
      renderTimeline();
    });
  });

  if (catResetBtn) {
    catResetBtn.addEventListener('click', () => {
      filterState.category = 'all';
      syncFilterButtons();
      renderTimeline();
    });
  }

  statusButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextStatus = (btn.getAttribute('data-lj-status') || 'all') as FilterState['status'];
      filterState.status = nextStatus;
      syncFilterButtons();
      renderTimeline();
    });
  });

  syncFilterButtons();
  renderTimeline();

  if (typeof onDomMutated === 'function') {
    onDomMutated(root);
  }
}

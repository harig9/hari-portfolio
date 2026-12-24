/**
 * Technical Skills Section Controller
 * Renders 8 balanced category cards and 9 accessible category filters
 * from the centralized skills registry with smooth filter transitions.
 */

import {
  SKILL_CATEGORIES,
  getSkillFilterOptions,
  type SkillCategory,
  type SkillFilterId,
  type SkillItem,
} from '../data/skillsRegistry.ts';

function escapeAttr(value: string): string {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function renderSkillRow(skill: SkillItem): string {
  const treatmentClass =
    skill.iconTreatment === 'mono-dark'
      ? ' skill-logo-wrap--mono'
      : skill.iconTreatment === 'dark-plate'
        ? ' skill-logo-wrap--plate'
        : skill.iconTreatment === 'dark-brighten'
          ? ' skill-logo-wrap--bright'
          : '';

  return `
    <li class="skill-row">
      <span class="skill-logo-wrap${treatmentClass}">
        <img
          src="${escapeAttr(skill.icon)}"
          alt="${escapeAttr(skill.alt)}"
          class="skill-logo"
          width="30"
          height="30"
          loading="lazy"
          decoding="async"
        />
      </span>
      <span class="skill-name">${escapeAttr(skill.name)}</span>
    </li>`;
}

function renderCategoryCard(category: SkillCategory, index: number): string {
  const count = category.skills.length;
  const countLabel = `${count} ${count === 1 ? 'skill' : 'skills'}`;
  const staggerMs = Math.min(index * 55, 385);

  return `
    <article
      class="glass-card skill-card"
      data-skill-card="${escapeAttr(category.id)}"
      style="--skill-accent: ${escapeAttr(category.accent)}; --skill-stagger: ${staggerMs}ms;"
      aria-labelledby="skill-title-${escapeAttr(category.id)}"
    >
      <div class="skill-card-head">
        <div class="skill-icon" aria-hidden="true">
          <img
            src="${escapeAttr(category.icon)}"
            alt=""
            class="skill-cat-icon"
            width="28"
            height="28"
            loading="lazy"
            decoding="async"
          />
        </div>
        <div class="skill-card-meta">
          <div class="skill-card-title-row">
            <h3 class="skill-card-title" id="skill-title-${escapeAttr(category.id)}">${escapeAttr(category.title)}</h3>
            <span class="skill-count mono-tabular" aria-label="${escapeAttr(countLabel)}">${count}</span>
          </div>
          <p class="skill-card-desc">${escapeAttr(category.description)}</p>
        </div>
      </div>
      <ul class="skill-list" aria-label="${escapeAttr(category.title)} skills">
        ${category.skills.map(renderSkillRow).join('')}
      </ul>
    </article>`;
}

export interface InitSkillsOptions {
  onCardsUpdated?: (container: HTMLElement) => void;
}

export function initSkillsSection(options: InitSkillsOptions = {}): void {
  const filterBar = document.querySelector<HTMLElement>('[data-skills-filters]');
  const skillsGrid = document.querySelector<HTMLElement>('[data-skills-grid]');
  const summaryEl = document.querySelector<HTMLElement>('[data-skills-summary]');

  if (!filterBar || !skillsGrid) {
    return;
  }

  const filterOptions = getSkillFilterOptions();

  filterBar.innerHTML = filterOptions
    .map((option) => {
      const isActive = option.id === 'all';
      return `
        <button
          type="button"
          class="filter-btn${isActive ? ' active' : ''}"
          data-skill-filter="${escapeAttr(option.id)}"
          aria-pressed="${isActive ? 'true' : 'false'}"
          aria-controls="skills-grid"
        >
          <span>${escapeAttr(option.label)}</span>
          <span class="filter-count mono-tabular" aria-hidden="true">${option.count}</span>
        </button>`;
    })
    .join('');

  skillsGrid.innerHTML = SKILL_CATEGORIES.map((category, index) =>
    renderCategoryCard(category, index)
  ).join('');

  if (options.onCardsUpdated) {
    options.onCardsUpdated(skillsGrid);
  }

  const filterBtns = Array.from(filterBar.querySelectorAll<HTMLButtonElement>('[data-skill-filter]'));
  const skillCards = Array.from(skillsGrid.querySelectorAll<HTMLElement>('[data-skill-card]'));

  const totalUnique = filterOptions[0]?.count ?? 0;

  const updateSummary = (selected: SkillFilterId) => {
    if (!summaryEl) return;
    if (selected === 'all') {
      summaryEl.textContent = `Showing ${SKILL_CATEGORIES.length} categories · ${totalUnique} unique skills`;
      return;
    }
    const matched = SKILL_CATEGORIES.find((cat) => cat.id === selected);
    if (matched) {
      summaryEl.textContent = `Showing ${matched.title} · ${matched.skills.length} skills`;
    }
  };

  const applyFilter = (selected: SkillFilterId, animate = true) => {
    filterBtns.forEach((btn) => {
      const active = btn.getAttribute('data-skill-filter') === selected;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', String(active));
    });

    const isFiltered = selected !== 'all';
    skillsGrid.classList.toggle('skills-grid--filtered', isFiltered);

    skillCards.forEach((card) => {
      const category = card.getAttribute('data-skill-card');
      const show = selected === 'all' || category === selected;
      if (show) {
        const wasHidden = card.classList.contains('hidden');
        card.classList.remove('hidden');
        card.removeAttribute('aria-hidden');
        if (animate && (wasHidden || isFiltered)) {
          card.classList.remove('skill-card--enter');
          // Force reflow so smooth filter transition replays cleanly
          void card.offsetWidth;
          card.classList.add('skill-card--enter');
        }
      } else {
        card.classList.add('hidden');
        card.setAttribute('aria-hidden', 'true');
        card.classList.remove('skill-card--enter');
      }
    });

    updateSummary(selected);

    if (options.onCardsUpdated) {
      options.onCardsUpdated(skillsGrid);
    }
  };

  filterBtns.forEach((btn, idx) => {
    btn.addEventListener('click', () => {
      const selected = (btn.getAttribute('data-skill-filter') || 'all') as SkillFilterId;
      applyFilter(selected, true);
    });

    btn.addEventListener('keydown', (event) => {
      let nextIdx = -1;
      if (event.key === 'ArrowRight') nextIdx = (idx + 1) % filterBtns.length;
      else if (event.key === 'ArrowLeft') nextIdx = (idx - 1 + filterBtns.length) % filterBtns.length;
      else if (event.key === 'Home') nextIdx = 0;
      else if (event.key === 'End') nextIdx = filterBtns.length - 1;
      if (nextIdx >= 0) {
        event.preventDefault();
        filterBtns[nextIdx].focus();
        const nextFilter = (filterBtns[nextIdx].getAttribute('data-skill-filter') || 'all') as SkillFilterId;
        applyFilter(nextFilter, true);
      }
    });
  });

  updateSummary('all');
}

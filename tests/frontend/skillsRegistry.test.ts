import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  SKILL_CATEGORIES,
  getSkillFilterOptions,
  getTotalSkillEntries,
  getUniqueSkillIds,
} from '../../frontend/src/data/skillsRegistry.ts';

const PUBLIC_DIR = path.resolve(process.cwd(), 'frontend/public');

describe('Technical Skills Registry & Icons', () => {
  it('defines exactly 8 categories and 9 filter options', () => {
    assert.equal(SKILL_CATEGORIES.length, 8);
    const filters = getSkillFilterOptions();
    assert.equal(filters.length, 9);
    assert.equal(filters[0]?.id, 'all');
    assert.equal(filters[0]?.label, 'All Skills');
  });

  it('has zero duplicate skills inside any category and excludes C/C++', () => {
    SKILL_CATEGORIES.forEach((category) => {
      const ids = category.skills.map((s) => s.id);
      const unique = new Set(ids);
      assert.equal(unique.size, ids.length, `Duplicate skill in category ${category.id}`);
      category.skills.forEach((skill) => {
        const lower = skill.name.trim().toLowerCase();
        assert.notEqual(lower, 'c', 'C must be removed from personal skills');
        assert.notEqual(lower, 'c++', 'C++ must be removed from personal skills');
      });
    });

    assert.equal(getTotalSkillEntries(), 41);
    assert.equal(getUniqueSkillIds().length, 40);
  });

  it('points every category and skill icon to an existing valid local SVG asset', () => {
    const checkSvg = (assetPath: string) => {
      const fullPath = path.join(PUBLIC_DIR, assetPath.replace(/^\/+/, ''));
      assert.ok(fs.existsSync(fullPath), `Missing SVG asset: ${assetPath}`);
      const content = fs.readFileSync(fullPath, 'utf8');
      assert.ok(content.toLowerCase().includes('<svg'), `Invalid SVG content: ${assetPath}`);
    };

    SKILL_CATEGORIES.forEach((category) => {
      checkSvg(category.icon);
      category.skills.forEach((skill) => checkSvg(skill.icon));
    });
  });
});

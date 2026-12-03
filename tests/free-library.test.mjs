import assert from 'node:assert/strict'
import test from 'node:test'
import {
  categoryToSlug,
  findFreeResourceInDesk,
  parseFreeLibrary,
  publicFreeResourcesFromDesk,
} from '../seo/freeLibrary.mjs'

test('free library starts empty — no fake seed catalog', () => {
  const shelf = parseFreeLibrary(null)
  assert.equal(shelf.resources.length, 0)
  assert.equal(publicFreeResourcesFromDesk({}).length, 0)
})

test('free library publishes only active resources with files', () => {
  const desk = {
    'rgm-free-resources': {
      payload: {
        live: true,
        resources: [
          {
            id: 'free-1',
            slug: 'weekly-budget-planner',
            title: 'Weekly Budget Planner',
            category: 'Budget Planners',
            fileUrl: 'rgm-private://user/free/a.pdf',
            active: true,
          },
          {
            id: 'free-2',
            slug: 'draft',
            title: 'Draft',
            category: 'Daily Planners',
            fileUrl: 'rgm-private://user/free/b.pdf',
            active: false,
          },
        ],
      },
    },
  }
  const live = publicFreeResourcesFromDesk(desk)
  assert.equal(live.length, 1)
  assert.equal(live[0].slug, 'weekly-budget-planner')
  assert.equal(findFreeResourceInDesk(desk, 'weekly-budget-planner')?.id, 'free-1')
  assert.equal(categoryToSlug('Budget Planners'), 'budget-planners')
})

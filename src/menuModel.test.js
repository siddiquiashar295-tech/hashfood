import test from 'node:test'
import assert from 'node:assert/strict'
import { parseVariantList, resolveMenuItemPrice, normalizeFlavorList, totals } from './util.js'

test('parseVariantList converts size/portion labels into usable price options', () => {
  assert.deepEqual(parseVariantList('Small:600, Medium:900, Large:1200'), [
    { label: 'Small', price: 600 },
    { label: 'Medium', price: 900 },
    { label: 'Large', price: 1200 },
  ])

  assert.deepEqual(parseVariantList('Half:750\nFull:1350'), [
    { label: 'Half', price: 750 },
    { label: 'Full', price: 1350 },
  ])
})

test('resolveMenuItemPrice uses variant price when selected', () => {
  const item = {
    name: 'Pepperoni Pizza',
    price: 750,
    variants: [
      { label: 'Small', price: 750 },
      { label: 'Medium', price: 1100 },
      { label: 'Large', price: 1500 },
    ],
    flavours: ['Classic', 'Creamy Tikka'],
  }

  assert.equal(resolveMenuItemPrice(item, { label: 'Medium', price: 1100 }, 'Classic'), 1100)
  assert.equal(resolveMenuItemPrice(item, 'Small', 'Classic'), 750)
  assert.equal(resolveMenuItemPrice(item, null, 'Creamy Tikka'), 750)
})

test('normalizeFlavorList trims and filters invalid flavor values', () => {
  assert.deepEqual(normalizeFlavorList('Classic, Creamy Tikka\nPeri Peri'), [
    'Classic',
    'Creamy Tikka',
    'Peri Peri',
  ])
})

test('totals subtract a configured percentage as a discount from the bill', () => {
  const result = totals(
    [{ price: 500, qty: 2 }],
    'takeaway',
    { deliveryFee: 0, freeDeliveryAbove: 0, taxPct: 10 }
  )

  assert.deepEqual(result, {
    subtotal: 1000,
    deliveryFee: 0,
    tax: 100,
    total: 900,
  })
})

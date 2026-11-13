import test from 'node:test'
import assert from 'node:assert/strict'
import { backend } from './backend.local.js'
import { parseVariantList, resolveMenuItemPrice, normalizeFlavorList, totals, buildOrderNotification } from './util.js'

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

test('buildOrderNotification creates a helpful alert for new incoming orders', () => {
  const notification = buildOrderNotification({
    type: 'delivery',
    status: 'new',
    id: 'abc123',
    name: 'Ali',
    total: 1250,
  })

  assert.deepEqual(notification, {
    title: 'New HashFood order',
    body: 'Ali placed a delivery order worth Rs. 1,250. Order code: HF-ABC12.',
    tag: 'hashfood-order-abc123',
  })
})

test('deleteOrder removes a completed order from the demo backend state', async () => {
  const orderId = await backend.createOrder({
    type: 'takeaway',
    status: 'completed',
    payment: 'Cash',
    name: 'Ali',
    phone: '03001234567',
    address: '',
    table: 0,
    note: '',
    items: [{ id: 'i1', name: 'Burger', qty: 1, price: 500 }],
    subtotal: 500,
    deliveryFee: 0,
    tax: 0,
    total: 500,
  })

  await backend.deleteOrder(orderId)

  const orders = await new Promise((resolve) => backend.subscribeOrders(resolve))
  assert.ok(!orders.some((order) => order.id === orderId))
})

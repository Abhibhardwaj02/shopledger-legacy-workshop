'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');
const reports = require('../lib/reports');

function riceLine(overrides = {}) {
  return {
    id: 1,
    sku: 'GRN-001',
    name: 'Indrayani Basmati Rice 5kg',
    hsn: '1006',
    price: 100,
    qty: 1,
    ...overrides
  };
}

function orderFromCheckout(items, coupon = '') {
  const totals = pricing.computeTotals(items, coupon);
  return {
    id: 1001,
    date: '2026-12-05',
    customer: 'Walk-in',
    paymentMode: 'cash',
    status: 'completed',
    items,
    coupon,
    subtotal: totals.subtotal,
    discount: totals.discount,
    tax: totals.tax,
    total: totals.total
  };
}

test('invoice applies the same HSN slab as checkout on order-shaped lines', () => {
  const order = orderFromCheckout([riceLine()]);
  const checkout = pricing.computeTotals(order.items, order.coupon);
  const invoiceFigures = invoice.computeInvoiceFigures(order);

  // The order route stores HSN but does not put gstRate on its line items.
  assert.equal(Object.hasOwn(order.items[0], 'gstRate'), false);
  assert.equal(checkout.tax, 5);
  assert.equal(checkout.total, 105);
  assert.equal(invoiceFigures.tax, 5);
  assert.equal(invoiceFigures.total, 105);
  assert.equal(invoiceFigures.rows[0].gstPercent, 5);
});

test('invoice applies flat coupon before calculating GST, like checkout', () => {
  // gstRate is supplied here to isolate the coupon-basis difference from the
  // separate HSN/default-rate difference captured by the previous test.
  const items = [riceLine({ price: 400, gstRate: 5 })];
  const order = orderFromCheckout(items, 'FLAT50');
  const checkout = pricing.computeTotals(items, 'FLAT50');
  const invoiceFigures = invoice.computeInvoiceFigures(order);

  assert.equal(checkout.discount, 50);
  assert.equal(checkout.tax, 17.5);
  assert.equal(checkout.total, 367.5);
  assert.equal(invoiceFigures.discount, 50);
  assert.equal(invoiceFigures.tax, 17.5);
  assert.equal(invoiceFigures.total, 367.5);
});

test('invoice percentage coupon and GST breakdown match checkout', () => {
  const items = [riceLine({ price: 600, gstRate: 5 })];
  const order = orderFromCheckout(items, 'SAVE10');
  const checkout = pricing.computeTotals(items, 'SAVE10');
  const invoiceFigures = invoice.computeInvoiceFigures(order);
  const reconciliation = reports.getGstReconciliation({ orders: [order] });

  assert.equal(checkout.discount, 60);
  assert.equal(checkout.tax, 27);
  assert.equal(checkout.total, 567);

  assert.equal(invoiceFigures.discount, 60);
  assert.equal(invoiceFigures.tax, 27);
  assert.equal(invoiceFigures.total, 567);

  assert.equal(reconciliation.mismatchCount, 0);
  assert.equal(reconciliation.rows[0].matched, true);
  assert.equal(reconciliation.rows[0].delta, 0);
  assert.equal(reconciliation.totalDelta, 0);
});

test('rendered invoice has no reconciliation warning when it matches checkout', () => {
  const order = orderFromCheckout([riceLine()]);
  const html = invoice.render(order);

  assert.doesNotMatch(html, /Invoice computed total/);
  assert.doesNotMatch(html, /differs from Order Ledger recorded total/);
  assert.match(html, /105\.00/);
});

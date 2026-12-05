'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

test('invoice GST and total match checkout for the reproduced HSN coupon order', () => {
  const items = [
    { id: 1, sku: 'GRN-001', name: 'Indrayani Basmati Rice 5kg', hsn: '1006', price: 640, qty: 1 },
    { id: 2, sku: 'OIL-001', name: 'Sunflower Oil 1L', hsn: '1512', price: 190, qty: 2 }
  ];
  const checkout = pricing.computeTotals(items, 'SAVE10');
  const order = {
    id: 1002,
    date: '2026-12-05',
    customer: 'Anil Kulkarni',
    paymentMode: 'cash',
    status: 'completed',
    items,
    coupon: 'SAVE10',
    subtotal: checkout.subtotal,
    discount: checkout.discount,
    tax: checkout.tax,
    total: checkout.total
  };

  const figures = invoice.computeInvoiceFigures(order);

  assert.equal(figures.subtotal, order.subtotal);
  assert.equal(figures.discount, order.discount);
  assert.equal(figures.tax, order.tax);
  assert.equal(figures.total, order.total);
  assert.deepEqual(figures.rows.map(row => row.gstPercent), [5, 5]);
});

const express = require('express');
const jwt = require('jsonwebtoken');
const { PrismaClient } = require('./generated/prisma');

const prisma = new PrismaClient();
const router = express.Router();

function auth(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader) return res.status(401).json({ error: 'Login zaroori hai' });

  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.userId = decoded.userId;
    next();
  } catch (err) {
    res.status(401).json({ error: 'Invalid token' });
  }
}

// VALIDATE coupon
router.post('/validate-coupon', auth, async (req, res) => {
  try {
    const { code } = req.body;
    const coupon = await prisma.coupon.findUnique({ where: { code } });

    if (!coupon) return res.status(400).json({ error: 'Invalid coupon' });
    if (new Date() > coupon.validTill) return res.status(400).json({ error: 'Coupon expire ho gaya' });

    res.json({ discountPercent: coupon.discountPercent });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// CREATE order (checkout)
router.post('/', auth, async (req, res) => {
  try {
    const { address, phone, couponCode } = req.body;

    const cartItems = await prisma.cartItem.findMany({ where: { userId: req.userId } });
    if (cartItems.length === 0) return res.status(400).json({ error: 'Cart khaali hai' });

    let total = 0;
    const orderItemsData = [];

    for (const item of cartItems) {
      const variant = await prisma.variant.findUnique({
        where: { id: item.variantId },
        include: { product: true },
      });
      if (!variant) continue;

      const price = variant.product.price + variant.extraPrice;
      total += price * item.quantity;

      orderItemsData.push({
        variantId: variant.id,
        productName: variant.product.name,
        size: variant.size,
        color: variant.color,
        price,
        quantity: item.quantity,
      });
    }

    // coupon apply
    if (couponCode) {
      const coupon = await prisma.coupon.findUnique({ where: { code: couponCode } });
      if (coupon && new Date() <= coupon.validTill) {
        total = total - (total * coupon.discountPercent) / 100;
      }
    }

    const order = await prisma.order.create({
      data: {
        userId: req.userId,
        total,
        address,
        phone,
        couponCode: couponCode || null,
        items: { create: orderItemsData },
      },
      include: { items: true },
    });

    // cart clear kar
    await prisma.cartItem.deleteMany({ where: { userId: req.userId } });

    res.status(201).json(order);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// GET my orders
router.get('/my-orders', auth, async (req, res) => {
  try {
    const orders = await prisma.order.findMany({
      where: { userId: req.userId },
      include: { items: true },
      orderBy: { createdAt: 'desc' },
    });
    res.json(orders);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
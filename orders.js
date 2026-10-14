const express = require('express');
const { PrismaClient } = require('./generated/prisma');
const { auth, adminOnly } = require('./middleware');

const prisma = new PrismaClient();
const router = express.Router();

const STATUSES = ['pending', 'confirmed', 'shipped', 'delivered', 'cancelled'];

// VALIDATE coupon
router.post('/validate-coupon', auth, async (req, res) => {
  try {
    const code = (req.body.code || '').trim().toUpperCase();
    const coupon = await prisma.coupon.findUnique({ where: { code } });

    if (!coupon) return res.status(400).json({ error: 'Invalid coupon' });
    if (new Date() > coupon.validTill) {
      return res.status(400).json({ error: 'Coupon expire ho gaya' });
    }

    res.json({ discountPercent: coupon.discountPercent });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// CREATE order
router.post('/', auth, async (req, res) => {
  try {
    const { address, phone } = req.body;
    const couponCode = (req.body.couponCode || '').trim().toUpperCase();

    if (!address || !phone) {
      return res.status(400).json({ error: 'Address aur phone zaroori hai' });
    }

    const cartItems = await prisma.cartItem.findMany({ where: { userId: req.userId } });
    if (cartItems.length === 0) return res.status(400).json({ error: 'Cart khaali hai' });

    let total = 0;
    const orderItemsData = [];
    const stockUpdates = [];

    for (const item of cartItems) {
      const variant = await prisma.variant.findUnique({
        where: { id: item.variantId },
        include: { product: true },
      });
      if (!variant) continue;

      if (variant.stock < item.quantity) {
        return res.status(400).json({
          error: `${variant.product.name} ka stock kam hai (bacha: ${variant.stock})`,
        });
      }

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

      stockUpdates.push(
        prisma.variant.update({
          where: { id: variant.id },
          data: { stock: { decrement: item.quantity } },
        })
      );
    }

    if (orderItemsData.length === 0) {
      return res.status(400).json({ error: 'Cart me valid item nahi hai' });
    }

    let appliedCoupon = null;
    if (couponCode) {
      const coupon = await prisma.coupon.findUnique({ where: { code: couponCode } });
      if (coupon && new Date() <= coupon.validTill) {
        total = total - (total * coupon.discountPercent) / 100;
        appliedCoupon = coupon.code;
      }
    }

    const createOrder = prisma.order.create({
      data: {
        userId: req.userId,
        total,
        address,
        phone,
        couponCode: appliedCoupon,
        items: { create: orderItemsData },
      },
      include: { items: true },
    });
    const clearCart = prisma.cartItem.deleteMany({ where: { userId: req.userId } });

    const [order] = await prisma.$transaction([createOrder, ...stockUpdates, clearCart]);

    res.status(201).json(order);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// MY orders (customer)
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

// ALL orders (admin)
router.get('/admin/all', adminOnly, async (req, res) => {
  try {
    const orders = await prisma.order.findMany({
      include: { items: true },
      orderBy: { createdAt: 'desc' },
    });

    const userIds = [...new Set(orders.map((o) => o.userId))];
    const users = await prisma.user.findMany({
      where: { id: { in: userIds } },
      select: { id: true, name: true, email: true },
    });
    const userMap = {};
    users.forEach((u) => (userMap[u.id] = u));

    res.json(
      orders.map((o) => ({
        ...o,
        userName: userMap[o.userId]?.name || 'Unknown',
        userEmail: userMap[o.userId]?.email || '',
      }))
    );
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// UPDATE order status (admin)
router.put('/admin/:id/status', adminOnly, async (req, res) => {
  try {
    const { status } = req.body;
    if (!STATUSES.includes(status)) {
      return res.status(400).json({ error: 'Status galat hai' });
    }

    const order = await prisma.order.update({
      where: { id: req.params.id },
      data: { status },
    });
    res.json(order);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
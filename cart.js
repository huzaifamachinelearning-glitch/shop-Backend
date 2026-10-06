const express = require('express');
const jwt = require('jsonwebtoken');
const { PrismaClient } = require('./generated/prisma');

const prisma = new PrismaClient();
const router = express.Router();

// middleware: verify token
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

// GET cart
router.get('/', auth, async (req, res) => {
  try {
    const items = await prisma.cartItem.findMany({
      where: { userId: req.userId },
    });

    // har item ke saath variant + product info jodna
    const detailed = await Promise.all(
      items.map(async (item) => {
        const variant = await prisma.variant.findUnique({
          where: { id: item.variantId },
          include: { product: true },
        });
        return { ...item, variant };
      })
    );

    res.json(detailed);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// ADD to cart
router.post('/', auth, async (req, res) => {
  try {
    const { variantId, quantity } = req.body;
    if (!variantId) return res.status(400).json({ error: 'variantId chahiye' });

    const existing = await prisma.cartItem.findUnique({
      where: { userId_variantId: { userId: req.userId, variantId } },
    });

    let item;
    if (existing) {
      item = await prisma.cartItem.update({
        where: { id: existing.id },
        data: { quantity: existing.quantity + (quantity || 1) },
      });
    } else {
      item = await prisma.cartItem.create({
        data: { userId: req.userId, variantId, quantity: quantity || 1 },
      });
    }

    res.json(item);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// UPDATE quantity
router.put('/:id', auth, async (req, res) => {
  try {
    const { quantity } = req.body;
    const item = await prisma.cartItem.update({
      where: { id: req.params.id },
      data: { quantity },
    });
    res.json(item);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// REMOVE from cart
router.delete('/:id', auth, async (req, res) => {
  try {
    await prisma.cartItem.delete({ where: { id: req.params.id } });
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
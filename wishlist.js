const express = require('express');
const { PrismaClient } = require('./generated/prisma');

const prisma = new PrismaClient();
const router = express.Router();

function auth(req, res, next) {
  const jwt = require('jsonwebtoken');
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

// GET wishlist
router.get('/', auth, async (req, res) => {
  try {
    const items = await prisma.wishlist.findMany({ where: { userId: req.userId } });
    const detailed = await Promise.all(
      items.map(async (item) => {
        const product = await prisma.product.findUnique({
          where: { id: item.productId },
          include: { variants: true },
        });
        return { ...item, product };
      })
    );
    res.json(detailed);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// ADD to wishlist
router.post('/', auth, async (req, res) => {
  try {
    const { productId } = req.body;
    const existing = await prisma.wishlist.findUnique({
      where: { userId_productId: { userId: req.userId, productId } },
    });
    if (existing) return res.json(existing);

    const item = await prisma.wishlist.create({
      data: { userId: req.userId, productId },
    });
    res.json(item);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// REMOVE from wishlist
router.delete('/:id', auth, async (req, res) => {
  try {
    await prisma.wishlist.delete({ where: { id: req.params.id } });
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
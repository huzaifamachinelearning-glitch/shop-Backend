const express = require('express');
const { PrismaClient } = require('./generated/prisma');
const { auth } = require('./middleware');

const prisma = new PrismaClient();
const router = express.Router();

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
    res.json(detailed.filter((i) => i.product));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// ADD to wishlist
router.post('/', auth, async (req, res) => {
  try {
    const { productId } = req.body;
    if (!productId) return res.status(400).json({ error: 'productId chahiye' });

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
    await prisma.wishlist.deleteMany({
      where: { id: req.params.id, userId: req.userId },
    });
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
const express = require('express');
const { PrismaClient } = require('./generated/prisma');
const { auth } = require('./middleware');

const prisma = new PrismaClient();
const router = express.Router();

// GET reviews of a product (public)
router.get('/product/:productId', async (req, res) => {
  try {
    const reviews = await prisma.review.findMany({
      where: { productId: req.params.productId },
      orderBy: { createdAt: 'desc' },
    });
    res.json(reviews);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// ADD or update my review
router.post('/', auth, async (req, res) => {
  try {
    const { productId, comment } = req.body;
    const rating = parseInt(req.body.rating);

    if (!productId || !rating || rating < 1 || rating > 5) {
      return res.status(400).json({ error: 'Rating 1 se 5 ke beech chahiye' });
    }

    const user = await prisma.user.findUnique({ where: { id: req.userId } });
    if (!user) return res.status(404).json({ error: 'User nahi mila' });

    const review = await prisma.review.upsert({
      where: { productId_userId: { productId, userId: req.userId } },
      update: { rating, comment: comment || '' },
      create: {
        productId,
        userId: req.userId,
        userName: user.name,
        rating,
        comment: comment || '',
      },
    });

    res.status(201).json(review);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// DELETE review (owner or admin)
router.delete('/:id', auth, async (req, res) => {
  try {
    const where =
      req.role === 'admin'
        ? { id: req.params.id }
        : { id: req.params.id, userId: req.userId };

    await prisma.review.deleteMany({ where });
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
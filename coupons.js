const express = require('express');
const { PrismaClient } = require('./generated/prisma');
const { adminOnly } = require('./middleware');

const prisma = new PrismaClient();
const router = express.Router();

// LIST coupons
router.get('/', adminOnly, async (req, res) => {
  try {
    const coupons = await prisma.coupon.findMany({ orderBy: { createdAt: 'desc' } });
    res.json(coupons);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// CREATE coupon
router.post('/', adminOnly, async (req, res) => {
  try {
    const code = (req.body.code || '').trim().toUpperCase();
    const discountPercent = parseInt(req.body.discountPercent);
    const validTill = new Date(req.body.validTill);

    if (!code || !discountPercent || isNaN(validTill.getTime())) {
      return res.status(400).json({ error: 'Code, discount aur date zaroori hai' });
    }
    if (discountPercent < 1 || discountPercent > 90) {
      return res.status(400).json({ error: 'Discount 1 se 90 ke beech rakho' });
    }

    const existing = await prisma.coupon.findUnique({ where: { code } });
    if (existing) return res.status(400).json({ error: 'Ye coupon code pehle se hai' });

    const coupon = await prisma.coupon.create({
      data: { code, discountPercent, validTill },
    });
    res.status(201).json(coupon);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// DELETE coupon
router.delete('/:id', adminOnly, async (req, res) => {
  try {
    await prisma.coupon.delete({ where: { id: req.params.id } });
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
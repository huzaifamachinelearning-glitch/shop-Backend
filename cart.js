const express = require('express');
const { PrismaClient } = require('./generated/prisma');
const { auth } = require('./middleware');

const prisma = new PrismaClient();
const router = express.Router();

// GET cart
router.get('/', auth, async (req, res) => {
  try {
    const items = await prisma.cartItem.findMany({ where: { userId: req.userId } });

    const detailed = await Promise.all(
      items.map(async (item) => {
        const variant = await prisma.variant.findUnique({
          where: { id: item.variantId },
          include: { product: true },
        });
        return { ...item, variant };
      })
    );

    res.json(detailed.filter((i) => i.variant));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// ADD to cart
router.post('/', auth, async (req, res) => {
  try {
    const { variantId } = req.body;
    const quantity = parseInt(req.body.quantity) || 1;
    if (!variantId) return res.status(400).json({ error: 'variantId chahiye' });

    const variant = await prisma.variant.findUnique({ where: { id: variantId } });
    if (!variant) return res.status(404).json({ error: 'Variant nahi mila' });

    const existing = await prisma.cartItem.findUnique({
      where: { userId_variantId: { userId: req.userId, variantId } },
    });

    const newQty = (existing ? existing.quantity : 0) + quantity;
    if (newQty > variant.stock) {
      return res.status(400).json({ error: `Sirf ${variant.stock} bacha hai` });
    }

    let item;
    if (existing) {
      item = await prisma.cartItem.update({
        where: { id: existing.id },
        data: { quantity: newQty },
      });
    } else {
      item = await prisma.cartItem.create({
        data: { userId: req.userId, variantId, quantity: newQty },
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
    const quantity = parseInt(req.body.quantity);
    if (!quantity || quantity < 1) {
      return res.status(400).json({ error: 'Quantity galat hai' });
    }

    const item = await prisma.cartItem.findFirst({
      where: { id: req.params.id, userId: req.userId },
    });
    if (!item) return res.status(404).json({ error: 'Item nahi mila' });

    const variant = await prisma.variant.findUnique({ where: { id: item.variantId } });
    if (variant && quantity > variant.stock) {
      return res.status(400).json({ error: `Sirf ${variant.stock} bacha hai` });
    }

    const updated = await prisma.cartItem.update({
      where: { id: item.id },
      data: { quantity },
    });
    res.json(updated);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// REMOVE from cart
router.delete('/:id', auth, async (req, res) => {
  try {
    await prisma.cartItem.deleteMany({
      where: { id: req.params.id, userId: req.userId },
    });
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
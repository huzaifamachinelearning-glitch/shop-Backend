const express = require('express');
const { PrismaClient } = require('./generated/prisma');

const prisma = new PrismaClient();
const router = express.Router();

// LIST all products (with variants)
router.get('/', async (req, res) => {
  try {
    const products = await prisma.product.findMany({
      include: { variants: true },
      orderBy: { createdAt: 'desc' },
    });
    res.json(products);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// GET single product by id
router.get('/:id', async (req, res) => {
  try {
    const product = await prisma.product.findUnique({
      where: { id: req.params.id },
      include: { variants: true },
    });
    if (!product) return res.status(404).json({ error: 'Product not found' });
    res.json(product);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// ADD new product (admin only — abhi ke liye open rakha hai, baad me protect karenge)
router.post('/', async (req, res) => {
  try {
    const { name, description, price, category, imageUrls, variants } = req.body;
    if (!name || !price) {
      return res.status(400).json({ error: 'Name aur price zaroori hai' });
    }

    const product = await prisma.product.create({
      data: {
        name,
        description: description || '',
        price,
        category: category || '',
        imageUrls: imageUrls || [],
        variants: {
          create: variants || [],
        },
      },
      include: { variants: true },
    });

    res.status(201).json(product);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
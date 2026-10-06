const express = require("express");
const cors = require("cors");
const authRoutes = require("./auth");
const productRoutes = require("./products");

const app = express();

app.use(cors());
app.use(express.json());

app.get("/health", (req, res) => {
  res.json({ ok: true });
});

app.use("/auth", authRoutes);
app.use("/products", productRoutes);

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`Backend running on port ${PORT}`);
});
const cartRoutes = require('./cart');
const wishlistRoutes = require('./wishlist');
const orderRoutes = require('./orders');

app.use('/cart', cartRoutes);
app.use('/wishlist', wishlistRoutes);
app.use('/orders', orderRoutes);
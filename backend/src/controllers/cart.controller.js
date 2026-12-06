const cartService = require('../services/cart.service');

async function getCart(req, res) {
  res.json(await cartService.getCart(req.cartOwner));
}

async function addItem(req, res) {
  res.status(201).json(await cartService.addItem(req.cartOwner, req.body));
}

async function updateItem(req, res) {
  res.json(await cartService.updateItem(req.cartOwner, req.params.variantSku, req.body));
}

async function removeItem(req, res) {
  res.json(await cartService.removeItem(req.cartOwner, req.params.variantSku));
}

async function clearCart(req, res) {
  res.json(await cartService.clearCart(req.cartOwner));
}

module.exports = { getCart, addItem, updateItem, removeItem, clearCart };

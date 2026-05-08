import { Router } from 'express';
import { getDB } from '../db';

const router = Router();

// Get all drinks (for customers)
router.get('/', async (req, res) => {
  try {
    const db = getDB();
    const drinks = await db.all('SELECT id, name, price, category, is_available FROM drinks WHERE is_available = 1');
    res.json(drinks);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch drinks' });
  }
});

// Get all drinks including recipes (for bartenders/admin)
router.get('/admin', async (req, res) => {
  try {
    const db = getDB();
    const drinks = await db.all('SELECT * FROM drinks');
    // Parse recipe JSON string
    const drinksWithRecipes = drinks.map(drink => ({
      ...drink,
      recipe: drink.recipe ? JSON.parse(drink.recipe) : []
    }));
    res.json(drinksWithRecipes);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch drinks for admin' });
  }
});

// Add a new drink
router.post('/admin', async (req, res) => {
  const { name, price, cost, category, recipe, is_available } = req.body;
  try {
    const db = getDB();
    const result = await db.run(
      'INSERT INTO drinks (name, price, cost, category, recipe, is_available) VALUES (?, ?, ?, ?, ?, ?)',
      name, price, cost || 0, category || '經典調酒', JSON.stringify(recipe), is_available ? 1 : 0
    );
    res.status(201).json({ id: result.lastID });
  } catch (error) {
    res.status(500).json({ error: 'Failed to add drink' });
  }
});

// Update a drink
router.put('/admin/:id', async (req, res) => {
  const { id } = req.params;
  const { name, price, cost, category, recipe, is_available } = req.body;
  try {
    const db = getDB();
    await db.run(
      'UPDATE drinks SET name = ?, price = ?, cost = ?, category = ?, recipe = ?, is_available = ? WHERE id = ?',
      name, price, cost || 0, category || '經典調酒', JSON.stringify(recipe), is_available ? 1 : 0, id
    );
    res.json({ message: 'Drink updated successfully' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to update drink' });
  }
});

// Delete a drink
router.delete('/admin/:id', async (req, res) => {
  const { id } = req.params;
  try {
    const db = getDB();
    await db.run('DELETE FROM drinks WHERE id = ?', id);
    res.json({ message: 'Drink deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete drink' });
  }
});

export default router;

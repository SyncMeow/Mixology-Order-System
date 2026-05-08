import { Router } from 'express';
import { getDB } from '../db';

const router = Router();

// Submit a new order
router.post('/', async (req, res) => {
  const { table_number, items, total_amount, remarks } = req.body;
  try {
    const db = getDB();
    
    // Start transaction
    await db.run('BEGIN TRANSACTION');
    
    const result = await db.run(
      'INSERT INTO orders (table_number, total_amount, remarks) VALUES (?, ?, ?)',
      table_number, total_amount, remarks
    );
    const orderId = result.lastID;

    for (const item of items) {
      await db.run(
        'INSERT INTO order_items (order_id, drink_id, quantity) VALUES (?, ?, ?)',
        orderId, item.drink_id, item.quantity
      );
    }

    await db.run('COMMIT');
    res.status(201).json({ id: orderId });
  } catch (error) {
    const db = getDB();
    await db.run('ROLLBACK');
    res.status(500).json({ error: 'Failed to submit order' });
  }
});

// Get all orders (for bartender dashboard)
router.get('/admin', async (req, res) => {
  try {
    const db = getDB();
    const orders = await db.all(`
      SELECT o.*, 
             GROUP_CONCAT(d.name || ' x' || oi.quantity, ', ') as items_summary
      FROM orders o
      JOIN order_items oi ON o.id = oi.order_id
      JOIN drinks d ON oi.drink_id = d.id
      WHERE o.status = 'pending'
      GROUP BY o.id
      ORDER BY o.created_at ASC
    `);
    res.json(orders);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch orders' });
  }
});

// Get completed orders history and total revenue
router.get('/admin/history', async (req, res) => {
  try {
    const db = getDB();
    const history = await db.all(`
      SELECT o.*, 
             GROUP_CONCAT(d.name || ' x' || oi.quantity, ', ') as items_summary,
             SUM(d.cost * oi.quantity) as order_cost
      FROM orders o
      JOIN order_items oi ON o.id = oi.order_id
      JOIN drinks d ON oi.drink_id = d.id
      WHERE o.status = 'completed'
      GROUP BY o.id
      ORDER BY o.completed_at DESC
    `);
    
    const revenueResult = await db.get("SELECT SUM(total_amount) as total FROM orders WHERE status = 'completed'");
    const costResult = await db.get(`
      SELECT SUM(d.cost * oi.quantity) as total_cost
      FROM orders o
      JOIN order_items oi ON o.id = oi.order_id
      JOIN drinks d ON oi.drink_id = d.id
      WHERE o.status = 'completed'
    `);
    
    // Auto-update daily summaries for previous days
    const today = new Date().toISOString().split('T')[0];
    const pastOrders = await db.all(`
      SELECT DATE(completed_at) as order_date,
             SUM(total_amount) as day_revenue,
             SUM(total_amount - (d.cost * oi.quantity)) as day_profit,
             SUM(oi.quantity) as day_drinks,
             COUNT(DISTINCT o.id) as day_count
      FROM orders o
      JOIN order_items oi ON o.id = oi.order_id
      JOIN drinks d ON oi.drink_id = d.id
      WHERE o.status = 'completed' AND DATE(completed_at) < ?
      GROUP BY order_date
    `, today);

    for (const day of pastOrders) {
      await db.run(`
        INSERT INTO daily_summaries (date, revenue, profit, total_drinks, order_count)
        VALUES (?, ?, ?, ?, ?)
        ON CONFLICT(date) DO UPDATE SET
        revenue = excluded.revenue,
        profit = excluded.profit,
        total_drinks = excluded.total_drinks,
        order_count = excluded.order_count
      `, day.order_date, day.day_revenue, day.day_profit, day.day_drinks, day.day_count);
    }

    res.json({
      history,
      total_revenue: revenueResult?.total || 0,
      total_cost: costResult?.total_cost || 0
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch history' });
  }
});

// Get daily analytics data
router.get('/admin/stats', async (req, res) => {
  try {
    const db = getDB();
    const summaries = await db.all('SELECT * FROM daily_summaries ORDER BY date ASC');
    
    // Include today's live data
    const today = new Date().toISOString().split('T')[0];
    const liveToday = await db.get(`
      SELECT DATE(completed_at) as date,
             SUM(total_amount) as revenue,
             SUM(total_amount - (d.cost * oi.quantity)) as profit,
             SUM(oi.quantity) as total_drinks,
             COUNT(DISTINCT o.id) as order_count
      FROM orders o
      JOIN order_items oi ON o.id = oi.order_id
      JOIN drinks d ON oi.drink_id = d.id
      WHERE o.status = 'completed' AND DATE(completed_at) = ?
    `, today);

    if (liveToday && liveToday.revenue) {
      summaries.push(liveToday);
    }

    res.json(summaries);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch stats' });
  }
});

// Update order status
router.put('/admin/:id/status', async (req, res) => {
  const { id } = req.params;
  const { status } = req.body;
  try {
    const db = getDB();
    const completedAt = status === 'completed' ? new Date().toISOString() : null;
    await db.run(
      'UPDATE orders SET status = ?, completed_at = ? WHERE id = ?',
      status, completedAt, id
    );
    res.json({ message: 'Order status updated' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to update order status' });
  }
});

// Delete an order (only if it was created today)
router.delete('/admin/:id', async (req, res) => {
  const { id } = req.params;
  try {
    const db = getDB();
    const today = new Date().toISOString().split('T')[0];
    
    // Check if the order was created today
    const order = await db.get('SELECT * FROM orders WHERE id = ?', id);
    if (!order) {
      return res.status(404).json({ error: 'Order not found' });
    }
    
    const orderDate = new Date(order.created_at).toISOString().split('T')[0];
    if (orderDate !== today) {
      return res.status(403).json({ error: 'Cannot delete orders from previous days' });
    }

    // Delete related items and the order
    await db.run('BEGIN TRANSACTION');
    await db.run('DELETE FROM order_items WHERE order_id = ?', id);
    await db.run('DELETE FROM orders WHERE id = ?', id);
    await db.run('COMMIT');
    
    res.json({ message: 'Order deleted successfully' });
  } catch (error) {
    const db = getDB();
    await db.run('ROLLBACK');
    res.status(500).json({ error: 'Failed to delete order' });
  }
});

export default router;

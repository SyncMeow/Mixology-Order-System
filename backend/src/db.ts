import sqlite3 from 'sqlite3';
import { open, Database } from 'sqlite';
import path from 'path';

let db: Database;

export const initDB = async () => {
  db = await open({
    filename: path.join(import.meta.dirname, '../database.sqlite'),
    driver: sqlite3.Database
  });

  // 1. Create drinks table
  await db.exec(`
    CREATE TABLE IF NOT EXISTS drinks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT UNIQUE NOT NULL,
      price INTEGER NOT NULL,
      cost INTEGER DEFAULT 0,
      category TEXT DEFAULT '經典調酒',
      recipe TEXT,
      is_available BOOLEAN DEFAULT 1
    );
  `);

  // Migration: Add category column to drinks if it doesn't exist
  try {
    await db.exec('ALTER TABLE drinks ADD COLUMN category TEXT DEFAULT "經典調酒"');
  } catch (e) {}
  
  // Migration: Add cost column to drinks if it doesn't exist
  try {
    await db.exec('ALTER TABLE drinks ADD COLUMN cost INTEGER DEFAULT 0');
  } catch (e) {}

  // 2. Create orders table
  await db.exec(`
    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      table_number TEXT NOT NULL,
      total_amount INTEGER NOT NULL,
      status TEXT DEFAULT 'pending',
      remarks TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      completed_at DATETIME
    );
  `);

  // Migration: Add remarks column to orders if it doesn't exist
  try {
    await db.exec('ALTER TABLE orders ADD COLUMN remarks TEXT');
  } catch (e) {}

  // 3. Create order_items and daily_summaries tables
  await db.exec(`
    CREATE TABLE IF NOT EXISTS order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL,
      drink_id INTEGER NOT NULL,
      quantity INTEGER NOT NULL,
      FOREIGN KEY (order_id) REFERENCES orders(id),
      FOREIGN KEY (drink_id) REFERENCES drinks(id)
    );

    CREATE TABLE IF NOT EXISTS daily_summaries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      date TEXT UNIQUE NOT NULL,
      revenue INTEGER DEFAULT 0,
      profit INTEGER DEFAULT 0,
      total_drinks INTEGER DEFAULT 0,
      order_count INTEGER DEFAULT 0
    );
  `);

  // Seed some initial drinks if the table is empty
  const drinks = await db.all('SELECT * FROM drinks');
  if (drinks.length === 0) {
    await db.run(
      'INSERT INTO drinks (name, price, cost, category, recipe) VALUES (?, ?, ?, ?, ?)',
      'Mojito', 250, 80, '經典調酒', JSON.stringify([
        { ingredient: 'White Rum', amount: '50ml' },
        { ingredient: 'Lime Juice', amount: '30ml' },
        { ingredient: 'Simple Syrup', amount: '15ml' },
        { ingredient: 'Mint Leaves', amount: '8-10' },
        { ingredient: 'Soda Water', amount: 'Top up' }
      ])
    );
    await db.run(
      'INSERT INTO drinks (name, price, cost, category, recipe) VALUES (?, ?, ?, ?, ?)',
      'Old Fashioned', 300, 100, '經典調酒', JSON.stringify([
        { ingredient: 'Bourbon', amount: '60ml' },
        { ingredient: 'Angostura Bitters', amount: '2 dashes' },
        { ingredient: 'Sugar Cube', amount: '1' },
        { ingredient: 'Water', amount: 'few drops' }
      ])
    );
  }

  console.log('Database initialized');
};

export const getDB = () => db;

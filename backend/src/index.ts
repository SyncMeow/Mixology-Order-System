import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { initDB } from './db';
import drinkRoutes from './routes/drinks';
import orderRoutes from './routes/orders';

dotenv.config();

const app = express();
const port = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

app.use('/api/drinks', drinkRoutes);
app.use('/api/orders', orderRoutes);

const startServer = async () => {
  await initDB();
  app.listen(port, () => {
    console.log(`Server is running at http://localhost:${port}`);
  });
};

startServer();

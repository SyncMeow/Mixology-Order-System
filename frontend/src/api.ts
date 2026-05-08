import axios from 'axios';

const API_BASE_URL = 'http://localhost:3001/api';

export type Drink = {
  id: number;
  name: string;
  price: number;
  cost: number;
  category: string;
  recipe?: { ingredient: string; amount: string }[];
  is_available: boolean;
}
export type Order = {
  id: number;
  table_number: string;
  total_amount: number;
  status: 'pending' | 'completed' | 'cancelled';
  remarks?: string;
  created_at: string;
  completed_at?: string;
  items_summary: string;
}

export const api = {
  getDrinks: () => axios.get<Drink[]>(`${API_BASE_URL}/drinks`),
  getAdminDrinks: () => axios.get<Drink[]>(`${API_BASE_URL}/drinks/admin`),
  addDrink: (drink: Partial<Drink>) => axios.post(`${API_BASE_URL}/drinks/admin`, drink),
  updateDrink: (id: number, drink: Partial<Drink>) => axios.put(`${API_BASE_URL}/drinks/admin/${id}`, drink),
  deleteDrink: (id: number) => axios.delete(`${API_BASE_URL}/drinks/admin/${id}`),
  submitOrder: (order: { table_number: string; items: { drink_id: number; quantity: number }[]; total_amount: number, remarks?: string }) => 
    axios.post(`${API_BASE_URL}/orders`, order),
  getAdminOrders: () => axios.get<Order[]>(`${API_BASE_URL}/orders/admin`),
  getOrderHistory: () => axios.get<{ history: Order[], total_revenue: number, total_cost: number }>(`${API_BASE_URL}/orders/admin/history`),
  getStats: () => axios.get<{ date: string, revenue: number, profit: number, total_drinks: number, order_count: number }[]>(`${API_BASE_URL}/orders/admin/stats`),
  updateOrderStatus: (id: number, status: string) => axios.put(`${API_BASE_URL}/orders/admin/${id}/status`, { status }),
  deleteOrder: (id: number) => axios.delete(`${API_BASE_URL}/orders/admin/${id}`),
};

import React, { useState, useEffect, useMemo } from 'react';
import { ShoppingCart, ClipboardList, Settings, Plus, Minus, CheckCircle, Clock, Utensils, Tag, Star, Wine, BarChart3, TrendingUp, Calendar, Search, X } from 'lucide-react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { api } from './api';
import type { Drink, Order } from './api';

const ClockDisplay: React.FC = () => {
  const [time, setTime] = useState(new Date());
  useEffect(() => {
    const timer = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);
  return (
    <div className="flex flex-col items-end font-mono text-sm">
      <div className="text-amber-500 font-bold">{time.toLocaleDateString()}</div>
      <div className="text-gray-400">{time.toLocaleTimeString()}</div>
    </div>
  );
};

const App: React.FC = () => {
  const [view, setView] = useState<'customer' | 'admin'>('customer');
  const [drinks, setDrinks] = useState<Drink[]>([]);
  const [cart, setCart] = useState<{ [id: number]: number }>({});
  const [tableNumber, setTableNumber] = useState('');
  const [remarks, setRemarks] = useState('');
  const [orders, setOrders] = useState<Order[]>([]);
  const [history, setHistory] = useState<Order[]>([]);
  const [stats, setStats] = useState<any[]>([]);
  const [totalRevenue, setTotalRevenue] = useState(0);
  const [totalCost, setTotalCost] = useState(0);
  const [adminView, setAdminView] = useState<'orders' | 'history' | 'analytics' | 'settings'>('orders');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [message, setMessage] = useState('');
  const [editingDrink, setEditingDrink] = useState<Partial<Drink> | null>(null);
  
  // Search states
  const [customerSearch, setCustomerSearch] = useState('');
  const [adminSearch, setAdminSearch] = useState('');

  useEffect(() => {
    fetchDrinks();
    if (view === 'admin') {
      refreshAdminData();
      const interval = setInterval(refreshAdminData, 5000);
      return () => clearInterval(interval);
    }
  }, [view]);

  const refreshAdminData = () => {
    fetchOrders();
    fetchHistory();
    fetchStats();
  };

  const fetchDrinks = async () => {
    try {
      const res = view === 'admin' ? await api.getAdminDrinks() : await api.getDrinks();
      setDrinks(res.data);
    } catch (err) {
      console.error('Failed to fetch drinks', err);
    }
  };

  const fetchOrders = async () => {
    try {
      const res = await api.getAdminOrders();
      setOrders(res.data);
    } catch (err) {
      console.error('Failed to fetch orders', err);
    }
  };

  const fetchHistory = async () => {
    try {
      const res = await api.getOrderHistory();
      setHistory(res.data.history);
      setTotalRevenue(res.data.total_revenue);
      setTotalCost(res.data.total_cost);
    } catch (err) {
      console.error('Failed to fetch history', err);
    }
  };

  const fetchStats = async () => {
    try {
      const res = await api.getStats();
      setStats(res.data);
    } catch (err) {
      console.error('Failed to fetch stats', err);
    }
  };

  const addToCart = (id: number) => {
    setCart(prev => ({ ...prev, [id]: (prev[id] || 0) + 1 }));
  };

  const removeFromCart = (id: number) => {
    setCart(prev => {
      const next = { ...prev };
      if (next[id] > 1) next[id]--;
      else delete next[id];
      return next;
    });
  };

  const calculateTotal = () => {
    return Object.entries(cart).reduce((total, [id, qty]) => {
      const drink = drinks.find(d => d.id === parseInt(id));
      return total + (drink ? drink.price * qty : 0);
    }, 0);
  };

  const handleCheckout = async () => {
    if (!tableNumber) {
      alert('請輸入桌號');
      return;
    }
    setIsSubmitting(true);
    try {
      const items = Object.entries(cart).map(([id, qty]) => ({
        drink_id: parseInt(id),
        quantity: qty
      }));
      await api.submitOrder({
        table_number: tableNumber,
        items,
        total_amount: calculateTotal(),
        remarks
      });
      setCart({});
      setTableNumber('');
      setRemarks('');
      setMessage('訂單已送出！請至吧檯以現金付款。');
      setTimeout(() => setMessage(''), 5000);
    } catch (err) {
      alert('送出訂單失敗');
    } finally {
      setIsSubmitting(false);
    }
  };

  const markAsCompleted = async (id: number) => {
    try {
      await api.updateOrderStatus(id, 'completed');
      refreshAdminData();
    } catch (err) {
      alert('更新失敗');
    }
  };

  const handleDeleteOrder = async (id: number) => {
    if (!confirm('確定要刪除這筆訂單嗎？此動作無法復原。')) return;
    try {
      await api.deleteOrder(id);
      refreshAdminData();
    } catch (err: any) {
      alert(err.response?.data?.error || '刪除失敗');
    }
  };

  const handleSaveDrink = async () => {
    if (!editingDrink?.name || !editingDrink.price) {
      alert('請填寫品名與價格');
      return;
    }
    try {
      const drinkData = {
        ...editingDrink,
        category: editingDrink.category || '經典調酒'
      };
      if (editingDrink.id) {
        await api.updateDrink(editingDrink.id, drinkData);
      } else {
        await api.addDrink(drinkData);
      }
      setEditingDrink(null);
      fetchDrinks();
      setMessage('酒單已更新');
      setTimeout(() => setMessage(''), 3000);
    } catch (err) {
      alert('儲存失敗');
    }
  };

  const handleDeleteDrink = async (id: number) => {
    if (!confirm('確定要刪除此品項嗎？')) return;
    try {
      await api.deleteDrink(id);
      fetchDrinks();
    } catch (err) {
      alert('刪除失敗');
    }
  };

  const addIngredient = () => {
    setEditingDrink(prev => ({
      ...prev,
      recipe: [...(prev?.recipe || []), { ingredient: '', amount: '' }]
    }));
  };

  const updateIngredient = (index: number, field: 'ingredient' | 'amount', value: string) => {
    setEditingDrink(prev => {
      const nextRecipe = [...(prev?.recipe || [])];
      nextRecipe[index] = { ...nextRecipe[index]!, [field]: value };
      return { ...prev, recipe: nextRecipe };
    });
  };

  const removeIngredient = (index: number) => {
    setEditingDrink(prev => ({
      ...prev,
      recipe: prev?.recipe?.filter((_, i) => i !== index)
    }));
  };

  const getTimeDiff = (createdAt: string) => {
    const start = new Date(createdAt).getTime();
    const now = new Date().getTime();
    return Math.floor((now - start) / 1000 / 60);
  };

  const getCategoryIcon = (category: string) => {
    return category === '當日特調' ? <Star size={20} /> : <Wine size={20} />;
  };

  const sortedCategories = ['經典調酒', '當日特調'];

  // Filtered drinks based on search
  const filteredCustomerDrinks = useMemo(() => {
    return drinks.filter(d => d.name.toLowerCase().includes(customerSearch.toLowerCase()));
  }, [drinks, customerSearch]);

  const filteredAdminDrinks = useMemo(() => {
    return drinks.filter(d => d.name.toLowerCase().includes(adminSearch.toLowerCase()));
  }, [drinks, adminSearch]);

  return (
    <div className="min-h-screen bg-gray-900 text-white font-sans">
      <nav className="bg-gray-800 p-4 flex justify-between items-center sticky top-0 z-50 shadow-lg">
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Utensils className="text-amber-500" />
          Midnight Bar
        </h1>
        <div className="flex items-center gap-6">
          <ClockDisplay />
          <div className="flex gap-2">
            <button 
              onClick={() => setView('customer')}
              className={`px-4 py-2 rounded-lg transition text-sm font-bold ${view === 'customer' ? 'bg-amber-600' : 'hover:bg-gray-700'}`}
            >
              點餐端
            </button>
            <button 
              onClick={() => setView('admin')}
              className={`px-4 py-2 rounded-lg transition text-sm font-bold ${view === 'admin' ? 'bg-amber-600' : 'hover:bg-gray-700'}`}
            >
              調酒端
            </button>
          </div>
        </div>
      </nav>

      <main className="container mx-auto p-4 md:p-8">
        {view === 'customer' ? (
          <div className="max-w-4xl mx-auto">
            <div className="flex flex-col md:flex-row md:items-center justify-between mb-8 border-b border-gray-700 pb-4 gap-4">
              <h2 className="text-3xl font-bold">精選調酒</h2>
              
              {/* Search Bar */}
              <div className="relative group">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 group-focus-within:text-amber-500 transition-colors" size={18} />
                <input 
                  type="text" 
                  placeholder="搜尋調酒名稱..." 
                  value={customerSearch}
                  onChange={(e) => setCustomerSearch(e.target.value)}
                  className="bg-gray-800 border border-gray-700 rounded-full pl-10 pr-10 py-2 w-full md:w-64 focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500 transition-all text-sm"
                />
                {customerSearch && (
                  <button 
                    onClick={() => setCustomerSearch('')}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-white"
                  >
                    <X size={14} />
                  </button>
                )}
              </div>
            </div>

            {message && (
              <div className="bg-green-600 text-white p-4 rounded-lg mb-6 flex items-center gap-2 animate-bounce">
                <CheckCircle /> {message}
              </div>
            )}
            
            <div className="space-y-12 pb-32">
              {sortedCategories.map(cat => {
                const drinksInCat = filteredCustomerDrinks.filter(d => (d.category || '經典調酒') === cat);
                if (drinksInCat.length === 0) return null;
                return (
                  <div key={cat}>
                    <h3 className={`text-xl font-bold mb-6 flex items-center gap-2 uppercase tracking-widest ${cat === '當日特調' ? 'text-purple-400' : 'text-amber-500'}`}>
                      {getCategoryIcon(cat)} {cat}
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      {drinksInCat.map(drink => (
                        <div key={drink.id} className="bg-gray-800 p-6 rounded-xl border border-gray-700 hover:border-amber-500 transition shadow-xl">
                          <div className="flex justify-between items-start">
                            <div>
                              <h3 className="text-xl font-bold">{drink.name}</h3>
                              <p className="text-amber-500 text-lg font-semibold mt-1">${drink.price}</p>
                            </div>
                            <div className="flex items-center gap-3 bg-gray-900 rounded-lg p-1">
                              <button onClick={() => removeFromCart(drink.id)} className="p-1 hover:text-amber-500"><Minus size={20} /></button>
                              <span className="w-6 text-center font-bold">{cart[drink.id] || 0}</span>
                              <button onClick={() => addToCart(drink.id)} className="p-1 hover:text-amber-500"><Plus size={20} /></button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
              {drinks.length > 0 && filteredCustomerDrinks.length === 0 && (
                <div className="text-center py-20 bg-gray-800/30 rounded-3xl border border-dashed border-gray-700">
                  <Search size={48} className="mx-auto text-gray-600 mb-4" />
                  <p className="text-gray-500 font-bold">找不到與 "{customerSearch}" 相關的調酒</p>
                </div>
              )}
              {drinks.length === 0 && <div className="text-gray-500 text-center py-10">載入中或尚無酒品...</div>}
            </div>

            {Object.keys(cart).length > 0 && (
              <div className="fixed bottom-0 left-0 right-0 bg-gray-800/95 backdrop-blur-md p-6 shadow-2xl border-t border-gray-700 z-40">
                <div className="max-w-4xl mx-auto flex flex-col gap-4">
                  <div className="flex flex-col md:flex-row gap-4 items-center justify-between">
                    <div className="flex items-center gap-4 w-full md:w-auto">
                      <input 
                        type="text" 
                        placeholder="桌號" 
                        value={tableNumber}
                        onChange={(e) => setTableNumber(e.target.value)}
                        className="bg-gray-900 border border-gray-600 rounded-lg px-4 py-2 focus:outline-none focus:border-amber-500 w-20 text-white font-bold"
                      />
                      <input 
                        type="text" 
                        placeholder="備註 (如: 少冰, 去冰...)" 
                        value={remarks}
                        onChange={(e) => setRemarks(e.target.value)}
                        className="bg-gray-900 border border-gray-600 rounded-lg px-4 py-2 focus:outline-none focus:border-amber-500 flex-1 md:w-64 text-white text-sm"
                      />
                      <div className="text-xl whitespace-nowrap">
                        總計: <span className="text-amber-500 font-bold">${calculateTotal()}</span>
                      </div>
                    </div>
                    <button 
                      onClick={handleCheckout}
                      disabled={isSubmitting}
                      className="bg-amber-600 hover:bg-amber-700 text-white px-8 py-3 rounded-lg font-bold flex items-center gap-2 w-full md:w-auto justify-center transition disabled:opacity-50"
                    >
                      <ShoppingCart size={20} />
                      {isSubmitting ? '處理中...' : '確認下單'}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div>
            <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-6 mb-8 border-b border-gray-700 pb-4">
              <div className="flex flex-wrap gap-4">
                {[
                  { id: 'orders', label: `待出訂單 (${orders.length})`, icon: <ClipboardList size={18}/> },
                  { id: 'history', label: '已出歷史', icon: <CheckCircle size={18}/> },
                  { id: 'analytics', label: '營收數據', icon: <TrendingUp size={18}/> },
                  { id: 'settings', label: '酒單管理', icon: <Settings size={18}/> }
                ].map(tab => (
                  <button 
                    key={tab.id}
                    onClick={() => setAdminView(tab.id as any)}
                    className={`flex items-center gap-2 text-lg font-bold transition px-4 py-2 rounded-xl ${adminView === tab.id ? 'bg-amber-600 text-white' : 'text-gray-400 hover:text-gray-200 hover:bg-gray-800'}`}
                  >
                    {tab.icon} {tab.label}
                  </button>
                ))}
              </div>
              <div className="flex gap-4">
                <div className="bg-gray-800 px-6 py-3 rounded-2xl border border-gray-700 shadow-inner min-w-[140px]">
                  <span className="text-gray-400 text-xs block mb-1 uppercase font-black tracking-widest">Revenue</span>
                  <span className="text-3xl font-black text-amber-500 font-mono">${totalRevenue}</span>
                </div>
                <div className="bg-gray-800 px-6 py-3 rounded-2xl border border-gray-700 shadow-inner min-w-[140px]">
                  <span className="text-gray-400 text-xs block mb-1 uppercase font-black tracking-widest">Profit</span>
                  <span className="text-3xl font-black text-green-400 font-mono">${totalRevenue - totalCost}</span>
                </div>
              </div>
            </div>

            {adminView === 'orders' ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {orders.map(order => {
                  const waitTime = getTimeDiff(order.created_at);
                  const isLate = waitTime >= 15;
                  return (
                    <div key={order.id} className={`p-6 rounded-xl border transition shadow-xl ${isLate ? 'bg-red-900/40 border-red-500 animate-pulse' : 'bg-gray-800 border-gray-700'}`}>
                      <div className="flex justify-between items-start mb-4">
                        <div>
                          <span className="bg-amber-600 text-xs font-bold px-2 py-1 rounded mb-2 inline-block">Table {order.table_number}</span>
                          <h3 className="text-xl font-bold">訂單 #{order.id}</h3>
                        </div>
                        <div className={`flex items-center gap-1 font-mono ${isLate ? 'text-red-400' : 'text-gray-400'}`}>
                          <Clock size={16} /> {waitTime}m
                        </div>
                      </div>
                      <p className="text-gray-300 mb-2 min-h-[3rem] font-bold">{order.items_summary}</p>
                      {order.remarks && (
                        <div className="bg-amber-900/20 border border-amber-500/30 p-3 rounded-lg mb-4 text-amber-200 text-sm italic">
                          <span className="font-black not-italic block text-[10px] uppercase text-amber-500 mb-1">Remarks:</span>
                          "{order.remarks}"
                        </div>
                      )}
                      <div className="flex justify-between items-center">
                        <div className="flex gap-2">
                          <button 
                            onClick={() => handleDeleteOrder(order.id)}
                            className="bg-red-900/20 hover:bg-red-900/40 text-red-400 p-2 rounded-lg transition"
                            title="刪除訂單"
                          >
                            <Plus size={18} className="rotate-45" />
                          </button>
                          <span className="text-lg font-bold text-amber-500 font-mono">${order.total_amount}</span>
                        </div>
                        <button 
                          onClick={() => markAsCompleted(order.id)}
                          className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg font-bold transition flex items-center gap-2"
                        >
                          <CheckCircle size={18} /> 已出單
                        </button>
                      </div>
                    </div>
                  );
                })}
                {orders.length === 0 && <div className="text-gray-500 bg-gray-800/50 p-8 rounded-xl text-center col-span-full border border-dashed border-gray-700 font-bold">目前沒有待處理訂單</div>}
              </div>
            ) : adminView === 'history' ? (
              <div className="bg-gray-800 rounded-xl border border-gray-700 overflow-hidden shadow-2xl">
                <table className="w-full text-left">
                  <thead className="bg-gray-900 text-gray-400 uppercase text-xs tracking-wider">
                    <tr>
                      <th className="px-6 py-4">時間</th>
                      <th className="px-6 py-4">桌號</th>
                      <th className="px-6 py-4">品項</th>
                      <th className="px-6 py-4 text-right">金額</th>
                      <th className="px-6 py-4 text-right">操作</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-700">
                    {history.map(order => {
                      const orderDate = new Date(order.created_at).toISOString().split('T')[0];
                      const today = new Date().toISOString().split('T')[0];
                      const isToday = orderDate === today;

                      return (
                        <tr key={order.id} className="hover:bg-gray-700/30 transition">
                          <td className="px-6 py-4 text-sm text-gray-400 font-mono">
                            {new Date(order.completed_at || '').toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </td>
                          <td className="px-6 py-4">
                            <div className="font-bold">Table {order.table_number}</div>
                            {order.remarks && <div className="text-[10px] text-amber-500 italic mt-1 font-bold">"{order.remarks}"</div>}
                          </td>
                          <td className="px-6 py-4 text-sm text-gray-300">{order.items_summary}</td>
                          <td className="px-6 py-4 text-right font-bold text-green-400 font-mono">${order.total_amount}</td>
                          <td className="px-6 py-4 text-right">
                            {isToday && (
                              <button 
                                onClick={() => handleDeleteOrder(order.id)}
                                className="text-red-400 hover:text-red-300 text-xs font-bold uppercase tracking-widest"
                              >
                                Delete
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                    {history.length === 0 && (
                      <tr>
                        <td colSpan={5} className="px-6 py-12 text-center text-gray-500 font-bold">尚無出單紀錄</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            ) : adminView === 'analytics' ? (
              <div className="space-y-8 animate-in fade-in duration-500">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <div className="bg-gray-800 p-6 rounded-2xl border border-gray-700 shadow-xl">
                    <div className="flex items-center gap-3 text-amber-500 mb-2">
                      <BarChart3 size={20} />
                      <h4 className="font-bold text-sm uppercase tracking-wider">今日出酒數</h4>
                    </div>
                    <p className="text-4xl font-black font-mono">{stats.find(s => s.date === new Date().toISOString().split('T')[0])?.total_drinks || 0} <span className="text-sm text-gray-500 font-normal">杯</span></p>
                  </div>
                  <div className="bg-gray-800 p-6 rounded-2xl border border-gray-700 shadow-xl">
                    <div className="flex items-center gap-3 text-purple-400 mb-2">
                      <Calendar size={20} />
                      <h4 className="font-bold text-sm uppercase tracking-wider">累積營業天數</h4>
                    </div>
                    <p className="text-4xl font-black font-mono">{stats.length} <span className="text-sm text-gray-500 font-normal">天</span></p>
                  </div>
                  <div className="bg-gray-800 p-6 rounded-2xl border border-gray-700 shadow-xl">
                    <div className="flex items-center gap-3 text-green-400 mb-2">
                      <TrendingUp size={20} />
                      <h4 className="font-bold text-sm uppercase tracking-wider">平均每日盈餘</h4>
                    </div>
                    <p className="text-4xl font-black font-mono">${stats.length > 0 ? Math.round(stats.reduce((acc, s) => acc + s.profit, 0) / stats.length) : 0}</p>
                  </div>
                </div>

                <div className="bg-gray-800 p-8 rounded-2xl border border-gray-700 shadow-2xl">
                  <h3 className="text-xl font-bold mb-8 flex items-center gap-2">
                    <TrendingUp className="text-amber-500" /> 每日收支趨勢圖
                  </h3>
                  <div className="h-[400px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={stats}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#374151" vertical={false} />
                        <XAxis dataKey="date" stroke="#9CA3AF" fontSize={12} tickFormatter={(val) => val.split('-').slice(1).join('/')} />
                        <YAxis stroke="#9CA3AF" fontSize={12} />
                        <Tooltip 
                          contentStyle={{ backgroundColor: '#1F2937', border: '1px solid #374151', borderRadius: '12px' }}
                          itemStyle={{ fontSize: '14px', fontWeight: 'bold' }}
                        />
                        <Legend iconType="circle" wrapperStyle={{ paddingTop: '20px' }} />
                        <Line type="monotone" name="收入" dataKey="revenue" stroke="#F59E0B" strokeWidth={3} dot={{ r: 4, fill: '#F59E0B' }} activeDot={{ r: 8 }} />
                        <Line type="monotone" name="盈餘" dataKey="profit" stroke="#10B981" strokeWidth={3} dot={{ r: 4, fill: '#10B981' }} activeDot={{ r: 8 }} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="bg-gray-800 rounded-2xl border border-gray-700 overflow-hidden shadow-2xl">
                  <div className="p-6 border-b border-gray-700 bg-gray-900/50">
                    <h3 className="font-bold text-lg uppercase tracking-widest flex items-center gap-2">
                      <Calendar className="text-blue-400" /> 每日統計報表
                    </h3>
                  </div>
                  <table className="w-full text-left">
                    <thead className="bg-gray-900 text-gray-400 uppercase text-xs tracking-wider">
                      <tr>
                        <th className="px-6 py-4">日期</th>
                        <th className="px-6 py-4 text-center">單數</th>
                        <th className="px-6 py-4 text-center">杯數</th>
                        <th className="px-6 py-4 text-right text-amber-500">總收入</th>
                        <th className="px-6 py-4 text-right text-green-400">總盈餘</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-700">
                      {[...stats].reverse().map(s => (
                        <tr key={s.date} className="hover:bg-gray-700/30 transition">
                          <td className="px-6 py-4 font-mono font-bold text-blue-400">{s.date}</td>
                          <td className="px-6 py-4 text-center font-bold">{s.order_count}</td>
                          <td className="px-6 py-4 text-center font-bold">{s.total_drinks}</td>
                          <td className="px-6 py-4 text-right font-black text-amber-500 font-mono">${s.revenue}</td>
                          <td className="px-6 py-4 text-right font-black text-green-400 font-mono">${s.profit}</td>
                        </tr>
                      ))}
                      {stats.length === 0 && (
                        <tr>
                          <td colSpan={5} className="px-6 py-12 text-center text-gray-500 italic">尚無歷史數據</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : (
              <div className="space-y-12">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  {/* Admin Drink Search */}
                  <div className="relative group flex-1 max-w-md">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 group-focus-within:text-amber-500 transition-colors" size={18} />
                    <input 
                      type="text" 
                      placeholder="搜尋品項名稱..." 
                      value={adminSearch}
                      onChange={(e) => setAdminSearch(e.target.value)}
                      className="bg-gray-800 border border-gray-700 rounded-full pl-10 pr-10 py-2 w-full focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500 transition-all text-sm"
                    />
                    {adminSearch && (
                      <button 
                        onClick={() => setAdminSearch('')}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-white"
                      >
                        <X size={14} />
                      </button>
                    )}
                  </div>

                  <button 
                    onClick={() => setEditingDrink({ name: '', price: 0, cost: 0, category: '經典調酒', recipe: [], is_available: true })}
                    className="bg-amber-600 hover:bg-amber-700 text-white px-4 py-2 rounded-lg font-bold transition flex items-center gap-2 shadow-lg shadow-amber-900/20"
                  >
                    <Plus size={20} /> 新增品項
                  </button>
                </div>

                {sortedCategories.map(cat => {
                  const drinksInCat = filteredAdminDrinks.filter(d => (d.category || '經典調酒') === cat);
                  return (
                    <div key={cat} className="space-y-4">
                      <h3 className={`text-xl font-bold flex items-center gap-2 uppercase tracking-widest ${cat === '當日特調' ? 'text-purple-400' : 'text-amber-500'}`}>
                        {getCategoryIcon(cat)} {cat} ({drinksInCat.length})
                      </h3>
                      <div className="bg-gray-800 rounded-xl border border-gray-700 overflow-hidden shadow-2xl">
                        <table className="w-full text-left">
                          <thead className="bg-gray-900 text-gray-400 uppercase text-xs tracking-wider">
                            <tr>
                              <th className="px-6 py-4">品名</th>
                              <th className="px-6 py-4">售價</th>
                              <th className="px-6 py-4 text-gray-500">成本</th>
                              <th className="px-6 py-4 text-green-600">利潤</th>
                              <th className="px-6 py-4">狀態</th>
                              <th className="px-6 py-4 text-right">操作</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-gray-700">
                            {drinksInCat.map(drink => (
                              <tr key={drink.id} className="hover:bg-gray-700/50 transition">
                                <td className="px-6 py-4">
                                  <div className="font-bold">{drink.name}</div>
                                  <div className="text-[10px] text-gray-500 mt-1 uppercase tracking-tighter">
                                    {drink.recipe?.map(r => r.ingredient).join(', ') || '無酒譜'}
                                  </div>
                                </td>
                                <td className="px-6 py-4 text-amber-500 font-mono font-bold">${drink.price}</td>
                                <td className="px-6 py-4 text-gray-500 font-mono text-sm">${drink.cost || 0}</td>
                                <td className="px-6 py-4 text-green-400 font-mono font-bold">${drink.price - (drink.cost || 0)}</td>
                                <td className="px-6 py-4">
                                  <span className={`px-2 py-1 rounded-full text-[10px] font-black uppercase ${drink.is_available ? 'bg-green-900/40 text-green-400' : 'bg-red-900/40 text-red-400'}`}>
                                    {drink.is_available ? 'Available' : 'Sold Out'}
                                  </span>
                                </td>
                                <td className="px-6 py-4 text-right space-x-3">
                                  <button onClick={() => setEditingDrink(drink)} className="text-blue-400 hover:text-blue-300 text-xs font-black uppercase tracking-widest">Edit</button>
                                  <button onClick={() => handleDeleteDrink(drink.id)} className="text-red-400 hover:text-red-300 text-xs font-black uppercase tracking-widest">Delete</button>
                                </td>
                              </tr>
                            ))}
                            {drinksInCat.length === 0 && (
                              <tr>
                                <td colSpan={6} className="px-6 py-12 text-center text-gray-600 text-sm italic">此分類目前尚無匹配的調酒</td>
                              </tr>
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  );
                })}

                {editingDrink && (
                  <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50 p-4">
                    <div className="bg-gray-800 border border-gray-700 rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-2xl">
                      <div className="p-6 border-b border-gray-700 flex justify-between items-center sticky top-0 bg-gray-800 z-10">
                        <h3 className="text-2xl font-bold">{editingDrink.id ? '編輯調酒' : '新增調酒'}</h3>
                        <button onClick={() => setEditingDrink(null)} className="text-gray-400 hover:text-white">✕</button>
                      </div>
                      <div className="p-6 space-y-6">
                        <div className="grid grid-cols-2 gap-4">
                          <div>
                            <label className="block text-sm text-gray-400 mb-1">品名</label>
                            <input 
                              type="text" 
                              value={editingDrink.name}
                              onChange={e => setEditingDrink({...editingDrink, name: e.target.value})}
                              className="w-full bg-gray-900 border border-gray-600 rounded-lg px-4 py-2 focus:border-amber-500 outline-none text-white"
                            />
                          </div>
                          <div>
                            <label className="block text-sm text-gray-400 mb-1">分類</label>
                            <select 
                              value={editingDrink.category || '經典調酒'}
                              onChange={e => setEditingDrink({...editingDrink, category: e.target.value})}
                              className="w-full bg-gray-900 border border-gray-600 rounded-lg px-4 py-2 focus:border-amber-500 outline-none text-white font-bold"
                            >
                              <option value="經典調酒" className="text-amber-500 bg-gray-800">經典調酒</option>
                              <option value="當日特調" className="text-purple-400 bg-gray-800">當日特調</option>
                            </select>
                          </div>
                          <div>
                            <label className="block text-sm text-gray-400 mb-1">售價</label>
                            <input 
                              type="number" 
                              value={editingDrink.price}
                              onChange={e => setEditingDrink({...editingDrink, price: parseInt(e.target.value) || 0})}
                              className="w-full bg-gray-900 border border-gray-600 rounded-lg px-4 py-2 focus:border-amber-500 outline-none text-white"
                            />
                          </div>
                          <div>
                            <label className="block text-sm text-gray-400 mb-1">成本價格</label>
                            <input 
                              type="number" 
                              value={editingDrink.cost}
                              onChange={e => setEditingDrink({...editingDrink, cost: parseInt(e.target.value) || 0})}
                              className="w-full bg-gray-900 border border-gray-600 rounded-lg px-4 py-2 focus:border-amber-500 outline-none text-white"
                            />
                          </div>
                        </div>

                        <div>
                          <div className="flex justify-between items-center mb-2">
                            <label className="text-sm text-gray-400 font-bold uppercase tracking-widest">Recipe Ingredients</label>
                            <button onClick={addIngredient} className="text-amber-500 text-sm hover:underline flex items-center gap-1">
                              <Plus size={14} /> Add Ingredient
                            </button>
                          </div>
                          <div className="space-y-2">
                            {editingDrink.recipe?.map((ing, idx) => (
                              <div key={idx} className="flex gap-2 animate-in slide-in-from-left duration-300">
                                <input 
                                  placeholder="材料 (如: 琴酒)" 
                                  value={ing.ingredient}
                                  onChange={e => updateIngredient(idx, 'ingredient', e.target.value)}
                                  className="flex-1 bg-gray-900 border border-gray-600 rounded-lg px-3 py-2 text-sm outline-none focus:border-amber-500 text-white"
                                />
                                <input 
                                  placeholder="用量 (如: 45ml)" 
                                  value={ing.amount}
                                  onChange={e => updateIngredient(idx, 'amount', e.target.value)}
                                  className="w-32 bg-gray-900 border border-gray-600 rounded-lg px-3 py-2 text-sm outline-none focus:border-amber-500 text-white"
                                />
                                <button onClick={() => removeIngredient(idx)} className="text-red-500 hover:bg-red-500/10 p-2 rounded-lg transition">✕</button>
                              </div>
                            ))}
                          </div>
                        </div>

                        <div className="flex items-center gap-2 bg-gray-900/50 p-4 rounded-xl border border-gray-700">
                          <input 
                            type="checkbox" 
                            id="available"
                            checked={editingDrink.is_available}
                            onChange={e => setEditingDrink({...editingDrink, is_available: e.target.checked})}
                            className="w-5 h-5 accent-amber-500 cursor-pointer"
                          />
                          <label htmlFor="available" className="text-sm text-gray-300 cursor-pointer font-bold">目前供應中 (Available for Customers)</label>
                        </div>

                        <div className="flex gap-4 pt-4 sticky bottom-0 bg-gray-800 pb-2">
                          <button 
                            onClick={() => setEditingDrink(null)}
                            className="flex-1 bg-gray-700 hover:bg-gray-600 text-white py-3 rounded-xl font-bold transition"
                          >
                            取消
                          </button>
                          <button 
                            onClick={handleSaveDrink}
                            className="flex-1 bg-amber-600 hover:bg-amber-700 text-white py-3 rounded-xl font-bold transition shadow-lg shadow-amber-900/20"
                          >
                            儲存變更
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
};

export default App;

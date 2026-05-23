import { createApp } from './app.js';
import { createDb } from './db.js';

const db = createDb('./data.sqlite');
const app = createApp(db);
const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`采购订单服务启动: http://localhost:${PORT}`);
});

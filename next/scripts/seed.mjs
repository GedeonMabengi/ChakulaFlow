import { scryptSync, randomBytes } from 'node:crypto';
import { neonConfig, Pool } from '@neondatabase/serverless';
import WebSocket from 'ws';

neonConfig.webSocketConstructor = WebSocket;
const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error('DATABASE_URL is required.');

const pool = new Pool({ connectionString, max: 1 });
const users = [
  ['Admin', 'admin@chakula.app', null, 'admin', 'admin123'],
  ['Paul Kabeya', 'serveur@chakula.app', '0990000001', 'waiter', 'serveur123'],
  ['Marie M.', 'cuisine@chakula.app', null, 'kitchen', 'cuisine123'],
  ['Jean Dupont', 'jean@exemple.com', null, 'client', 'client123'],
];
const categories = ['Entrées', 'Plats', 'Accompagnements', 'Boissons', 'Desserts'];
const items = [
  ['Entrées', 'Salade fraîcheur', 'Crudités du marché, avocat et vinaigrette au citron vert.', 600, null, 25, 8],
  ['Entrées', 'Samoussas', 'Trois chaussons croustillants au bœuf épicé.', 500, null, 4, 10],
  ['Entrées', 'Brochettes de bœuf', 'Bœuf mariné, grillé au feu de bois, sauce pimentée.', 900, null, 40, 15],
  ['Plats', 'Poulet braisé', 'Poulet fermier mariné puis braisé lentement, servi avec sa sauce.', 1000, null, 60, 20],
  ['Plats', 'Poisson braisé', 'Tilapia entier grillé, oignons et tomates fraîches.', 1500, null, 12, 25],
  ['Plats', 'Liboké de poisson', 'Poisson cuit en feuille de bananier, épices douces.', 1400, null, 8, 30],
  ['Plats', 'Pondu', "Feuilles de manioc mijotées à l'huile de palme.", 800, null, 30, 15],
  ['Plats', 'Pizza Margherita', 'Tomate, mozzarella fondante et basilic frais.', 1200, null, 35, 18],
  ['Accompagnements', 'Frites', 'Pommes de terre fraîches, double cuisson.', 400, null, 80, 8],
  ['Accompagnements', 'Bananes plantain', 'Plantains mûrs dorés à la poêle.', 400, null, 45, 10],
  ['Accompagnements', 'Chikwangue', 'Pain de manioc traditionnel, cuit à la vapeur.', 300, null, 0, null],
  ['Boissons', 'Jus', 'Jus de fruits pressés du jour.', 200, null, 90, 3],
  ['Boissons', 'Bière', 'Bière blonde locale bien fraîche, 65 cl.', 300, null, 60, null],
  ['Boissons', 'Eau minérale', 'Bouteille de 50 cl.', 100, null, 100, null],
  ['Desserts', 'Gâteau au chocolat', 'Fondant au chocolat noir, cœur coulant.', 500, null, 3, 5],
  ['Desserts', 'Salade de fruits', 'Mangue, ananas et papaye de saison.', 400, 350, 18, 5],
];

function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  return `${salt}:${scryptSync(password, salt, 64).toString('hex')}`;
}

try {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const count = await client.query('SELECT COUNT(*)::int AS count FROM users');
    if (count.rows[0].count > 0) {
      console.log('Seed skipped: users table is not empty.');
      await client.query('ROLLBACK');
      process.exitCode = 0;
    } else {
      for (const [name, email, phone, role, password] of users) {
        await client.query(
          `INSERT INTO users (name,email,phone,role,password_hash) VALUES ($1,$2,$3,$4,$5)`,
          [name, email, phone, role, hashPassword(password)],
        );
      }
      for (const [position, name] of categories.entries()) {
        await client.query(`INSERT INTO categories (name,position) VALUES ($1,$2)`, [name, position]);
      }
      for (let number = 1; number <= 20; number++) {
        await client.query(
          `INSERT INTO dining_tables (number,qr_token) VALUES ($1,$2)`,
          [number, `table-${number}-${randomBytes(8).toString('hex')}`],
        );
      }
      for (const [position, [category, name, description, price, promoPrice, stock, prepMinutes]] of items.entries()) {
        const categoryRow = await client.query(`SELECT id FROM categories WHERE name=$1`, [category]);
        const result = await client.query(
          `INSERT INTO items (category_id,name,description,price,promo_price,available,stock,alert_threshold,prep_minutes,position)
           VALUES ($1,$2,$3,$4,$5,TRUE,$6,5,$7,$8) RETURNING id`,
          [categoryRow.rows[0].id, name, description, price, promoPrice, stock, prepMinutes, position],
        );
        if (stock > 0) {
          await client.query(
            `INSERT INTO stock_movements (item_id,delta,type,reason,user_name) VALUES ($1,$2,'restock','Stock initial','Admin')`,
            [result.rows[0].id, stock],
          );
        }
      }
      const settings = {
        restaurantName: 'Chakula',
        logoUrl: null,
        currency: '$',
        currencyCode: 'USD',
        vatRate: 0.18,
        paymentMethods: { mobile_money: true, card: true, cash: true, other: true },
        address: '12 avenue du Commerce, Gombe, Kinshasa',
        phone: '+243 990 000 000',
        email: 'bonjour@chakula.app',
        hours: 'Tous les jours, 11 h – 23 h',
        rules: {
          lateMinutes: 20,
          allowCancelBeforePreparation: true,
          waiterCanCancel: false,
          waiterCanServeWithoutQr: true,
          allowTableChangeUntilServed: true,
        },
        notifications: { waiter: true, kitchen: true, client: true, kitchenSound: true },
      };
      await client.query(`INSERT INTO settings (key,value) VALUES ('main',$1::jsonb)`, [JSON.stringify(settings)]);
      await client.query('COMMIT');
      console.log('Demo accounts, menu, stock, tables and settings inserted.');
    }
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
} finally {
  await pool.end();
}

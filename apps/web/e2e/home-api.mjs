// Next renders the homepage on the server, outside browser request interception.
import { createServer } from 'node:http';
const routes = new Map([
  ['/api/v1/promotions', []],
  [
    '/api/v1/catalog/filters',
    { categories: [{ id: 'food', name: 'Alimentos' }], brands: [] },
  ],
  [
    '/api/v1/products?limit=8',
    {
      items: [
        {
          id: 'sample',
          slug: 'sample',
          name: 'Producto de prueba',
          images: [],
          skus: [
            {
              id: 'kilo',
              label: 'Kilo suelto',
              saleUnit: 'kg',
              maxSelectable: 3,
              priceMinor: '12000',
            },
          ],
        },
      ],
    },
  ],
]);
createServer((req, res) => {
  if (req.method !== 'GET' || !routes.has(req.url)) {
    res.writeHead(404).end();
    return;
  }
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(routes.get(req.url)));
}).listen(3218, '127.0.0.1');

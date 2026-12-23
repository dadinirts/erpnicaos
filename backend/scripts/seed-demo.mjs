#!/usr/bin/env node
/**
 * Idempotent demo seeder for the ERP (Easypanel/remote API).
 *
 * Required env:
 *   ADMIN_EMAIL, ADMIN_PASSWORD
 * Optional env:
 *   API_BASE_URL (defaults to the experimental Easypanel deployment)
 *
 * Usage:
 *   node scripts/seed-demo.mjs
 *   node scripts/seed-demo.mjs --refresh-images
 */
import crypto from 'node:crypto';

const API_BASE_URL = (process.env.API_BASE_URL || 'https://experimental-erpnicaos-backend.c40czx.easypanel.host').replace(/\/+$/, '');
const ADMIN_EMAIL = process.env.ADMIN_EMAIL;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;
const REFRESH_IMAGES = process.argv.includes('--refresh-images');

if (!ADMIN_EMAIL || !ADMIN_PASSWORD) {
  console.error('Missing ADMIN_EMAIL / ADMIN_PASSWORD environment variables.');
  process.exit(1);
}

let token = '';
let uploadEndpointAvailable = null;

async function api(path, options = {}) {
  const { method = 'GET', body, formData, auth = true } = options;
  const headers = {};
  if (auth && token) headers.Authorization = `Bearer ${token}`;
  let payload;
  if (formData) {
    payload = formData;
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }
  const response = await fetch(`${API_BASE_URL}/api${path}`, { method, headers, body: payload });
  const text = await response.text();
  let data;
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { success: false, message: text || `HTTP ${response.status}` };
  }
  return { status: response.status, ok: response.status >= 200 && response.status < 300, data };
}

async function login() {
  const response = await api('/login?timestamp=' + Date.now(), {
    method: 'POST',
    auth: false,
    body: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD },
  });
  if (!response.ok || !response.data?.success) {
    throw new Error(`Login failed: ${response.data?.message || response.status}`);
  }
  token = response.data.result?.token;
  if (!token) throw new Error('Login succeeded but no token was returned');
  console.log('Authenticated against', API_BASE_URL);
}

const CATEGORIES = [
  { name: 'Cámaras', description: 'Cámaras fotográficas, mirrorless, deportivas y de seguridad.' },
  { name: 'Audio', description: 'Audífonos, parlantes y equipos de sonido.' },
  { name: 'Teclados', description: 'Teclados mecánicos, inalámbricos y ergonómicos.' },
  { name: 'Mouses', description: 'Mouses inalámbricos, gamer y ergonómicos.' },
  { name: 'Monitores', description: 'Monitores y pantallas para trabajo, gaming y diseño.' },
  { name: 'Almacenamiento', description: 'SSD, discos duros y memorias.' },
  { name: 'Streaming', description: 'Cámaras web, micrófonos y luces para streaming.' },
  { name: 'Accesorios', description: 'Cables, hubs, bases y accesorios tecnológicos.' },
];

const PRODUCTS = [
  {
    category: 'Cámaras',
    name: 'Cámara DSLR Canon EOS Rebel T7',
    sku: 'CAM-001',
    price: 599,
    salePrice: 549,
    stockQuantity: 12,
    minStock: 3,
    description: 'Cámara DSLR con sensor APS-C de 24.1 MP, video Full HD, WiFi y lente 18-55mm.',
    imageQuery: 'Canon EOS Rebel T7 camera',
    imageFallback: 'Canon EOS DSLR camera',
  },
  {
    category: 'Cámaras',
    name: 'Cámara Mirrorless Sony Alpha a6400',
    sku: 'CAM-002',
    price: 899,
    stockQuantity: 8,
    minStock: 2,
    description: 'Mirrorless APS-C 24.2 MP, autofoco rápido en tiempo real, 4K y pantalla abatible.',
    imageQuery: 'Sony Alpha a6400 mirrorless camera',
    imageFallback: 'Sony Alpha camera',
  },
  {
    category: 'Cámaras',
    name: 'Cámara de Seguridad WiFi 360°',
    sku: 'CAM-003',
    price: 69.9,
    salePrice: 54.9,
    stockQuantity: 25,
    minStock: 5,
    description: 'Cámara IP interior con visión nocturna, audio bidireccional y control por app móvil.',
    imageQuery: 'IP security camera WiFi indoor',
    imageFallback: 'security camera',
  },
  {
    category: 'Cámaras',
    name: 'Cámara Deportiva GoPro HERO12',
    sku: 'CAM-004',
    price: 399,
    salePrice: 379,
    stockQuantity: 10,
    minStock: 3,
    description: 'Cámara de acción 5.3K, estabilización HyperSmooth, resistente al agua hasta 10m.',
    imageQuery: 'GoPro HERO action camera',
    imageFallback: 'action camera',
  },
  {
    category: 'Audio',
    name: 'Audífonos Bluetooth Over-Ear ANC',
    sku: 'AUD-001',
    price: 129.9,
    salePrice: 99.9,
    stockQuantity: 30,
    minStock: 6,
    description: 'Audífonos inalámbricos con cancelación activa de ruido, 40 horas de batería y estuche.',
    imageQuery: 'wireless over-ear headphones noise cancelling',
    imageFallback: 'headphones',
  },
  {
    category: 'Audio',
    name: 'Audífonos In-Ear TWS',
    sku: 'AUD-002',
    price: 49.9,
    stockQuantity: 60,
    minStock: 10,
    description: 'Audífonos True Wireless con Bluetooth 5.3, micrófono integrado y estuche de carga.',
    imageQuery: 'wireless earbuds TWS',
    imageFallback: 'earbuds',
  },
  {
    category: 'Audio',
    name: 'Audífonos Gamer RGB 7.1',
    sku: 'AUD-003',
    price: 79.9,
    salePrice: 69.9,
    stockQuantity: 20,
    minStock: 5,
    description: 'Diadema gamer con sonido surround 7.1 virtual, micrófono con cancelación de ruido y RGB.',
    imageQuery: 'gaming headset RGB',
    imageFallback: 'headset microphone',
  },
  {
    category: 'Audio',
    name: 'Parlante Bluetooth Portátil 30W',
    sku: 'AUD-004',
    price: 89.9,
    salePrice: 74.9,
    stockQuantity: 18,
    minStock: 4,
    description: 'Parlante portátil resistente al agua IPX7, 30W de potencia y 18 horas de reproducción.',
    imageQuery: 'Bluetooth portable speaker',
    imageFallback: 'loudspeaker',
  },
  {
    category: 'Audio',
    name: 'Barra de Sonido 2.1 Canales',
    sku: 'AUD-005',
    price: 149.9,
    stockQuantity: 10,
    minStock: 3,
    description: 'Barra de sonido con subwoofer inalámbrico, HDMI ARC, óptico y Bluetooth.',
    imageQuery: 'soundbar subwoofer',
    imageFallback: 'soundbar',
  },
  {
    category: 'Teclados',
    name: 'Teclado Mecánico RGB 87 Teclas',
    sku: 'TEC-001',
    price: 89.9,
    salePrice: 74.9,
    stockQuantity: 22,
    minStock: 5,
    description: 'Teclado mecánico TKL con switches táctiles, retroiluminación RGB y cable USB-C desmontable.',
    imageQuery: 'mechanical keyboard RGB tenkeyless',
    imageFallback: 'mechanical keyboard',
  },
  {
    category: 'Teclados',
    name: 'Teclado Inalámbrico Slim',
    sku: 'TEC-002',
    price: 39.9,
    stockQuantity: 35,
    minStock: 8,
    description: 'Teclado inalámbrico delgado con Bluetooth y receptor 2.4GHz, compatible con Windows y macOS.',
    imageQuery: 'wireless slim keyboard',
    imageFallback: 'computer keyboard',
  },
  {
    category: 'Teclados',
    name: 'Teclado Gamer Mecánico 104 Teclas',
    sku: 'TEC-003',
    price: 109.9,
    salePrice: 94.9,
    stockQuantity: 15,
    minStock: 4,
    description: 'Teclado mecánico full size con reposamuñecas, macro keys y switches azules.',
    imageQuery: 'gaming mechanical keyboard full size',
    imageFallback: 'keyboard',
  },
  {
    category: 'Teclados',
    name: 'Teclado Ergonómico Inalámbrico',
    sku: 'TEC-004',
    price: 69.9,
    stockQuantity: 12,
    minStock: 3,
    description: 'Teclado ergonómico con diseño curvo, conexión inalámbrica y batería recargable.',
    imageQuery: 'ergonomic wireless keyboard',
    imageFallback: 'keyboard',
  },
  {
    category: 'Mouses',
    name: 'Mouse Inalámbrico Ergonómico',
    sku: 'MOU-001',
    price: 29.9,
    salePrice: 24.9,
    stockQuantity: 50,
    minStock: 10,
    description: 'Mouse inalámbrico ergonómico con receptor USB, 1600 DPI y larga duración de batería.',
    imageQuery: 'wireless computer mouse',
    imageFallback: 'computer mouse',
  },
  {
    category: 'Mouses',
    name: 'Mouse Gamer 16000 DPI RGB',
    sku: 'MOU-002',
    price: 59.9,
    salePrice: 49.9,
    stockQuantity: 28,
    minStock: 6,
    description: 'Mouse gamer con sensor óptico 16000 DPI, 7 botones programables e iluminación RGB.',
    imageQuery: 'gaming mouse RGB',
    imageFallback: 'gaming mouse',
  },
  {
    category: 'Mouses',
    name: 'Mouse Vertical Ergonómico',
    sku: 'MOU-003',
    price: 34.9,
    stockQuantity: 20,
    minStock: 5,
    description: 'Mouse vertical inalámbrico con postura natural de la mano y 6 niveles de DPI.',
    imageQuery: 'vertical ergonomic mouse',
    imageFallback: 'computer mouse',
  },
  {
    category: 'Mouses',
    name: 'Mouse Bluetooth Recargable',
    sku: 'MOU-004',
    price: 24.9,
    salePrice: 19.9,
    stockQuantity: 40,
    minStock: 8,
    description: 'Mouse compacto Bluetooth 5.0 recargable por USB-C, silencioso y multidispositivo.',
    imageQuery: 'bluetooth mouse rechargeable',
    imageFallback: 'computer mouse',
  },
  {
    category: 'Monitores',
    name: 'Monitor LED 24" Full HD 75Hz',
    sku: 'MON-001',
    price: 149.9,
    salePrice: 129.9,
    stockQuantity: 14,
    minStock: 4,
    description: 'Monitor de 24 pulgadas, resolución 1920x1080, panel IPS y 75Hz con HDMI y VGA.',
    imageQuery: 'computer monitor 24 inch',
    imageFallback: 'computer monitor',
  },
  {
    category: 'Monitores',
    name: 'Monitor Gamer 27" 165Hz',
    sku: 'MON-002',
    price: 289.9,
    stockQuantity: 9,
    minStock: 3,
    description: 'Monitor gamer de 27 pulgadas, 2560x1440, 165Hz, 1ms y compatible con FreeSync.',
    imageQuery: 'gaming monitor 27 inch',
    imageFallback: 'computer monitor',
  },
  {
    category: 'Monitores',
    name: 'Monitor Ultrawide 29"',
    sku: 'MON-003',
    price: 349.9,
    salePrice: 319.9,
    stockQuantity: 6,
    minStock: 2,
    description: 'Monitor ultrawide 21:9 de 29 pulgadas, ideal para productividad y multitarea.',
    imageQuery: 'ultrawide monitor',
    imageFallback: 'widescreen monitor',
  },
  {
    category: 'Almacenamiento',
    name: 'SSD NVMe 1TB Gen4',
    sku: 'ALM-001',
    price: 89.9,
    salePrice: 79.9,
    stockQuantity: 30,
    minStock: 6,
    description: 'SSD M.2 NVMe PCIe Gen4 de 1TB con velocidades de lectura de hasta 5000 MB/s.',
    imageQuery: 'NVMe SSD M.2',
    imageFallback: 'solid state drive',
  },
  {
    category: 'Almacenamiento',
    name: 'Disco Duro Externo 2TB',
    sku: 'ALM-002',
    price: 79.9,
    stockQuantity: 20,
    minStock: 4,
    description: 'Disco duro externo portátil de 2TB, USB 3.2, compatible con PC y consolas.',
    imageQuery: 'external hard drive portable',
    imageFallback: 'hard disk drive',
  },
  {
    category: 'Almacenamiento',
    name: 'Memoria MicroSD 128GB',
    sku: 'ALM-003',
    price: 19.9,
    salePrice: 16.9,
    stockQuantity: 80,
    minStock: 15,
    description: 'Tarjeta MicroSD Clase 10 UHS-I de 128GB, ideal para cámaras y dispositivos móviles.',
    imageQuery: 'microSD card 128GB',
    imageFallback: 'microSD card',
  },
  {
    category: 'Almacenamiento',
    name: 'SSD Portátil 500GB USB-C',
    sku: 'ALM-004',
    price: 69.9,
    stockQuantity: 15,
    minStock: 4,
    description: 'SSD externo portátil de 500GB con interfaz USB-C, resistente a golpes y compacto.',
    imageQuery: 'portable SSD USB-C',
    imageFallback: 'external solid state drive',
  },
  {
    category: 'Streaming',
    name: 'Webcam Full HD 1080p',
    sku: 'STR-001',
    price: 49.9,
    salePrice: 39.9,
    stockQuantity: 30,
    minStock: 6,
    description: 'Cámara web 1080p a 30fps con micrófono integrado, enfoque automático y tapa de privacidad.',
    imageQuery: 'webcam 1080p',
    imageFallback: 'webcam',
  },
  {
    category: 'Streaming',
    name: 'Micrófono USB Condensador',
    sku: 'STR-002',
    price: 79.9,
    salePrice: 69.9,
    stockQuantity: 18,
    minStock: 4,
    description: 'Micrófono condensador USB para streaming y podcast, patrón cardioide y filtro pop.',
    imageQuery: 'USB condenser microphone',
    imageFallback: 'microphone',
  },
  {
    category: 'Streaming',
    name: 'Luz LED Ring 10" con Trípode',
    sku: 'STR-003',
    price: 44.9,
    salePrice: 39.9,
    stockQuantity: 22,
    minStock: 5,
    description: 'Aro de luz LED de 10 pulgadas con 3 tonos de color, trípode ajustable y soporte para celular.',
    imageQuery: 'ring light tripod',
    imageFallback: 'ring light',
  },
  {
    category: 'Accesorios',
    name: 'Hub USB-C 7 en 1',
    sku: 'ACC-001',
    price: 34.9,
    salePrice: 29.9,
    stockQuantity: 40,
    minStock: 8,
    description: 'Hub USB-C con HDMI 4K, 3 puertos USB 3.0, lector SD/microSD y carga PD 100W.',
    imageQuery: 'USB-C hub',
    imageFallback: 'USB hub',
  },
  {
    category: 'Accesorios',
    name: 'Cable HDMI 2.1 de 2m',
    sku: 'ACC-002',
    price: 12.9,
    stockQuantity: 100,
    minStock: 20,
    description: 'Cable HDMI 2.1 certificado de 2 metros, soporta 8K a 60Hz y 4K a 120Hz.',
    imageQuery: 'HDMI cable',
    imageFallback: 'HDMI cable',
  },
  {
    category: 'Accesorios',
    name: 'Base para Laptop de Aluminio',
    sku: 'ACC-003',
    price: 29.9,
    salePrice: 24.9,
    stockQuantity: 25,
    minStock: 5,
    description: 'Soporte elevador para laptop en aluminio, ajustable en 6 niveles y plegable.',
    imageQuery: 'laptop stand aluminum',
    imageFallback: 'laptop stand',
  },
];

const CLIENTS = [
  {
    name: 'Tecnología Integral S.A.',
    email: 'compras@tecintsa.example.com',
    phone: '+593 99 123 4501',
    country: 'Ecuador',
    address: 'Av. Amazonas N34-120, Quito',
  },
  {
    name: 'Distribuidora Andina Tech',
    email: 'ventas@andinatech.example.com',
    phone: '+591 7123 4567',
    country: 'Bolivia',
    address: 'Calle Comercio 245, La Paz',
  },
  {
    name: 'Soluciones Digitales Caribe',
    email: 'contacto@solucionescaribe.example.com',
    phone: '+506 2233 4455',
    country: 'Costa Rica',
    address: 'Barrio Escalante, San José',
  },
  {
    name: 'Global Gadgets Panamá',
    email: 'info@globalgadgets.example.com',
    phone: '+507 6123 4567',
    country: 'Panamá',
    address: 'Vía España, Ciudad de Panamá',
  },
  {
    name: 'Carlos Andrés Mendoza',
    email: 'carlos.mendoza@example.com',
    phone: '+57 310 555 0198',
    country: 'Colombia',
    address: 'Carrera 15 #85-32, Bogotá',
  },
  {
    name: 'María Fernanda López',
    email: 'maria.lopez@example.com',
    phone: '+52 55 1234 5678',
    country: 'México',
    address: 'Av. Reforma 222, Ciudad de México',
  },
  {
    name: 'Innovatech Perú S.R.L.',
    email: 'compras@innovatechperu.example.com',
    phone: '+51 987 654 321',
    country: 'Perú',
    address: 'Av. Javier Prado Este 4200, Lima',
  },
  {
    name: 'Oficina Creativa Centroamérica',
    email: 'admin@oficinacreativa.example.com',
    phone: '+502 5555 1234',
    country: 'Guatemala',
    address: 'Zona 10, Ciudad de Guatemala',
  },
  {
    name: 'Jorge Alberto Rivas',
    email: 'jorge.rivas@example.com',
    phone: '+503 7123 9876',
    country: 'El Salvador',
    address: 'Colonia Escalón, San Salvador',
  },
  {
    name: 'Soporte Técnico Express',
    email: 'soporte@supportexpress.example.com',
    phone: '+593 98 765 4321',
    country: 'Ecuador',
    address: 'Kennedy Norte, Guayaquil',
  },
  {
    name: 'Laura Patricia Gómez',
    email: 'laura.gomez@example.com',
    phone: '+58 414 555 1234',
    country: 'Venezuela',
    address: 'Chacao, Caracas',
  },
  {
    name: 'EduTech Solutions',
    email: 'contacto@edutechsolutions.example.com',
    phone: '+1 305 555 0142',
    country: 'Estados Unidos',
    address: 'Miami, FL',
  },
];

function normalizeName(name) {
  return String(name || '').trim().toLowerCase();
}

function detectImageMime(buffer) {
  if (!buffer || buffer.length < 12) return null;
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'image/jpeg';
  if (buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) return 'image/png';
  if (buffer.subarray(0, 4).toString('ascii') === 'RIFF' && buffer.subarray(8, 12).toString('ascii') === 'WEBP') {
    return 'image/webp';
  }
  return null;
}

const BROAD_IMAGE_QUERIES = {
  'CAM-001': ['Canon EOS camera', 'DSLR camera'],
  'CAM-002': ['Sony Alpha camera', 'mirrorless camera'],
  'CAM-003': ['IP camera', 'security camera'],
  'CAM-004': ['GoPro camera', 'action camera'],
  'AUD-001': ['headphones', 'headset'],
  'AUD-002': ['earbuds', 'in-ear headphones'],
  'AUD-003': ['gaming headset', 'headset'],
  'AUD-004': ['Bluetooth speaker', 'portable speaker'],
  'AUD-005': ['soundbar', 'loudspeaker'],
  'TEC-001': ['mechanical keyboard', 'computer keyboard'],
  'TEC-002': ['wireless keyboard', 'computer keyboard'],
  'TEC-003': ['keyboard', 'computer keyboard'],
  'TEC-004': ['ergonomic keyboard', 'computer keyboard'],
  'MOU-001': ['computer mouse', 'wireless mouse'],
  'MOU-002': ['gaming mouse', 'computer mouse'],
  'MOU-003': ['ergonomic mouse', 'computer mouse'],
  'MOU-004': ['wireless mouse', 'computer mouse'],
  'MON-001': ['computer monitor', 'LCD monitor'],
  'MON-002': ['gaming monitor', 'computer monitor'],
  'MON-003': ['ultrawide monitor', 'computer monitor'],
  'ALM-001': ['SSD', 'solid state drive'],
  'ALM-002': ['external hard drive', 'hard disk drive'],
  'ALM-003': ['microSD', 'memory card'],
  'ALM-004': ['portable SSD', 'solid state drive'],
  'STR-001': ['webcam', 'web camera'],
  'STR-002': ['microphone', 'condenser microphone'],
  'STR-003': ['ring light', 'LED ring light'],
  'ACC-001': ['USB hub', 'USB-C hub'],
  'ACC-002': ['HDMI cable', 'HDMI'],
  'ACC-003': ['laptop stand', 'laptop'],
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const imageSearchCache = new Map();
const usedImageUrls = new Set();
let lastCommonsCallAt = 0;

async function searchCommons(query) {
  if (imageSearchCache.has(query)) return imageSearchCache.get(query);
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const sinceLast = Date.now() - lastCommonsCallAt;
    if (sinceLast < 1500) await sleep(1500 - sinceLast);
    lastCommonsCallAt = Date.now();
    const params = new URLSearchParams({
      action: 'query',
      generator: 'search',
      gsrsearch: `filetype:bitmap ${query}`,
      gsrnamespace: '6',
      gsrlimit: '12',
      prop: 'imageinfo',
      iiprop: 'url|mime',
      iiurlwidth: '800',
      format: 'json',
    });
    try {
      const response = await fetch(`https://commons.wikimedia.org/w/api.php?${params.toString()}`, {
        headers: {
          'User-Agent': 'ERP-NICAOS-Seed/1.0 (https://github.com/dadinirts/erpnicaos; hola@christophermedia.pro)',
          'Api-User-Agent': 'ERP-NICAOS-Seed/1.0 (hola@christophermedia.pro)',
        },
      });
      if (!response.ok) {
        await sleep(5000 * (attempt + 1));
        continue;
      }
      const text = await response.text();
      let data;
      try {
        data = JSON.parse(text);
      } catch {
        await sleep(7000 * (attempt + 1));
        continue;
      }
      const pages = data?.query?.pages;
      if (!pages) {
        imageSearchCache.set(query, []);
        return [];
      }
      const ordered = Object.values(pages).sort((a, b) => (a.index || 0) - (b.index || 0));
      const candidates = [];
      for (const page of ordered) {
        const info = page.imageinfo?.[0];
        if (!info) continue;
        const mime = String(info.mime || '').toLowerCase();
        if (!['image/jpeg', 'image/png', 'image/webp'].includes(mime)) continue;
        const url = info.thumburl || info.url;
        if (url) candidates.push(url);
      }
      imageSearchCache.set(query, candidates);
      return candidates;
    } catch {
      await sleep(5000 * (attempt + 1));
    }
  }
  return [];
}

async function downloadImage(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 25_000);
  try {
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'ERP-NICAOS-Seed/1.0 (https://github.com/dadinirts/erpnicaos; hola@christophermedia.pro)',
      },
      signal: controller.signal,
      redirect: 'follow',
    });
    if (!response.ok) return null;
    const arrayBuffer = await response.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    if (buffer.length > 5 * 1024 * 1024) return null;
    const mime = detectImageMime(buffer);
    if (!mime) return null;
    return { buffer, mime };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function findProductImage(product) {
  const queries = BROAD_IMAGE_QUERIES[product.sku] || [product.imageQuery, product.imageFallback].filter(Boolean);
  for (const query of queries) {
    try {
      const candidates = await searchCommons(query);
      for (const candidate of candidates) {
        if (usedImageUrls.has(candidate)) continue;
        const downloaded = await downloadImage(candidate);
        if (downloaded) {
          usedImageUrls.add(candidate);
          return { ...downloaded, sourceUrl: candidate };
        }
      }
    } catch {
      // try next query
    }
  }
  return null;
}

async function uploadImage(image, sku) {
  if (uploadEndpointAvailable === false) return null;
  try {
    const ext = image.mime === 'image/png' ? 'png' : image.mime === 'image/webp' ? 'webp' : 'jpg';
    const formData = new FormData();
    formData.append('file', new Blob([image.buffer], { type: image.mime }), `${sku}.${ext}`);
    const response = await api('/product/upload-image', { method: 'POST', formData });
    if (response.status === 404) {
      uploadEndpointAvailable = false;
      return null;
    }
    if (!response.ok || !response.data?.success) {
      console.warn(`  upload failed for ${sku}: ${response.data?.message || response.status}`);
      return null;
    }
    uploadEndpointAvailable = true;
    return response.data.result?.url || null;
  } catch (error) {
    console.warn(`  upload error for ${sku}: ${error.message}`);
    return null;
  }
}

async function ensureCategories() {
  const list = await api('/productcategory/listAll');
  const rows = Array.isArray(list.data?.result) ? list.data.result : [];
  const byName = new Map(rows.map((row) => [normalizeName(row.name), row]));
  const result = new Map();
  for (const category of CATEGORIES) {
    const existing = byName.get(normalizeName(category.name));
    if (existing) {
      result.set(category.name, existing);
      continue;
    }
    const created = await api('/productcategory/create', {
      method: 'POST',
      body: { name: category.name, description: category.description },
    });
    if (!created.ok || !created.data?.success) {
      throw new Error(`Could not create category ${category.name}: ${created.data?.message || created.status}`);
    }
    result.set(category.name, created.data.result);
    console.log(`+ Category: ${category.name}`);
  }
  console.log(`Categories ready: ${result.size} (${rows.length} existing)`);
  return result;
}

async function upsertProducts(categories) {
  const list = await api('/product/listAll');
  const rows = Array.isArray(list.data?.result) ? list.data.result : [];
  const bySku = new Map(rows.filter((row) => row.sku).map((row) => [String(row.sku).toLowerCase(), row]));
  const byName = new Map(rows.map((row) => [normalizeName(row.name), row]));

  let created = 0;
  let updated = 0;

  for (const product of PRODUCTS) {
    const category = categories.get(product.category);
    const costPrice = Math.round(product.price * 0.62 * 100) / 100;
    const basePayload = {
      name: product.name,
      sku: product.sku,
      description: product.description,
      category: category?._id || category?.id,
      price: product.price,
      salePrice: product.salePrice ?? null,
      costPrice,
      stockQuantity: product.stockQuantity,
      minStock: product.minStock,
      unit: 'pcs',
      taxRate: 15,
      trackStock: true,
      allowBackorder: false,
      enabled: true,
      station: 'counter',
    };

    let existing = bySku.get(String(product.sku).toLowerCase()) || byName.get(normalizeName(product.name));

    if (!existing) {
      const createdResponse = await api('/product/create', { method: 'POST', body: basePayload });
      if (!createdResponse.ok || !createdResponse.data?.success) {
        console.error(`! Product ${product.sku} failed: ${createdResponse.data?.message || createdResponse.status}`);
        continue;
      }
      existing = createdResponse.data.result;
      created += 1;
      console.log(`+ Product: ${product.name} [${product.sku}]`);
    }

    const productId = existing._id || existing.id;

    const needsImage =
      REFRESH_IMAGES ||
      !existing.image ||
      (uploadEndpointAvailable !== false && !String(existing.image).includes('/public/products/images/'));
    const needsSalePriceSync =
      (product.salePrice ?? null) !== (existing.salePrice ?? null) ||
      Number(existing.price) !== Number(product.price);
    const needsCategorySync =
      (existing.categoryId || existing.category?._id || existing.category?.id || null) !==
      (category?._id || category?.id || null);

    let patchPayload = {};
    if (needsSalePriceSync) {
      patchPayload.price = product.price;
      patchPayload.salePrice = product.salePrice ?? null;
    }
    if (needsCategorySync && category) patchPayload.category = category._id || category.id;
    if (!existing.stockQuantity && product.stockQuantity) patchPayload.stockQuantity = product.stockQuantity;

    if (needsImage) {
      const found = await findProductImage(product);
      if (found) {
        let imageUrl = await uploadImage(found, product.sku);
        if (!imageUrl) imageUrl = found.sourceUrl;
        if (imageUrl) {
          patchPayload.image = imageUrl;
          console.log(`  image: ${product.sku} -> ${uploadEndpointAvailable ? 'stored locally' : 'external URL'}`);
        }
      } else {
        console.warn(`  no image found for ${product.name}`);
      }
    }

    if (Object.keys(patchPayload).length > 0) {
      const updatedResponse = await api(`/product/update/${productId}`, {
        method: 'PATCH',
        body: patchPayload,
      });
      if (!updatedResponse.ok || !updatedResponse.data?.success) {
        console.warn(`  update failed for ${product.sku}: ${updatedResponse.data?.message || updatedResponse.status}`);
      } else {
        updated += 1;
      }
    }
  }
  console.log(`Products processed: ${PRODUCTS.length} (created: ${created}, updated: ${updated})`);
}

async function ensureClients() {
  const list = await api('/client/listAll');
  const rows = Array.isArray(list.data?.result) ? list.data.result : [];
  const existing = new Set(rows.map((row) => normalizeName(row.name)));
  let created = 0;
  for (const client of CLIENTS) {
    if (existing.has(normalizeName(client.name))) continue;
    const response = await api('/client/create', { method: 'POST', body: client });
    if (!response.ok || !response.data?.success) {
      console.warn(`! Client ${client.name}: ${response.data?.message || response.status}`);
      continue;
    }
    created += 1;
    console.log(`+ Client: ${client.name}`);
  }
  console.log(`Clients processed: ${CLIENTS.length} (created: ${created}, existing: ${rows.length})`);
}

async function main() {
  await login();
  const categories = await ensureCategories();
  await upsertProducts(categories);
  await ensureClients();
  console.log('Demo seed completed.');
}

main().catch((error) => {
  console.error('Seed failed:', error.message);
  process.exit(1);
});

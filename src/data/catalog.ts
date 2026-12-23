import { CustomerOrder, Product } from '../types';

export const INDIAN_CITIES = [
  'Bengaluru',
  'Mumbai',
  'Hyderabad',
  'Delhi NCR',
  'Pune',
  'Chennai',
  'Kolkata',
  'Ahmedabad',
] as const;

export function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export const STORE_PRODUCTS: Product[] = [
  {
    id: 'prod-edge-gateway-x1',
    sku: 'KK-NET-01',
    name: 'Edge Gateway X1',
    category: 'Networking',
    price: 34999,
    stock: 18,
    tagline: 'Fanless dual-10GbE aluminum router',
    summary:
      'Engineered in a silent CNC-machined aluminum enclosure with dual 10GbE SFP+ uplinks and built-in VPN acceleration for home offices, studios, and high-speed fiber connections.',
    specs: [
      '2x 10GbE SFP+ & 4x 2.5GbE RJ45 ports',
      'ARM Neoverse 8-core networking processor',
      'Silent fanless thermal housing',
      'Dual redundant power input (BIS certified)',
    ],
    warranty: '2-Year Official Warranty',
    imageUrl: '/src/assets/images/product_edge_gateway_1798019652451.jpg',
  },
  {
    id: 'prod-nvme-array-4tb',
    sku: 'KK-STR-04',
    name: 'Vault NVMe Array 4TB',
    category: 'Storage',
    price: 28999,
    stock: 24,
    tagline: '4-bay USB4 external SSD enclosure',
    summary:
      'Four-bay PCIe 4.0 NVMe storage enclosure built with passive machined cooling fins for quiet, sustained read/write speeds during 4K/8K editing and daily backups.',
    specs: [
      '4x M.2 2280 NVMe bays',
      'USB4 40Gbps host connectivity',
      'Hardware RAID 0 / 1 / 5 / 10 support',
      'Brushed aluminum heatsink chassis',
    ],
    warranty: '2-Year Official Warranty',
    imageUrl: '/src/assets/images/product_nvme_array_1798019653817.jpg',
  },
  {
    id: 'prod-mech-keyboard-65',
    sku: 'KK-PER-65',
    name: 'Tactile Key 65 Mechanical',
    category: 'Peripherals',
    price: 16499,
    stock: 32,
    tagline: 'Gasket-mount 65% aluminum keyboard',
    summary:
      'Machined from bead-blasted slate aluminum with smooth factory-lubed tactile switches, sound-dampening gasket mount, and full key remapping support.',
    specs: [
      'CNC 6063 anodized aluminum case',
      'Hot-swappable 5-pin tactile switches',
      'PBT dye-sub keycaps in slate & charcoal',
      'Detachable braided coiled USB-C cable',
    ],
    warranty: '1-Year Official Warranty',
    imageUrl: '/src/assets/images/product_mech_keyboard_1798019654100.jpg',
  },
  {
    id: 'prod-usb4-dock-pro',
    sku: 'KK-PER-08',
    name: 'Caldera USB4 Dock Pro',
    category: 'Peripherals',
    price: 22999,
    stock: 15,
    tagline: 'Single-cable 96W workstation dock',
    summary:
      'Streamline your laptop desk setup with one chamfered silver aluminum hub delivering 96W charging, dual 4K60 external displays, and high-speed SD UHS-II card slots.',
    specs: [
      '96W USB Power Delivery pass-through',
      '2x Thunderbolt / USB4 downstream ports',
      'Dual 4K 60Hz display output',
      'SD UHS-II & MicroSD card readers',
    ],
    warranty: '1-Year Official Warranty',
    imageUrl: '/src/assets/images/product_usb4_dock_1798019653792.jpg',
  },
  {
    id: 'prod-poe-switch-16',
    sku: 'KK-NET-16',
    name: 'RackSwitch 16 PoE+',
    category: 'Networking',
    price: 44999,
    stock: 9,
    tagline: '16-port managed 2.5GbE PoE+ switch',
    summary:
      'Compact 1U satin steel managed switch engineered for creators, small studios, and smart homes running Wi-Fi access points, IP cameras, and NAS workstations.',
    specs: [
      '16x 2.5GbE PoE+ ports (802.3at)',
      '4x 10G SFP+ fiber uplinks',
      '240W total PoE power budget',
      'Rack ears & desk feet included',
    ],
    warranty: '2-Year Official Warranty',
    imageUrl: '/src/assets/images/product_poe_switch_1798019655432.jpg',
  },
  {
    id: 'prod-anc-headset-studio',
    sku: 'KK-AUD-02',
    name: 'Pulse Studio Wireless',
    category: 'Audio',
    price: 24999,
    stock: 21,
    tagline: 'Reference wireless ANC headphones',
    summary:
      'Balanced studio acoustics meet all-day comfort. Brushed titanium hinges, plush memory-foam earcups, adaptive noise cancellation, and 38 hours of battery life.',
    specs: [
      '45mm dynamic neodymium drivers',
      'Up to 38 hours playback + USB-C audio',
      'Adaptive hybrid noise cancellation',
      'Dual-beamforming voice isolation mics',
    ],
    warranty: '1-Year Official Warranty',
    imageUrl: '/src/assets/images/product_anc_headset_1798019655735.jpg',
  },
  {
    id: 'prod-ups-battery-1500',
    sku: 'KK-PWR-15',
    name: 'GridGuard 1500VA UPS',
    category: 'Power',
    price: 31999,
    stock: 11,
    tagline: 'Pure sine-wave 230V backup unit',
    summary:
      'Keep your workstation, Wi-Fi router, and storage drives safe through power cuts and voltage fluctuations with pure sine-wave backup designed for 230V Indian sockets.',
    specs: [
      '1500VA / 1000W pure sine-wave output',
      '8x Indian surge & battery outlets',
      'Automatic voltage regulation (230V)',
      'Front LCD load & runtime display',
    ],
    warranty: '2-Year Warranty (1-Year Battery)',
    schematicType: 'ups',
  },
  {
    id: 'prod-mini-compute-node',
    sku: 'KK-CMP-07',
    name: 'ClusterNode Mini i7',
    category: 'Compute',
    price: 64999,
    stock: 7,
    tagline: 'Compact 14-core desktop workstation',
    summary:
      'Desktop-class performance in a sleek compact footprint featuring 64GB DDR5 memory, dual PCIe 4.0 SSD slots, and dual 2.5GbE ports for software, media, and studio tasks.',
    specs: [
      '14-core mobile workstation processor',
      '64GB DDR5 memory (expandable)',
      'Dual M.2 NVMe Gen4 storage slots',
      'Dual 2.5GbE Ethernet & USB4 ports',
    ],
    warranty: '2-Year Official Warranty',
    schematicType: 'compute',
  },
];

// Start clean so customers only see their own placed orders
export const INITIAL_ORDERS: CustomerOrder[] = [];

export const STORE_FAQS = [
  {
    question: 'Are prices inclusive of GST?',
    answer:
      'Yes. All prices displayed on KernelKart are in Indian Rupees (INR) and include 18% GST. You may optionally enter a GSTIN during checkout to record it on your order summary.',
  },
  {
    question: 'Which payment method is currently supported?',
    answer:
      'Orders are currently placed using Cash on Delivery (pay when your order is delivered). Online payment options are not collected on this site.',
  },
  {
    question: 'How is delivery handled?',
    answer:
      'Once you place an order, shipping availability and estimated delivery dates are confirmed based on your city and PIN code.',
  },
];

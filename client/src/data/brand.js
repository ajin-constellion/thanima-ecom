// Brand/editorial data mirrored (read-only) from the Thanima reference catalogue:
// C:\INTERSHIP\Thanima\src\data\catalog.js
// Product listings themselves are served by the API from MongoDB.

export const HERO_DATA = {
  brand: 'Thanima',
  tagline: 'Draped in Kerala Heritage',
  subtitle: 'Handwoven Kasavu sarees, Kuthampully silks and Kerala mural sarees from master looms.',
  ctaText: 'Bridal & Onam Sarees',
  ctaLink: '/shop',
  heroImage: 'https://framerusercontent.com/images/FbETz4xNYPU8Kv4Bk705ZJGCE.webp?scale-down-to=2048',
  heroAlt:
    'Woman in a copper-gold traditional Kerala saree sitting in an arched niche with a brass lantern and marigold petals',
};

export const CATEGORIES = [
  {
    id: 'kasavu-sarees',
    title: 'Kasavu Sarees',
    subtitle: 'Balaramapuram & Chendamangalam weaves',
    image: 'https://framerusercontent.com/images/wnqJmXOYKmBuHMT8Shr16WO8Msc.png',
    alt: 'Ivory and gold woven Kerala Kasavu saree draped on a mannequin',
    path: '/shop?category=kasavu-sarees',
  },
  {
    id: 'kuthampully-silk',
    title: 'Kuthampully Silk',
    subtitle: 'Temple border & bridal pattu sarees',
    image: 'https://framerusercontent.com/images/kD4HOSXW27o5B4e2G0jGyM1BKz0.png',
    alt: 'Traditional maroon and gold bordered Kuthampully silk saree',
    path: '/shop?category=kuthampully-silk',
  },
  {
    id: 'tissue-mural',
    title: 'Tissue & Mural',
    subtitle: 'Golden tissue & hand-painted sarees',
    image: 'https://framerusercontent.com/images/dafAyHl5rg0EdqbAzPbxkSbaU3U.png?scale-down-to=1024',
    alt: 'Lustrous golden tissue Kerala saree on a mannequin',
    path: '/shop?category=tissue-mural',
  },
];

export const CATEGORY_DECORATIVE_IMAGE =
  'https://framerusercontent.com/images/rZrXdjIJZXsvXmyjQbItY76w2fE.png?scale-down-to=2048';

export const IMAGE_BREAKERS = {
  breaker1: {
    src: 'https://framerusercontent.com/images/ccmhRfMhnXzAWlVqgMxpVNODoJ4.png?scale-down-to=2048',
    alt: 'Four women in rich gold-zari festive sarees standing in a heritage hall with chandeliers',
  },
  breaker2: {
    src: 'https://framerusercontent.com/images/xCLBSG8Xuk4ww7sgaGz3eMNBU.webp?scale-down-to=2048',
    alt: 'Four women in traditional Kerala silk and handloom sarees seated in a warm heritage room',
  },
};

export const BRIDAL_SLIDESHOW = [
  {
    src: 'https://framerusercontent.com/images/J51N6nxkC1P5oz2zX4pbT6BlynI.webp?scale-down-to=1024',
    alt: 'Woman in a dusty rose and gold zari tissue saree',
    caption: 'Rose Gold Kuthampully Tissue Saree',
  },
  {
    src: 'https://framerusercontent.com/images/MVT7cb71mUDg16rkK9ad7NucH8.webp?scale-down-to=1024',
    alt: 'Woman in a sage green and antique gold border saree',
    caption: 'Sage Temple Kara Silk Saree',
  },
  {
    src: 'https://framerusercontent.com/images/gSOnOP0olF6Xg9HFI5XgXM13AV0.webp?scale-down-to=1024',
    alt: 'Woman in a golden mustard festive traditional saree',
    caption: 'Vishu Gold Zari Tissue Saree',
  },
  {
    src: 'https://framerusercontent.com/images/BpW2Oe7AM752JF4YYlO3rStnn9I.webp?scale-down-to=1024',
    alt: 'Woman in an heirloom silver and charcoal silk saree',
    caption: 'Midnight Silver Kasavu Silk Saree',
  },
];

export const KASAVU_SLIDESHOW = [
  {
    src: 'https://framerusercontent.com/images/LsI6BEtQGphKQ49ZxbkiGVEwYI.webp?scale-down-to=1024',
    alt: 'Woman in a rust copper saree with a woven border',
    caption: 'Copper Kara Handloom Saree',
  },
  {
    src: 'https://framerusercontent.com/images/Q6r5gz19XnNBTBKXDW8hxXE2F8.webp?scale-down-to=1024',
    alt: 'Woman in a deep navy silk saree standing beside a cane panel',
    caption: 'Neelambari Zari Silk Saree',
  },
  {
    src: 'https://framerusercontent.com/images/spG4Hwgjfbksa49caaMszIZKmi0.webp?scale-down-to=1024',
    alt: 'Woman in a maroon saree with a scalloped border',
    caption: 'Sindooram Temple Border Saree',
  },
  {
    src: 'https://framerusercontent.com/images/PztxFEqNOWTaM4TXhfSjkA9s20.webp?scale-down-to=1024',
    alt: 'Woman in a teal and coral handloom saree standing near tropical plants',
    caption: 'Chendamangalam Teal Cotton Saree',
  },
];

export const REVIEWS = [
  {
    id: 'rev-1',
    name: 'Lakshmi Nair',
    date: '03/09/2026',
    rating: 5,
    image: 'https://framerusercontent.com/images/X7uiThgXTvf9EPA5dkTbJujGBcY.jpg?scale-down-to=1024',
    alt: 'Smiling customer wearing a mustard and red Kasavu saree',
    quote:
      '“I wore this Kanikonna mustard saree with the red kasavu-style border for our family Onam sadya and got compliments all day. The handloom cotton is soft, drapes easily and stays comfortable for hours.”',
  },
  {
    id: 'rev-2',
    name: 'Devika Menon',
    date: '21/09/2026',
    rating: 4,
    image: 'https://framerusercontent.com/images/Jmb5I3itl9oPC9ygB9897vSyA.jpg?scale-down-to=1024',
    alt: 'Customer wearing a pale sage saree with a silver zari border',
    quote:
      '“The pale sage saree with silver zari buta work from Thanima is even prettier in person. Lightweight, elegant and not heavy to carry at all. Perfect for temple visits and festive evenings.”',
  },
  {
    id: 'rev-3',
    name: 'Meenakshi Warrier',
    date: '08/10/2026',
    rating: 5,
    image: 'https://framerusercontent.com/images/bVvAm7EgNzQKMVd2loL29cpQ.png?scale-down-to=1024',
    alt: 'Customer in a teal handloom saree posing against a plain wall',
    quote:
      '“The Balaramapuram saree quality is extraordinary. The kasavu border has that authentic antique sheen without feeling stiff, and the fabric breathes so well in Kerala’s weather.”',
  },
  {
    id: 'rev-4',
    name: 'Athira Pillai',
    date: '12/10/2026',
    rating: 4,
    image: 'https://framerusercontent.com/images/jUATtJZftZKhfjJuMor1qXqBYEc.jpg?scale-down-to=1024',
    alt: 'Customer wearing a peach tissue saree with a gold kasavu border',
    quote:
      '“Ordered the rose-gold tissue kasavu saree for my sister’s wedding and it was a showstopper. The shimmer is subtle, the zari border is rich and delivery to Kochi was super quick.”',
  },
];

export const USP_FEATURES = [
  {
    id: 'fast-shipping',
    title: 'Fast Dispatch',
    description:
      'We pack and dispatch every saree with care within 48 hours, with live tracking to your doorstep.',
    icon: 'truck',
  },
  {
    id: 'quality-fabrics',
    title: 'Authentic Handloom',
    description:
      'Woven on traditional looms in Balaramapuram, Kuthampully, and Chendamangalam for lasting drape.',
    icon: 'sparkles',
  },
  {
    id: 'easy-returns',
    title: 'Easy Returns',
    description:
      'Not the right drape? Request a return or exchange within 7 days of delivery with a simple process.',
    icon: 'refresh',
  },
  {
    id: 'secure-payments',
    title: 'Secure Payments',
    description:
      'Shop safely with encrypted checkout and trusted UPI, card, and net-banking methods.',
    icon: 'shield',
  },
];

export const CATEGORY_LABELS = {
  'kasavu-sarees': 'Kasavu Sarees',
  'kuthampully-silk': 'Kuthampully Silk',
  'tissue-mural': 'Tissue & Mural',
};

export const FREE_SHIPPING_THRESHOLD = 2999;
export const SHIPPING_FEE = 149;

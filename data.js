// Static data, kept apart from the app logic.

// Public mock API categories used for products (20 products in total)
const CATEGORIES = ['mens-shoes', 'mens-watches', 'sunglasses', 'womens-bags'];

// Variant choices offered for each category
const VARIANTS = {
  'mens-shoes': ['UK 7', 'UK 8', 'UK 9', 'UK 10'],
  'mens-watches': ['Black strap', 'Brown strap', 'Steel strap'],
  'sunglasses': ['Black', 'Tortoise', 'Blue'],
  'womens-bags': ['Black', 'Tan', 'Red']
};

// type: 'flat' = rupees off, 'percent' = % off up to "cap"
const COUPONS = [
  { code: 'FLAT200', title: '₹200 off', type: 'flat', value: 200, min: 999, expiry: '2027-12-31' },
  { code: 'SAVE15', title: '15% off, up to ₹300', type: 'percent', value: 15, cap: 300, min: 1499, expiry: '2027-12-31' },
  { code: 'FLAT750', title: '₹750 off', type: 'flat', value: 750, min: 4999, expiry: '2027-12-31' },
  { code: 'BIG10', title: '10% off, up to ₹1,500', type: 'percent', value: 10, cap: 1500, min: 7999, expiry: '2027-12-31' },
  { code: 'FIRST100', title: '₹100 off', type: 'flat', value: 100, min: 0, expiry: '2027-12-31' }
];

const BANKS = ['SBI', 'HDFC Bank', 'ICICI Bank', 'Axis Bank'];            // quick picks
const MORE_BANKS = ['Bank of Baroda', 'Canara Bank', 'Kotak', 'PNB', 'Union Bank', 'Yes Bank'];
const SAVED_CARDS = ['Visa •••• 4242', 'RuPay •••• 8181'];                 // masked, mock only

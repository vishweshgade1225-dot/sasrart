import { priceLabel } from './format.js';

export const DEFAULT_WHATSAPP = '917386232511';
export const DEFAULT_INSTAGRAM = 'https://www.instagram.com/sasrarts/';

export function cleanNumber(n) {
  const digits = String(n || '').replace(/\D/g, '');
  return digits.length >= 10 ? digits : DEFAULT_WHATSAPP;
}

export function waLink(number, text) {
  const base = `https://wa.me/${cleanNumber(number)}`;
  return text ? `${base}?text=${encodeURIComponent(text)}` : base;
}

export function productEnquiryMessage(product) {
  return `Hi SASRART! I'm interested in ${product.name}.\nProduct Price: ${priceLabel(product)}.\nCould you please share more details?`;
}

export function customOrderMessage({ type, requirements, budget, name, message }) {
  const lines = ["Hi SASRART! I'd like to request a custom piece.", '', `Type: ${type}`, `Requirements: ${requirements}`];
  if (budget) lines.push(`Preferred budget: ${budget}`);
  if (name) lines.push(`Name: ${name}`);
  if (message) lines.push(`Message: ${message}`);
  return lines.join('\n');
}

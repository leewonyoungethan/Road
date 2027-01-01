import { hex } from './util.js';
export const ARENA_W = 2200, ARENA_H = 1400;
export const VIEW_H = 900;
// The five directional colours of Korean painting (obangsaek).
export const COL = {
  red: hex(0xc8321f), blue: hex(0x1f5fa8), yellow: hex(0xd99a1c), white: hex(0x8fb9c4), black: hex(0x1b1a20),
  neutral: hex(0x8a7f6d), seal: hex(0xb92b1c), pink: hex(0xe58a92), green: hex(0x5d7f4a), paper: hex(0xf3ead6), gold: hex(0xd6a33a),
};
export const CSS = { red: '#c8321f', blue: '#1f5fa8', yellow: '#c98a10', white: '#6f9fae', black: '#1b1a20', neutral: '#7d725f' };
export const PALS = [
  { id: 'spring', paper: hex(0xf2e8d2), ink: hex(0x17161b), fill: hex(0xfbf5e6), gold: hex(0xe0aa3a), mount: hex(0x5d6b52), mount2: hex(0xa9ab7f) },
  { id: 'summer', paper: hex(0xe6ead9), ink: hex(0x10191c), fill: hex(0xf6f8ec), gold: hex(0xe0b545), mount: hex(0x2f5560), mount2: hex(0x86a99e) },
  { id: 'autumn', paper: hex(0xf0dcb8), ink: hex(0x1d1512), fill: hex(0xfcf0d8), gold: hex(0xe39a2c), mount: hex(0x6f3426), mount2: hex(0xc08a55) },
  { id: 'winter', dark: true, paper: hex(0x171d38), ink: hex(0xeadcae), fill: hex(0x10142a), gold: hex(0xf2c65a), mount: hex(0x0d1020), mount2: hex(0x6b5a35) },
];

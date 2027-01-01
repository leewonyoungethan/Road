import './main.js'; import { makeBot } from './bot.js'; import { save, store } from './save.js'; import { PALS } from './const.js'; import { SKILLS, SK } from './data.js';
import { keyart, logoOnly, icon } from './keyart.js'; import { virtual } from './capture.js'; window.__dev = { virtual, keyart, logoOnly, icon, makeBot, save, store, SKILLS, SK, PALS };
